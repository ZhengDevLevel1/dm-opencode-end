# 花屿 Bloom Isle · 花店管理系统前端

基于 React 19、TypeScript、Vite、Tailwind CSS v4 的花店经营前端，直接对接本地 Spring Boot 后端（默认 `http://localhost:8080/api`）。覆盖顾客商城、购物车与模拟支付、履约工作台、库存流水、管理员经营总览以及推荐运营。

## 快速开始

要求 Node.js 20+（建议 20 或 22）与可用的后端服务；前端单元测试使用 Node.js 原生 TypeScript 类型剥离和 `node:test`，需要 Node.js 22.18+ 或 24。

```bash
npm install
copy .env.example .env
npm run dev
```

开发服务器默认运行在 `http://localhost:5173`，Vite 会将 `/api` 代理到 `http://localhost:8080`。

```bash
npm run typecheck   # TypeScript 严格检查
npm run lint        # ESLint
npm test            # Node 原生单元测试（无需额外依赖）
npm run build       # tsc --noEmit + 生产构建
npm run preview     # 预览 dist
```

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | API 基础地址。保持 `/api` 使用 Vite 代理；直连后端可设为 `http://localhost:8080/api` |
| `VITE_IMAGE_BASE_URL` | 空 | 可选图片静态资源基础地址。后端返回 `/images/...` 相对路径时用于拼接；为空时显示渐变占位图 |
| `VITE_AMAP_KEY` | 空（需配置） | 高德 JS API Key（不是 Web 服务/REST Key），用于地址选点、配送地图和门店地图 |
| `VITE_AMAP_SECURITY_CODE` | 空（需配置） | 与 JS API Key 配套的安全密钥；2021-12-02 后创建的 Key 必须配置，否则地图/逆地理编码失败 |

图片上传走登录接口 `POST /api/common/files/images`（multipart，字段 `file` 与 `category`，分类 `avatar`/`product`/`background`/`flower`/`review`/`service`，支持 JPG/PNG/WEBP/GIF，单张最大 5MB）。`product`、`flower` 仅 `ADMIN`/`STAFF` 可上传，其余分类登录用户可用；前端 `ImageUpload`/`MultiImageUpload` 负责上传、排序和失败占位；后端 MinIO 默认关闭，未启用时上传会报错，图片地址可直接保存到用户头像、商品字段或客服消息。

## 路由与权限

| 路径 | 页面 | 权限 |
| --- | --- | --- |
| `/`、`/products`、`/products/:id` | 花礼首页、商品列表/详情 | 公开 |
| `/recommendations`、`/ai` | 智能推荐、AI 花艺师 | 公开 |
| `/login`、`/register` | 登录 / 注册 | 公开 |
| `/cart`、`/checkout`、`/orders`、`/orders/:id` | 购物车、结算、订单列表/详情 | 登录 |
| `/messages`、`/favorites`、`/addresses`、`/coupons` | 消息、收藏、地址簿、领券中心 | 登录 |
| `/reviews`、`/profile`、`/settings` | 我的评价、个人中心、偏好设置 | 登录 |
| `/staff/orders`、`/staff/orders/:id` | 履约工作台/订单详情 | 店员菜单 `staff.orders` |
| `/staff/inventory` | 库存管理 | 店员菜单 `staff.inventory` |
| `/staff/products`、`/staff/catalog`、`/staff/tags` | 商品、花材包装、标签维护 | 店员菜单 `staff.products`/`staff.catalog`/`staff.tags` |
| `/staff/metrics`、`/staff/insights` | 指标配置、客户洞察 | 店员菜单 `staff.metrics`/`staff.insights` |
| `/staff/store`、`/staff/ai` | 我的门店、履约 AI 助手 | 店员菜单 `staff.store`/`staff.ai` |
| `/coupons`、`/staff/service`、`/staff/coupons` | 我的优惠券、客服接待、优惠券发放 | 登录可访问（`/staff/coupons` 需店员菜单 `staff.coupons`） |
| `/admin`、`/admin/orders`、`/admin/orders/:id` | 经营总览、订单总览/详情 | ADMIN |
| `/admin/products`、`/admin/catalog`、`/admin/tags`、`/admin/metrics` | 商品、花材包装、标签、指标配置 | ADMIN |
| `/admin/users`、`/admin/stores`、`/admin/coupons`、`/admin/announcement` | 用户、门店、优惠券、公告管理 | ADMIN |
| `/admin/reviews`、`/admin/feedback`、`/admin/recommendations` | 评价、反馈、推荐运营 | ADMIN |
| `/admin/merchant-ai`、`/admin/ai` | 商家 AI 助手、AI 运营看板 | ADMIN |
| `/admin/staff-menus`、`/admin/logs`、`/admin/maintenance` | 店员菜单权限、操作日志、数据保留维护 | ADMIN |
| `/admin/style-gallery`、`/board` | 风格展示/大屏看板（只读） | ADMIN |
| `/products/:id/preview` | 商品预览（无侧栏/顶栏，购买按钮为无操作） | STAFF / ADMIN |
| `/forbidden`、`*` | 403 / 404 | 公开 |

未登录访问受保护页面会跳转登录并保留 `redirect`；店员路由同时由 `RequireStaffMenu` 按菜单开关与当前范围守卫。登录后按角色进入默认落地页：顾客 `/`、店员 `/staff/orders`、管理员 `/admin`。

## 已实现能力

- 认证：JWT 持久化、启动时 `/auth/me` 校验、401 统一清理、注册/登录邮箱验证码、密码与邮箱修改验证码、登录/注册键盘字段导航。
- 商城：首页、商品筛选排序与默认推荐排序、商品详情与图片标签/养护指南、公开评价、收藏、个性化推荐、AI 花艺师（SSE、会话历史、快捷提问与追问建议）、公告栏、优惠券领取。
- 交易：购物车勾选与数量修改、地址簿与高德选点、多门店最近门店/配送方式与预计时间、结算贺卡、订单创建、模拟支付与支付倒计时、订单列表与详情、取消、未接单快速退款（自动退券）、售后、评价（含图片拖动排序）。
- 履约与店员：履约工作台与按接单人锁定推进、快递单号、库存流水筛选与人工调整、商品/花材包装/标签维护、指标配置与分布、客户洞察、客服接待与图片消息、优惠券发放中心、履约 AI 助手、绑定门店与全部门店地图。
- 管理：经营总览图表、本地可配置布局、只读门店大屏、商品 CRUD/上下架/多图管理、分类/场景/节日/花语标签及首页展示排序、用户与门店管理、优惠券模板/领取统计/发放、公告管理、评价审核与回复、用户反馈、推荐权重/评估/日志、商家 AI 助手（商品草稿确认/放弃、经营问答、权重建议与历史）、AI 运营看板（健康、指标、日志、知识库、快捷词）、店员菜单权限与角色模板、操作日志与 CSV 导出、数据保留与归档维护。
- 体验：明暗模式与多套配色、强调色、圆角、密度、字号、系统字体预设、组件透明度、减少动效、高对比度、页面标签页、命令面板（Ctrl/Cmd+K）、可折叠/固定侧栏与顶栏布局、Toast、确认弹窗、加载骨架、空状态与错误重试；登录/注册页背景与界面元素由管理员配置。

## 项目结构

```text
src/
  app/                 # 路由、Shell、权限守卫、主题与认证副作用
  components/
    domain/            # 商品、订单、评价、状态等业务组件
    ui/                # 无 Radix 的轻量基础组件
  hooks/               # 公共查询与登录跳转
  lib/                 # API Client、服务、查询键、错误码、格式化、存储（含 node:test 单元测试）
  pages/
    admin/             # 管理员页面
    staff/             # 店员页面
    auth/              # 登录、注册
  stores/              # Zustand：认证、主题、Toast、UI
  styles/globals.css   # Tailwind v4 主题令牌与全局样式
  types/api.ts         # 后端接口类型
```

## 联调约定

- 成功响应必须同时满足 HTTP 成功与 `code === 200`；分页参数满足 `page >= 1`、`size <= 100`。
- 常见业务错误码统一从 `src/lib/error-codes.ts` 的 `ERROR_CODES` 读取，不要硬编码数字：`1001` 用户名已存在、`1005` 原密码错误、`2002` 商品已下架、`2003` 库存不足、`3002` 购物车为空、`4002` 订单状态冲突、`6001` 已评价、`7001` 推荐权重无效。
- 服务端状态缓存键集中在 `src/lib/query-keys.ts`；缓存失效使用 `queryKeys` 根常量（如 `ordersRoot`、`productsRoot`、`adminRoot`）或 `queryInvalidation` 工具，不在页面中直接写内联键数组。
- 顾客只能取消 `PENDING_PAYMENT` 订单；申请售后只能针对 `COMPLETED` 订单。
- 店员可取消 `PENDING_PAYMENT` 与 `PAID` 订单；售后处理只针对 `AFTER_SALE` 订单。
- 履约节点严格按 `ACCEPTED → PREPARING → DELIVERING → SIGNED` 推进。
- 推荐权重四项各取 0-1，四舍五入到 3 位小数后之和必须严格等于 1。
- 库存调整 `delta` 为非零整数，调整后库存不能小于 0。
