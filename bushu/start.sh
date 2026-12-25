#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

NETWORK="dm-opencode-end_default"
EXTERNAL_CONTAINERS=(minio wechat-rpa-redis flower-qdrant flower-nacos)
NACOS_STATIC_IP="${NACOS_STATIC_IP:-172.19.0.100}"
NACOS_URL="http://127.0.0.1:8848/nacos"
AI_SERVICE_NAME="flower-ai-service"
BUILD_IMAGES=0

for arg in "$@"; do
  case "$arg" in
    --build) BUILD_IMAGES=1 ;;
    *)
      echo "未知参数: $arg（可用参数: --build）" >&2
      exit 2
      ;;
  esac
done

echo "==> 检查 Docker 服务..."
docker_ready=0
for _ in $(seq 1 30); do
  if docker info >/dev/null 2>&1; then
    docker_ready=1
    break
  fi
  sleep 2
done
if [ "$docker_ready" -ne 1 ]; then
  echo "Docker 未就绪，请先启动 Docker（WSL: sudo systemctl start docker）" >&2
  exit 1
fi

for container in "${EXTERNAL_CONTAINERS[@]}"; do
  if ! docker inspect "$container" >/dev/null 2>&1; then
    echo "缺少复用容器: $container" >&2
    exit 1
  fi
done

echo "==> 启动复用的外部容器..."
docker start "${EXTERNAL_CONTAINERS[@]}" >/dev/null

ensure_network() {
  local container="$1" alias="$2"
  if docker inspect "$container" --format '{{json .NetworkSettings.Networks}}' | grep -q "\"${NETWORK}\""; then
    return 0
  fi
  docker network connect --alias "$alias" "$NETWORK" "$container"
  echo "  已接入网络: $container ($alias)"
}
ensure_network minio flower-minio
ensure_network wechat-rpa-redis flower-redis

ensure_nacos_static_ip() {
  local ip="" attempt
  for attempt in $(seq 1 10); do
    ip=$(docker inspect flower-nacos --format "{{with index .NetworkSettings.Networks \"${NETWORK}\"}}{{.IPAddress}}{{end}}" 2>/dev/null || true)
    if [ "$ip" = "$NACOS_STATIC_IP" ]; then
      echo "  flower-nacos: IP $ip"
      return 0
    fi
    sleep 1
  done
  echo "  固定 flower-nacos IP: ${ip:-未接入} -> ${NACOS_STATIC_IP}"
  docker network disconnect -f "$NETWORK" flower-nacos >/dev/null 2>&1 || true
  docker network connect --ip "$NACOS_STATIC_IP" --alias flower-nacos --alias nacos "$NETWORK" flower-nacos
  docker restart flower-nacos >/dev/null
}
ensure_nacos_static_ip

wait_container_healthy() {
  local container="$1" timeout="${2:-90}" waited=0 status=""
  while [ "$waited" -lt "$timeout" ]; do
    status=$(docker inspect "$container" --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' 2>/dev/null || true)
    if [ "$status" = "healthy" ]; then
      echo "  $container: healthy"
      return 0
    fi
    sleep 2
    waited=$((waited + 2))
  done
  echo "  $container 未在 ${timeout}s 内就绪（当前状态: ${status:-unknown}）" >&2
  return 1
}

wait_nacos_raft() {
  local timeout="${1:-60}" waited=0 code="" probe="flower-startup-probe"
  while [ "$waited" -lt "$timeout" ]; do
    code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "${NACOS_URL}/v1/ns/instance" \
      --data-urlencode "serviceName=${probe}" \
      --data-urlencode "ip=127.0.0.1" \
      --data-urlencode "port=9999" \
      --data-urlencode "ephemeral=false" || true)
    if [ "$code" = "200" ]; then
      curl -s -o /dev/null -X DELETE "${NACOS_URL}/v1/ns/instance?serviceName=${probe}&ip=127.0.0.1&port=9999&ephemeral=false" || true
      echo "  flower-nacos: Raft ready"
      return 0
    fi
    sleep 2
    waited=$((waited + 2))
  done
  echo "  flower-nacos Raft 未在 ${timeout}s 内就绪（HTTP ${code:-000}）" >&2
  return 1
}

echo "==> 等待外部服务就绪..."
wait_container_healthy flower-qdrant 60
wait_container_healthy flower-nacos 120
wait_nacos_raft 60

redis_ok=0
for _ in $(seq 1 30); do
  if [ "$(docker exec wechat-rpa-redis redis-cli ping 2>/dev/null || true)" = "PONG" ]; then
    redis_ok=1
    break
  fi
  sleep 1
done
if [ "$redis_ok" -ne 1 ]; then
  echo "  wechat-rpa-redis 未就绪" >&2
  exit 1
fi
echo "  wechat-rpa-redis: ready"

minio_ok=0
for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:9000/minio/health/live >/dev/null 2>&1; then
    minio_ok=1
    break
  fi
  sleep 1
done
if [ "$minio_ok" -ne 1 ]; then
  echo "  minio 未就绪" >&2
  exit 1
fi
echo "  minio: ready"

echo "==> 启动项目容器..."
if [ "$BUILD_IMAGES" -eq 1 ]; then
  echo "  重新构建项目镜像..."
  docker compose up -d --build --wait --wait-timeout 300
else
  docker compose up -d --wait --wait-timeout 240
fi

wait_ai_registered() {
  local first_timeout="${1:-10}" retry_timeout="${2:-30}" waited attempt limit
  for attempt in 1 2; do
    limit=$first_timeout
    if [ "$attempt" -eq 2 ]; then
      limit=$retry_timeout
    fi
    waited=0
    while [ "$waited" -lt "$limit" ]; do
      if curl -s "${NACOS_URL}/v1/ns/instance/list?healthyOnly=true&serviceName=${AI_SERVICE_NAME}" | grep -q '"hosts":\[{'; then
        echo "  Nacos 已注册实例: ${AI_SERVICE_NAME}"
        return 0
      fi
      sleep 2
      waited=$((waited + 2))
    done
    if [ "$attempt" -eq 1 ]; then
      echo "  未检测到 Nacos 注册实例，重启 ai-service 重新注册..."
      docker compose restart ai-service >/dev/null
      docker compose up -d --wait --wait-timeout 120 >/dev/null
    fi
  done
  echo "  ai-service 未在 Nacos 注册成功" >&2
  return 1
}
echo "==> 校验 Nacos 服务注册..."
wait_ai_registered 10 30

echo
echo "==> 启动完成"
docker compose ps --format 'table {{.Name}}\t{{.Status}}'
echo
echo "前端:      http://localhost"
echo "后端 API:  http://localhost/api"
echo "接口文档:  http://localhost:8080/doc.html"
echo "MinIO:     http://localhost:9001 (minioadmin / minioadmin)"
