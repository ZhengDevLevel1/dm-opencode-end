#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

APP_ONLY=0
for arg in "$@"; do
  case "$arg" in
    --app-only) APP_ONLY=1 ;;
    *)
      echo "未知参数: $arg（可用参数: --app-only）" >&2
      exit 2
      ;;
  esac
done

if ! docker info >/dev/null 2>&1; then
  echo "Docker 未运行，无需停止。"
  exit 0
fi

echo "==> 停止项目容器..."
docker compose stop

if [ "$APP_ONLY" -eq 0 ]; then
  echo "==> 停止复用的外部容器..."
  for container in flower-nacos flower-qdrant minio wechat-rpa-redis; do
    if docker inspect "$container" >/dev/null 2>&1; then
      docker stop "$container" >/dev/null
    fi
  done
fi

echo
echo "==> 已停止"
docker compose ps -a --format 'table {{.Name}}\t{{.Status}}'
if [ "$APP_ONLY" -eq 0 ]; then
  for container in flower-nacos flower-qdrant minio wechat-rpa-redis; do
    if docker inspect "$container" >/dev/null 2>&1; then
      printf '%-20s %s\n' "$container" "$(docker inspect "$container" --format '{{.State.Status}}')"
    fi
  done
fi
