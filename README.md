# 花屿 Bloom Isle · 花店管理系统

基于 **Spring Boot 3 + React 19** 的花店电商与经营管理系统，作为毕业设计项目。系统覆盖顾客购物、店员履约、管理员运营三条业务线，核心研究点是**可解释、可运营的混合推荐算法**。

## 功能概览

| 角色 | 主要能力 |
| --- | --- |
| 顾客 `CUSTOMER` | 浏览/搜索/筛选商品、个性化推荐、购物车与收藏、地址簿、领券与结算用券、下单与模拟支付、未接单快速退款、评价、客服咨询、申请售后 |
| 店员 `STAFF` | 按可配置菜单权限使用履约接单与节点推进、库存调整与流水、商品/花材包装/标签维护、履约后发券与发放中心、客户洞察、客服接待、履约 AI 助手、指标配置、查看绑定门店 |
| 管理员 `ADMIN` | 用户与门店管理、商品/花材包装/标签/优惠券/公告管理、评价审核与回复、推荐权重调整与评估、AI 运营与知识库、店员菜单权限与角色模板、数据统计、导出与保留维护、操作日志、外观与登录页配置、用户反馈 |

核心业务还包括：JWT 认证与 RBAC（含店员可配置菜单权限）、商品图片/头像/登录页背景上传（MinIO + 文件头魔数校验 + 目录分类权限）、地址簿与高德地图选点、多门店配送范围与快递单号、库存原子扣减、订单超时自动取消、售后/退款、优惠券领取与发放、客服会话与图片消息、客户行为洞察、操作日志与 CSV 导出、数据保留归档、AI 花艺师/商家助手/履约助手、全局主题与外观设置。

## 技术栈

**后端**

- Java 17、Spring Boot 3.2、Maven
- Spring MVC、Spring Security、Validation、AOP
- MyBatis-Plus 3.5、MySQL 8
- Redis（可选，缓存与 Token 会话）、MinIO（可选，图片存储）
- Spring Mail（QQ SMTP 邮箱验证码）
- JJWT 0.12、Knife4j / OpenAPI
- H2（自动化测试）

**AI 服务（`ai-service/`）**

- 独立 Spring Boot 3.2 / Java 17 服务，默认仅监听 `127.0.0.1:8081`
- DeepSeek 对话/补全、SiliconFlow Embedding、Qdrant 向量库；可选 Nacos 注册
- 由主后端通过内部令牌调用，提供商城/商家/履约 AI、知识库检索与重排、快捷词和标题生成

**前端**

- React 19、TypeScript 5.7、Vite 6
- Tailwind CSS 4（语义化设计令牌）
- React Router 7、TanStack Query 5、Zustand 5
- React Hook Form + Zod、Framer Motion、Recharts、lucide-react

## 目录结构

```text
.
├── backend/                 # Spring Boot 后端
│   ├── db/                  # flower_shop.sql 一键初始化（无增量迁移脚本）
│   ├── src/main/java/com/flower/mall/
│   │   ├── common/          # 统一响应、分页、枚举、异常、CSV 导出
│   │   ├── config/          # 安全、MyBatis-Plus、OpenAPI 配置
│   │   ├── security/        # JWT、认证过滤器、Token 存储
│   │   ├── support/         # 缓存服务
│   │   └── module/          # auth/user/address/product/catalog/tag/cart/favorite/
│   │                        # order/payment/fulfillment/store/inventory/coupon/review/
│   │                        # recommendation/ai/stats/dict/metric/log/file/appearance/
│   │                        # customerservice/activity/insights/map/menu/preference/
│   │                        # announcement/feedback/retention
│   ├── src/test/            # H2 集成测试
│   └── pom.xml
├── ai-service/              # 独立 AI 服务（DeepSeek/SiliconFlow/Qdrant/Nacos）
├── frontend/                # React 前端
│   ├── src/app/             # 路由、布局、守卫、Provider
│   ├── src/components/      # ui 基础组件 + domain 业务组件
│   ├── src/pages/           # 顾客 / 店员 / 管理员 / 认证页面
│   ├── src/lib/             # API 客户端、service、工具
│   ├── src/stores/          # Zustand 状态
│   └── src/styles/          # Tailwind 主题与全局样式
├── docs/
│   ├── backend-api.md       # 完整接口文档
│   └── ai-deployment.md     # AI 服务部署与配置说明
├── docker-compose.ai.yml    # 可选 Nacos/Qdrant 本地容器
├── AGENTS.md                # 项目上下文与协作约定
└── README.md
```

## 快速开始

### 环境要求

- JDK 17+
- Maven 3.8+
- Node.js 20+
- MySQL 8.x

### 1. 初始化数据库

```bash
mysql -uroot -p < backend/db/flower_shop.sql
```

`flower_shop.sql` 已整合建库、全部表结构、演示数据和默认配置，会自动创建并使用 `flower_shop`，新环境无需再执行任何迁移脚本。仓库当前仅提供这一份初始化脚本；已有旧库升级时，请先备份并对比目标库与 `flower_shop.sql` 的结构差异，手工执行必要的增量变更，切勿在已有数据的库上直接重复导入初始化脚本。

### 2. 启动后端

```bash
cd backend
mvn spring-boot:run
```

启动前必须通过环境变量或未提交的本地配置提供数据库密码与 JWT 密钥，仓库不提供可用的默认值。可创建被 Git 忽略的 `backend/config/application-local.yml` 填写本地配置；默认监听 `http://localhost:8080`，数据库默认 `localhost:3306/flower_shop`（用户 `root`，密码由 `DB_PASSWORD` 提供）。

### 3. 启动前端

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

默认访问 `http://localhost:5173`，Vite 已把 `/api` 代理到 `http://localhost:8080`。

### 4. 可选服务与 AI 服务

- **Redis**：默认启用（`APP_REDIS_ENABLED=true`），用于商品详情/热销缓存与 JWT 会话校验；本地没有 Redis 时设为 `false` 即自动降级为内存实现与跳过缓存。
- **MinIO**：默认关闭（`MINIO_ENABLED=false`），启用后必须显式配置 `MINIO_ENDPOINT`、`MINIO_ACCESS_KEY`、`MINIO_SECRET_KEY`、`MINIO_BUCKET`；`MINIO_PUBLIC_READ` 默认 `false`，仅在需要公开读取时开启，也可配置 `MINIO_PUBLIC_URL`。
- **QQ SMTP**：邮箱验证码需要配置 `MAIL_USERNAME` 与 `MAIL_PASSWORD`（QQ 邮箱 SMTP 授权码）；未配置时发送验证码会返回错误，请通过环境变量或未提交的本地配置提供。
- **AI 服务**：主后端默认启用 AI（`APP_AI_ENABLED=true`）并指向 `AI_BASE_URL=http://127.0.0.1:8081`。启动方式：

```bash
cd ai-service
# 通过环境变量提供 DEEPSEEK_API_KEY、SILICONFLOW_API_KEY、AI_INTERNAL_TOKEN、QDRANT_* 等配置
mvn spring-boot:run
```

主后端与 AI 服务必须配置相同的强随机 `AI_INTERNAL_TOKEN`；令牌为空时内部 AI 接口拒绝访问。可选执行 `docker compose -f docker-compose.ai.yml up -d` 启动 Qdrant/Nacos（端口仅绑定本机回环），配置模板见 `.env.ai.example`，部署细节见 `docs/ai-deployment.md`。AI 不可用或未配置时，后端聊天/建议接口返回降级结果。

## 配置项

后端通过环境变量覆盖 `application.yml`：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DB_URL` | `jdbc:mysql://localhost:3306/flower_shop...` | 数据库连接 |
| `DB_USERNAME` / `DB_PASSWORD` | `root` / 空（需配置） | 数据库账号；密码无可用默认值，启动时校验 |
| `SERVER_PORT` | `8080` | 服务端口 |
| `APP_REDIS_ENABLED` | `true` | 是否启用 Redis |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` | `localhost` / `6379` / 空 | Redis 连接 |
| `MINIO_ENABLED` | `false` | 是否启用 MinIO；启用时必须显式提供凭据 |
| `MINIO_ENDPOINT` / `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` / `MINIO_BUCKET` | 凭据为空 | MinIO 配置 |
| `MINIO_AUTO_CREATE_BUCKET` / `MINIO_PUBLIC_READ` | `true` / `false` | 自动创建 bucket / 设置公开读策略 |
| `MINIO_PUBLIC_URL` | 空 | 对象公开访问前缀 |
| `JWT_SECRET` | 空（需配置） | 必须至少 32 字节，配置缺失或过短时启动失败，不会生成临时密钥或使旧令牌静默失效 |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | 空 | QQ 邮箱账号与 SMTP 授权码，仅通过未提交环境配置提供 |
| `APP_AI_ENABLED` | `true` | 是否启用主后端 AI 代理 |
| `AI_BASE_URL` | `http://127.0.0.1:8081` | AI 服务地址 |
| `AI_INTERNAL_TOKEN` | 空（无默认值） | 主后端与 AI 服务共享的内部调用令牌，为空时内部接口拒绝访问 |

AI 服务还通过环境变量读取 `DEEPSEEK_API_KEY`、`SILICONFLOW_API_KEY`、Qdrant 连接配置、可选 Nacos 配置以及相同的 `AI_INTERNAL_TOKEN`；密钥不要写入仓库。

前端环境变量（`frontend/.env`）：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | 接口基础地址 |
| `VITE_IMAGE_BASE_URL` | 空 | 商品/背景等相对图片地址前缀 |
| `VITE_AMAP_KEY` | 空（需配置） | 高德地图 Web 端（JS API）Key |
| `VITE_AMAP_SECURITY_CODE` | 空（需配置） | 与 JS API Key 配套的安全密钥（securityJsCode） |

地址地图选点与配送地图需要同时配置上述两个高德变量；未配置时地图显示不可用，地址仍可手动填写并保存。

## 演示账号

| 账号 | 密码 | 角色 |
| --- | --- | --- |
| `admin` | `admin123` | 管理员 |
| `staff` | `staff123` | 店员 |
| `customer` | `customer123` | 顾客 |
| `alice` | `alice123` | 顾客（可用于冷启动推荐） |
| `bob` | `customer123` | 顾客 |
| `disabled` | `customer123` | 已禁用账号 |

### 演示数据范围

初始化脚本提供 6 个账号、16 个花礼商品（含 1 个下架商品和低库存商品）、1 家上海徐汇门店、3 条收货地址、5 笔订单（已完成 / 待支付 / 已取消 / 已支付）、2 条可见评价、5 个优惠券模板（含已停用模板）、3 张不可领取的已发放用户券和 3 张未领取的定向券，以及花材/包装/规格、收藏、库存流水、推荐权重与日志、公告、AI 提示词与知识库等示例配置。演示数据未预置多门店、进行中履约或售后中的订单，这些流程需通过页面操作生成。

## 推荐算法

混合推荐融合四类信号：

1. **内容特征**：基于商品名称、描述、类目构建 TF-IDF 向量，计算余弦相似度
2. **用户行为**：购买、收藏、评论行为加权累积，形成类目偏好与标签偏好画像
3. **情境信号**：节日、季节匹配（支持 `ALL` 季节），叠加热度与评分
4. **热度兜底**：冷启动用户自动回退到节日/季节 + 热度推荐

推荐场景会改变实际生效的权重、冷启动置信度和品类多样性：

| 场景 | 用途 | 特点 |
| --- | --- | --- |
| `home` | 首页推荐 | 节日/季节权重更高，每个品类最多 2 个 |
| `catalog` | 全部花礼“综合推荐”排序 | 热度和评分权重更高，默认公开商品列表排序 |
| `recommendations` | 智能推荐页 | 内容与行为偏好权重更高 |
| `product` | 商品详情相似推荐 | 必须传 `productId`，种子商品自身不返回，每个品类最多 3 个 |

管理员可在后台按场景调整四维权重，并配置停用后的全局兜底权重；还可运行五类用户画像的 Top-10 评估。每次推荐可追溯场景、权重与最终结果。候选集大小由 `app.recommendation.candidate-limit` 控制，公开 `sort=recommend` 列表的扫描上限由 `app.recommendation.catalog-scan-limit` 控制。公开商品列表使用默认推荐排序时，会按当前页写入 `catalog` 推荐日志；分类、场合、节日、季节和价格筛选仍会记录，关键词搜索和显式排序不记录。

## 接口文档

- 完整的前端对接文档：`docs/backend-api.md`
- AI 服务配置与部署：`docs/ai-deployment.md`
- 在线文档（启动后端后）：`http://localhost:8080/doc.html` 或 `/swagger-ui.html`
- 统一响应格式：`ApiResponse{code,message,data,timestamp}`；分页：`PageResult{records,total,page,size,pages}`

## 测试与校验

```bash
# 后端测试（H2，关闭 Redis/MinIO）
cd backend
mvn -B -ntp test

# 前端测试（Node.js 原生测试运行器，需 Node.js 22.18+ 或 24）
cd frontend
npm test
npm run typecheck
npm run lint
npm run build
```

## 其他说明

- 主题与外观（配色、四种系统字体、字号、圆角、密度、背景等）保存在浏览器 `localStorage`；登录/注册页背景、界面元素开关、配色、字体与字号由管理员配置并保存在服务端。
- 库存变更使用条件 SQL 原子扣减，订单、支付、退款路径同步写库存流水并失效相关缓存；未支付订单超过后台配置的支付时限会自动取消并回补库存。
- 地图选点与配送地图使用高德 JS API，需要在前端本地配置 `VITE_AMAP_KEY` 和匹配的 `VITE_AMAP_SECURITY_CODE`；未配置时可手动填写地址。
- 详细接口请求/响应、权限与业务规则见 `docs/backend-api.md`；AI 服务部署与变量见 `docs/ai-deployment.md`。
