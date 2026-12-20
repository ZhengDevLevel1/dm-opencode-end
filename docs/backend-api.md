# 花店管理系统后端 API 文档

> 面向前端开发、接口联调和 AI 生成前端代码使用。  
> 文档依据当前后端代码整理，接口版本 `1.0.0`。  
> 本地默认地址：`http://localhost:8080`，所有业务接口统一以 `/api` 开头。

## 1. 快速约定

### 1.1 认证方式

除公开接口外，请求必须携带登录后返回的 JWT：

```http
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
Content-Type: application/json
```

- 登录成功后从 `data.token` 获取令牌，`data.tokenType` 为 `Bearer`。
- 默认有效期 `86400` 秒（24 小时），可通过 `JWT_EXPIRATION` 配置。
- 注册成功不会自动登录，需要再调用登录接口。
- 退出登录会尝试吊销服务端会话；前端无论如何都应清理本地令牌。
- 令牌失效、未携带或格式错误时返回 HTTP `401`，业务码 `401`。

### 1.2 统一响应

成功响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {},
  "timestamp": 1760000000000
}
```

无数据响应（`ApiResponse.ok()`）由于全局 `non_null` 序列化配置，`data` 字段会被省略：

```json
{
  "code": 200,
  "message": "success",
  "timestamp": 1760000000000
}
```

失败响应：

```json
{
  "code": 2003,
  "message": "商品「红玫瑰」库存不足，当前库存 6",
  "timestamp": 1760000000000
}
```

约定：

- `code` 是业务码，不一定等于 HTTP 状态码；前端拦截器应同时判断 HTTP 状态和 `code`。
- `timestamp` 为毫秒时间戳。
- 后端开启了 `spring.jackson.default-property-inclusion: non_null`，值为 `null` 的字段通常不会出现在 JSON 中；前端应将缺失字段视为可选或空。
- 分页对象中的 `records` 始终是数组，空结果为 `[]`。

### 1.3 分页

分页接口统一使用请求参数：

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `page` | long | `1` | 页码，从 1 开始；前端应始终传 `>=1` |
| `size` | long | `10` | 每页数量 |

分页响应：

```json
{
  "records": [],
  "total": 0,
  "page": 1,
  "size": 10,
  "pages": 0
}
```

- 所有分页接口统一由 `PageUtils` 归一：`page < 1` 按 `1` 处理，`size` 限制在 `1-100`；MyBatis-Plus 分页插件同时设置 `maxLimit=100` 作为兜底。前端仍应主动传合法的 `page >= 1` 与 `size <= 100`。
- 排序由各接口固定：商品默认销量降序；订单、评价、日志、库存记录、用户默认按 ID 降序。

### 1.4 数据格式

| 类型 | JSON 形式 | 说明 |
| --- | --- | --- |
| `Long` | number | 主键、用户 ID、订单 ID 等 |
| `BigDecimal` | number | 金额、评分、权重；展示时建议保留两位小数 |
| `LocalDateTime` | string | `yyyy-MM-ddTHH:mm:ss`，无时区后缀，服务端时区为 `Asia/Shanghai` |
| `LocalDate` | string | `yyyy-MM-dd` |
| boolean | boolean | 如 `coldStart`、`available`、`reviewed` |
| 枚举 | string | 使用大写下划线值，如 `PENDING_PAYMENT` |
| 商品标签 | string | `occasionTags`、`festivalTags` 是逗号分隔字符串，不是数组 |
| 推荐标签 | string[] | 推荐结果中的 `occasionTags`、`festivalTags` 已转换为数组 |
| 图片地址 | string | 商品图片 `imageUrl` 兼容 `/images/products/xxx.svg` 相对路径；上传接口返回 MinIO 绝对 URL。地址不可用时前端应显示占位图 |

日期时间请求参数使用 `@DateTimeFormat(iso = DATE_TIME)`，格式为 `yyyy-MM-ddTHH:mm:ss`，例如：

```text
start=2026-10-01T00:00:00&end=2026-10-31T23:59:59
```

### 1.5 CORS

默认允许：

- `http://localhost:5173`
- `http://localhost:3000`

可通过环境变量 `CORS_ALLOWED_ORIGINS` 覆盖，多个地址用逗号分隔。允许携带凭证，但当前认证使用 Bearer Token，不依赖 Cookie。

### 1.6 角色与权限

| 标记 | 含义 |
| --- | --- |
| 公开 | 不需要令牌 |
|      |            |
|      |            |
|      |            |
|      |            |

说明：

- `ADMIN` 可以访问所有 `/api/staff/**` 接口。
- `/api/orders/**`、`/api/cart/**`、`/api/favorites/**`、`/api/payments/**`、`/api/service/**`、`/api/reviews/my`、`POST /api/reviews` 只要求登录，业务上主要供消费者使用；数据按当前登录用户隔离。
- 商品浏览、商品评价列表、推荐、字典、登录、注册是公开接口。

### 1.7 错误码

| 业务码 | HTTP | 默认消息 | 说明 |
| --- | --- | --- | --- |
| `400` | `400` | 请求参数错误 | 参数校验失败、请求体格式错误、非法枚举等 |
| `401` | `401` | 未登录或登录已过期 | 缺少或无效 JWT |
| `403` | `403` | 没有访问权限 | 角色不匹配或访问他人资源 |
| `404` | `404` | 资源不存在 | 接口或资源不存在 |
| `405` | `405` | 请求方法不支持 | HTTP 方法错误 |
| `409` | `409` | 请求与当前资源状态冲突 | 通用冲突、唯一约束冲突 |
| `500` | `500` | 服务器内部错误 | 未预期异常 |
| `1001` | `409` | 用户名已存在 | 注册或创建用户时重复 |
| `1002` | `404` | 用户不存在 | 管理端查询/更新用户 |
| `1003` | `401` | 用户名或密码错误 | 登录失败 |
| `1004` | `403` | 账号已被禁用 | 禁用账号登录 |
| `1005` | `400` | 原密码不正确 | 修改密码 |
| `1006` | `400` | 验证码错误或已过期 | 邮箱验证码错误、过期或尝试次数过多 |
| `1007` | `429` | 验证码发送过于频繁，请稍后再试 | 同一邮箱同一场景 60 秒内重复发送 |
| `1008` | `404` | 该邮箱尚未注册 | 邮箱验证码登录或登录场景发送验证码 |
| `1009` | `409` | 该邮箱已被注册 | 注册场景发送验证码或提交注册 |
| `1010` | `500` | 验证码邮件发送失败，请稍后重试 | SMTP 连接、鉴权或邮件写入失败 |
| `10001` | `503` | AI 服务暂不可用 | AI 服务不可达或调用失败 |
| `10002` | `429` | AI 请求过于频繁，请稍后再试 | 触发 AI 频控（匿名按会话与 IP）或匿名每日次数超限（`AI_RATE_LIMITED`） |
| `10003` | `429` | AI 今日预算已用完 | 当日 AI 成本达到预算上限 |
| `10004` | `502` | AI 服务返回异常 | AI 服务返回无法解析的响应 |
| `10005` | `503` | AI 服务未启用 | 对应 AI 功能被 `app.ai.*` 开关关闭（`AI_DISABLED`） |
| `10006` | `401` | 匿名会话无效或已过期，请重新获取 | 匿名 AI 请求缺少或携带无效 `X-Session-Id`（`AI_SESSION_INVALID`） |
| `2001` | `404` | 商品不存在 | 商品 ID 不存在或已删除 |
| `2002` | `409` | 商品已下架 | 公开详情、收藏、购物车、下单 |
| `2003` | `409` | 商品库存不足 | 加购、下单、库存调整 |
| `2004` | `400` | 商品状态不合法 | 管理端上下架参数错误 |
| `3001` | `404` | 购物车商品不存在 | 购物车记录不存在或不属于当前用户 |
| `3002` | `400` | 购物车为空，无法创建订单 | 未选择任何购物车商品 |
| `3003` | `400` | 商品数量必须大于0 | 数量不在 1-99 范围，或合并后超限 |
| `4001` | `404` | 订单不存在 | 订单 ID 不存在或不属于当前用户 |
| `4002` | `409` | 订单状态不允许该操作 | 取消、支付、售后等状态不匹配 |
| `4003` | `403` | 无权操作该订单 | 评价时订单明细不属于当前用户 |
| `4004` | `404` | 订单明细不存在 | 评价时订单明细 ID 不存在 |
| `4005` | `409` | 订单已超过支付时限，已自动取消 | 待支付订单超时后发起支付或支付回调 |
| `5001` | `404` | 支付记录不存在 | 支付单号不存在或不属于当前用户 |
| `5002` | `409` | 支付状态不允许该操作 | 支付回调状态异常 |
| `5003` | `409` | 订单已支付，请勿重复支付 | 已支付订单再次发起支付 |
| `5501` | `409` | 履约状态不允许该操作 | 接单、推进节点状态不匹配 |
| `5502` | `409` | 履约节点顺序不正确 | 节点跳跃或未先接单 |
| `5503` | `400` | 快递订单需填写快递单号 | 快递订单推进到 `DELIVERING` 未传 `trackingNo` |
| `6001` | `409` | 该订单商品已评价 | 同一订单明细重复评价 |
| `6002` | `403` | 当前订单状态不允许评价 | 仅已完成订单可评价 |
| `6003` | `404` | 评价不存在 | 管理端操作不存在的评价 |
| `7001` | `400` | 推荐权重不合法，四项权重之和必须为1 | 权重校验失败 |
| `7002` | `200` | 暂无可推荐商品 | 已定义，当前推荐接口不主动抛出，空结果仍返回 200 |
| `7003` | `400` | 商品详情推荐需要提供商品ID | `scene=product` 未传 `productId` |
| `8001` | `503` | 图片上传服务未启用 | MinIO 未配置或 `app.minio.enabled=false` |
| `8002` | `400` | 仅支持 JPG、PNG、WEBP、GIF 格式的图片 | 文件为空或类型不支持 |
| `8003` | `400` | 图片大小不能超过5MB | 文件超过单图限制 |
| `8004` | `500` | 图片上传失败，请检查 MinIO 配置 | MinIO 连接、存储桶或写入失败 |
| `8005` | `400` | 图片分类不合法 | `category` 不是 `avatar/product/background/service` |
| `9101` | `404` | 店铺不存在 | 店铺 ID 不存在或已删除 |
| `9102` | `409` | 店铺已停用 | 下单时选择了停用店铺 |
| `9103` | `409` | 暂无可用的配送门店 | 未指定 `storeId` 且系统中没有启用店铺（`STORE_UNAVAILABLE`） |
| `9201` | `404` | 客服会话不存在 | 会话 ID 不存在 |
| `9202` | `409` | 该客户正在由其他客服接待 | 其他店员持有有效接待锁 |
| `9203` | `409` | 客服接待已失效，请重新进入会话 | 接待锁已过期或已被释放 |
| `9301` | `404` | 地图标注不存在 | 标注不存在或不属于当前账号 |
| `9401` | `404` | 优惠券不存在 | 券模板 ID 不存在 |
| `9402` | `409` | 优惠券已停用 | 使用或发放停用券 |
| `9403` | `404` | 用户优惠券不存在 | 用户券 ID 不存在 |
| `9404` | `409` | 优惠券不可用 | 状态、有效期或范围不满足 |
| `9405` | `400` | 未达到优惠券使用门槛 | 可用商品小计不足 |
| `9406` | `400` | 优惠券适用范围为空 | `PRODUCT` 券未配置商品 |
| `9407` | `409` | 该订单已发放此优惠券 | 同一订单 + 券模板重复发放 |
| `9408` | `404` | 优惠券发放记录不存在 | 发放记录 ID 不存在 |
| `9409` | `409` | 优惠券领取已过期 | 超过领取截止时间 |
| `9410` | `409` | 优惠券已领取 | 重复领取 |
| `9411` | `400` | 发放对象不能为空 | `SPECIFIED` 未选择用户 |
| `9412` | `409` | 优惠券不可领取 | 券模板停用或发放记录失效 |

参数校验失败时，`message` 可能是多个字段错误用 `; ` 拼接的文本，例如：

```json
{
  "code": 400,
  "message": "用户名不能为空; 密码长度需在6-32个字符之间",
  "timestamp": 1760000000000
}
```

## 2. 枚举与字典

### 2.1 枚举值

| 枚举 | 值 | 标签 |
| --- | --- | --- |
| 用户角色 `UserRole` | `CUSTOMER` | 消费者 |
|  | `STAFF` | 店员 |
|  | `ADMIN` | 运营管理员 |
| 用户状态 `UserStatus` | `ENABLED` | 正常 |
|  | `DISABLED` | 禁用 |
| 商品状态 `ProductStatus` | `ON_SALE` | 已上架 |
|  | `OFF_SHELF` | 已下架 |
| 季节 `SeasonSuitability` | `SPRING` | 春季 |
|  | `SUMMER` | 夏季 |
|  | `AUTUMN` | 秋季 |
|  | `WINTER` | 冬季 |
|  | `ALL` | 四季 |
| 订单状态 `OrderStatus` | `PENDING_PAYMENT` | 待支付 |
|  | `PAID` | 已支付 |
|  | `FULFILLING` | 履约中 |
|  | `COMPLETED` | 已完成 |
|  | `CANCELLED` | 已取消 |
|  | `AFTER_SALE` | 售后中 |
|  | `REFUNDED` | 已退款 |
| 支付状态 `PaymentStatus` | `PENDING` | 待支付 |
|  | `SUCCESS` | 支付成功 |
|  | `FAILED` | 支付失败 |
|  | `REFUNDED` | 已退款 |
| 履约节点 `FulfillmentNode` | `ACCEPTED` | 接单 |
|  | `PREPARING` | 备花 |
|  | `DELIVERING` | 配送 |
|  | `SIGNED` | 签收 |
| 评价状态 `ReviewStatus` | `VISIBLE` | 显示 |
|  | `HIDDEN` | 隐藏 |
| 库存变动 `InventoryChangeType` | `STOCK_IN` | 入库 |
|  | `ORDER_DEDUCT` | 下单扣减 |
|  | `ORDER_CANCEL` | 取消订单回补 |
|  | `MANUAL_ADJUST` | 人工调整 |
|  | `AFTER_SALE_RESTORE` | 售后退款回补 |

价格带由后端按 `price` 计算：

| 价格 | `priceBand` |
| --- | --- |
| `< 100` | 平价 |
| `>= 100` 且 `< 300` | 中端 |
| `>= 300` | 高端 |

### 2.2 字典接口

`GET /api/dict/options` · 公开 · `ApiResponse<DictOptions>`

返回前端筛选、表单和状态展示所需的基础选项：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "categories": ["玫瑰", "百合", "康乃馨", "向日葵", "郁金香", "混合花束", "永生花", "绿植", "满天星", "礼盒"],
    "homeCategories": ["玫瑰", "百合", "康乃馨", "向日葵", "郁金香", "混合花束", "永生花", "绿植", "满天星", "礼盒"],
    "homeOccasions": ["表白", "生日", "纪念日", "求婚", "婚礼", "母亲节"],
    "occasions": ["表白", "生日", "纪念日", "求婚", "婚礼", "母亲节", "教师节", "毕业季", "情人节", "七夕", "日常", "办公", "探望", "开业", "乔迁", "聚会", "商务", "感谢", "祝福", "道歉", "鼓励", "思念", "订婚", "结婚", "结婚纪念", "约会", "满月", "百日", "寿宴", "升学", "升职", "退休", "周年庆", "慰问", "探病", "康复祝福", "圣诞派对", "新年", "告白"],
    "festivals": ["情人节", "七夕", "520", "元宵节", "妇女节", "母亲节", "父亲节", "儿童节", "端午节", "教师节", "中秋节", "国庆节", "重阳节", "感恩节", "平安夜", "圣诞节", "元旦", "春节", "毕业季", "周年庆"],
    "flowerMeanings": ["热烈爱情", "至死不渝", "天长地久", "只此一人", "永恒的爱", "永不凋零", "浪漫星河", "只为你来", "爱的告白", "优雅浪漫", "纯洁的爱", "默默守护", "深情不变", "心动瞬间", "温暖祝福", "日日欢喜", "平安顺遂", "节日祝福", "温暖团圆", "幸福启程", "幸福美满", "岁岁平安", "心想事成", "前程似锦", "事业有成", "开业大吉", "乔迁之喜", "学业进步", "金榜题名", "感恩母爱", "温柔守护", "感恩祝福", "感恩每一天", "感谢有你", "真诚祝福", "纯洁高雅", "百年好合", "阳光忠诚", "勇敢追梦", "生机陪伴", "清新每一天", "思念守望", "温柔星河", "友谊长存", "健康平安", "康复祝福"],
    "tagMaxCounts": { "occasions": 8, "festivals": 6, "flowerMeanings": 6 },
    "metrics": {
      "priceMidThreshold": 100.00,
      "priceHighThreshold": 300.00,
      "stockLowThreshold": 10,
      "stockHighThreshold": 50
    },
    "priceBands": ["平价", "中端", "高端"],
    "seasons": [{ "value": "SPRING", "label": "春季" }, { "value": "ALL", "label": "四季" }],
    "roles": [{ "value": "CUSTOMER", "label": "消费者" }],
    "orderStatuses": [{ "value": "PENDING_PAYMENT", "label": "待支付" }],
    "paymentStatuses": [{ "value": "PENDING", "label": "待支付" }],
    "reviewStatuses": [{ "value": "VISIBLE", "label": "显示" }],
    "fulfillmentNodes": [{ "value": "ACCEPTED", "label": "接单" }],
    "inventoryChangeTypes": [{ "value": "STOCK_IN", "label": "入库" }]
  },
  "timestamp": 1760000000000
}
```

注意：`categories`、`homeCategories`、`homeOccasions`、`occasions`、`festivals`、`flowerMeanings`、`priceBands` 是字符串数组；其余枚举项是 `{ value, label }` 数组。`tagMaxCounts` 是场景、节日、花语三类标签各自允许商品选择的最大个数。品类、场景、节日、花语均以数据库 `tag_option` 为唯一来源，管理员在「标签管理」中增删改后，商品编辑选择器与各页面搜索下拉都读取最新列表；`frontend/src/lib/product-tags.ts` 只作为接口未返回时的兜底常量。`homeCategories` 与 `homeOccasions` 是管理员配置后的商城首页展示列表，只包含开启展示的标签并按配置顺序排列。其他枚举从接口读取，不要另行写死。

## 3. 接口总览

| 方法 | 路径 | 权限 | 响应 |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | 公开 | `ApiResponse<UserVO>` |
| POST | `/api/auth/email-code` | 公开 | `ApiResponse<Void>` |
| POST | `/api/auth/login` | 公开 | `ApiResponse<LoginResponse>` |
| POST | `/api/auth/login/email` | 公开 | `ApiResponse<LoginResponse>` |
| POST | `/api/auth/logout` | 登录 | `ApiResponse<Void>` |
| GET | `/api/auth/me` | 登录 | `ApiResponse<UserVO>` |
| PUT | `/api/auth/me` | 登录 | `ApiResponse<UserVO>` |
| PUT | `/api/auth/password` | 登录 | `ApiResponse<Void>` |
| GET | `/api/auth/preferences` | 登录 | `ApiResponse<ThemePreferenceVO>` |
| PUT | `/api/auth/preferences` | 登录 | `ApiResponse<ThemePreferenceVO>` |
| GET | `/api/auth/preferences/map` | 登录 | `ApiResponse<MapPreferenceVO>` |
| PUT | `/api/auth/preferences/map` | 登录 | `ApiResponse<MapPreferenceVO>` |
| POST | `/api/files/images` | 登录 | `ApiResponse<FileUploadVO>` |
| GET | `/api/dict/options` | 公开 | `ApiResponse<DictOptions>` |
| GET | `/api/appearance/auth-background` | 公开 | `ApiResponse<AuthBackgroundVO>` |
| GET | `/api/products` | 公开 | `ApiResponse<PageResult<ProductVO>>` |
| GET | `/api/products/hot` | 公开 | `ApiResponse<ProductVO[]>` |
| GET | `/api/products/{id}` | 公开 | `ApiResponse<ProductVO>` |
| GET | `/api/catalog/flower-materials` | 公开 | `ApiResponse<FlowerMaterialVO[]>` |
| GET | `/api/catalog/wrap-colors` | 公开 | `ApiResponse<WrapColorVO[]>` |
| GET | `/api/catalog/business-hours` | 公开 | `ApiResponse<BusinessHourVO[]>` |
| GET | `/api/stores` | 公开 | `ApiResponse<StoreVO[]>` |
| GET | `/api/cart` | 登录 | `ApiResponse<CartItemVO[]>` |
| POST | `/api/cart/items` | 登录 | `ApiResponse<CartItemVO>` |
| PUT | `/api/cart/items/{id}` | 登录 | `ApiResponse<CartItemVO>` |
| DELETE | `/api/cart/items/{id}` | 登录 | `ApiResponse<Void>` |
| DELETE | `/api/cart` | 登录 | `ApiResponse<Void>` |
| GET | `/api/favorites` | 登录 | `ApiResponse<ProductVO[]>` |
| POST | `/api/favorites/{productId}` | 登录 | `ApiResponse<Void>` |
| DELETE | `/api/favorites/{productId}` | 登录 | `ApiResponse<Void>` |
| GET | `/api/coupons/my` | 消费者/店员/管理员 | `ApiResponse<CustomerCouponVO[]>` |
| POST | `/api/customer-activity/heartbeat` | 消费者 | `ApiResponse<ActivityHeartbeatVO>` |
| POST | `/api/customer-activity/events` | 消费者 | `ApiResponse<ActivityHeartbeatVO>` |
| POST | `/api/customer-activity/end` | 消费者 | `ApiResponse<Void>` |
| GET | `/api/addresses` | 登录 | `ApiResponse<AddressVO[]>` |
| POST | `/api/addresses` | 登录 | `ApiResponse<AddressVO>` |
| GET | `/api/addresses/{id}` | 登录 | `ApiResponse<AddressVO>` |
| PUT | `/api/addresses/{id}` | 登录 | `ApiResponse<AddressVO>` |
| DELETE | `/api/addresses/{id}` | 登录 | `ApiResponse<Void>` |
| PUT | `/api/addresses/{id}/default` | 登录 | `ApiResponse<AddressVO>` |
| GET | `/api/map-annotations` | 登录 | `ApiResponse<MapAnnotationVO[]>` |
| POST | `/api/map-annotations` | 登录 | `ApiResponse<MapAnnotationVO>` |
| DELETE | `/api/map-annotations/{id}` | 登录 | `ApiResponse<Void>` |
| POST | `/api/orders` | 登录 | `ApiResponse<OrderVO>` |
| GET | `/api/orders` | 登录 | `ApiResponse<PageResult<OrderVO>>` |
| GET | `/api/orders/{id}` | 登录 | `ApiResponse<OrderVO>` |
| POST | `/api/orders/{id}/cancel` | 登录 | `ApiResponse<OrderVO>` |
| POST | `/api/orders/{id}/quick-refund` | 登录 | `ApiResponse<OrderVO>` |
| POST | `/api/orders/{id}/after-sale` | 登录 | `ApiResponse<OrderVO>` |
| GET | `/api/orders/{id}/fulfillments` | 登录 | `ApiResponse<FulfillmentVO[]>` |
| POST | `/api/payments/orders/{orderId}` | 登录 | `ApiResponse<PaymentVO>` |
| POST | `/api/payments/{paymentNo}/mock-callback` | 登录 | `ApiResponse<PaymentVO>` |
| GET | `/api/payments/orders/{orderId}` | 登录 | `ApiResponse<PaymentVO>` |
| POST | `/api/reviews` | 登录 | `ApiResponse<ReviewVO>` |
| GET | `/api/reviews/products/{productId}` | 公开 | `ApiResponse<PageResult<ReviewVO>>` |
| GET | `/api/reviews/my` | 登录 | `ApiResponse<PageResult<ReviewVO>>` |
| GET | `/api/recommendations` | 公开（可选登录） | `ApiResponse<RecommendationResponse>` |
| POST | `/api/ai/session` | 公开 | `ApiResponse<AiSessionVO>` |
| POST | `/api/ai/chat` | 公开（匿名需匿名会话） | `text/event-stream` |
| GET | `/api/ai/conversations` | 公开（匿名需匿名会话） | `ApiResponse<AiConversationVO[]>` |
| POST | `/api/ai/conversations` | 公开（匿名需匿名会话） | `ApiResponse<AiConversationVO>` |
| GET | `/api/ai/conversations/{id}` | 公开（匿名需匿名会话） | `ApiResponse<AiConversationDetailVO>` |
| PUT | `/api/ai/conversations/{id}` | 公开（匿名需匿名会话） | `ApiResponse<AiConversationVO>` |
| DELETE | `/api/ai/conversations/{id}` | 公开（匿名需匿名会话） | `ApiResponse<Void>` |
| POST | `/api/ai/conversations/batch-delete` | 公开（匿名需匿名会话） | `ApiResponse<{ count }>` |
| POST | `/api/ai/conversations/batch-pin` | 公开（匿名需匿名会话） | `ApiResponse<{ count }>` |
| GET | `/api/ai/status` | 公开 | `ApiResponse<AiStatusVO>` |
| GET | `/api/ai/prompt-tags` | 公开 | `ApiResponse<AiPromptTagBundleVO>` |
| GET | `/api/staff/orders` | 店员 | `ApiResponse<PageResult<OrderVO>>` |
| GET | `/api/staff/orders/export` | 店员/管理员 | `text/csv` 文件流 |
| GET | `/api/staff/orders/{id}` | 店员 | `ApiResponse<OrderVO>` |
| POST | `/api/staff/orders/{id}/accept` | 店员 | `ApiResponse<FulfillmentVO[]>` |
| POST | `/api/staff/orders/{id}/fulfillment` | 店员 | `ApiResponse<FulfillmentVO[]>` |
| POST | `/api/staff/orders/{id}/cancel` | 店员 | `ApiResponse<OrderVO>` |
| POST | `/api/staff/orders/{id}/quick-refund` | 店员 | `ApiResponse<OrderVO>` |
| POST | `/api/staff/orders/{id}/after-sale` | 店员 | `ApiResponse<OrderVO>` |
| GET | `/api/staff/orders/{id}/fulfillments` | 店员 | `ApiResponse<FulfillmentVO[]>` |
| GET | `/api/staff/coupons/options` | 店员 | `ApiResponse<CouponVO[]>` |
| GET | `/api/staff/orders/{id}/coupons` | 店员 | `ApiResponse<CustomerCouponVO[]>` |
| POST | `/api/staff/orders/{id}/coupons` | 店员 | `ApiResponse<CustomerCouponVO[]>`（按发放数量返回） |
| GET | `/api/staff/insights` | 店员 | `ApiResponse<InsightsOverviewVO>` |
| GET | `/api/staff/insights/customers` | 店员 | `ApiResponse<PageResult<CustomerInsightVO>>` |
| GET | `/api/staff/insights/customers/{userId}` | 店员 | `ApiResponse<CustomerInsightDetailVO>` |
| GET | `/api/staff/products` | 店员 | `ApiResponse<PageResult<ProductVO>>` |
| GET | `/api/staff/products/{id}` | 店员 | `ApiResponse<ProductVO>` |
| POST | `/api/staff/products/{id}/stock` | 店员 | `ApiResponse<InventoryRecord>` |
| GET | `/api/staff/inventory` | 店员 | `ApiResponse<PageResult<InventoryRecord>>` |
| GET | `/api/staff/catalog/flower-materials` | 店员 | `ApiResponse<FlowerMaterialVO[]>` |
| POST | `/api/staff/catalog/flower-materials` | 店员 | `ApiResponse<FlowerMaterialVO>` |
| PUT | `/api/staff/catalog/flower-materials/{id}` | 店员 | `ApiResponse<FlowerMaterialVO>` |
| DELETE | `/api/staff/catalog/flower-materials/{id}` | 店员 | `ApiResponse<Void>` |
| GET | `/api/staff/catalog/wrap-colors` | 店员 | `ApiResponse<WrapColorVO[]>` |
| POST | `/api/staff/catalog/wrap-colors` | 店员 | `ApiResponse<WrapColorVO>` |
| PUT | `/api/staff/catalog/wrap-colors/{id}` | 店员 | `ApiResponse<WrapColorVO>` |
| DELETE | `/api/staff/catalog/wrap-colors/{id}` | 店员 | `ApiResponse<Void>` |
| GET | `/api/staff/menus` | 店员/管理员 | `ApiResponse<StaffMenuVO[]>` |
| GET | `/api/staff/metrics` | 店员 | `ApiResponse<MetricConfigVO>` |
| PUT | `/api/staff/metrics` | 店员 | `ApiResponse<MetricConfigVO>` |
| GET | `/api/staff/metrics/distribution` | 店员 | `ApiResponse<MetricDistributionVO>` |
| GET | `/api/admin/users` | 管理员 | `ApiResponse<PageResult<UserVO>>` |
| GET | `/api/admin/users/export` | 管理员 | `text/csv` 文件流 |
| GET | `/api/admin/users/{id}` | 管理员 | `ApiResponse<UserVO>` |
| POST | `/api/admin/users` | 管理员 | `ApiResponse<UserVO>` |
| PUT | `/api/admin/users/{id}` | 管理员 | `ApiResponse<UserVO>` |
| PUT | `/api/admin/users/{id}/password` | 管理员 | `ApiResponse<Void>` |
| GET | `/api/admin/products` | 管理员 | `ApiResponse<PageResult<ProductVO>>` |
| GET | `/api/admin/products/export` | 管理员 | `text/csv` 文件流 |
| GET | `/api/admin/products/{id}` | 管理员 | `ApiResponse<ProductVO>` |
| POST | `/api/admin/products` | 管理员 | `ApiResponse<ProductVO>` |
| PUT | `/api/admin/products/{id}` | 管理员 | `ApiResponse<ProductVO>` |
| PUT | `/api/admin/products/{id}/status` | 管理员 | `ApiResponse<ProductVO>` |
| DELETE | `/api/admin/products/{id}` | 管理员 | `ApiResponse<Void>` |
| GET | `/api/admin/coupons` | 管理员 | `ApiResponse<CouponVO[]>` |
| POST | `/api/admin/coupons` | 管理员 | `ApiResponse<CouponVO>` |
| PUT | `/api/admin/coupons/{id}` | 管理员 | `ApiResponse<CouponVO>` |
| PUT | `/api/admin/coupons/{id}/status` | 管理员 | `ApiResponse<CouponVO>` |
| GET | `/api/admin/catalog/flower-materials` | 管理员 | `ApiResponse<FlowerMaterialVO[]>` |
| POST | `/api/admin/catalog/flower-materials` | 管理员 | `ApiResponse<FlowerMaterialVO>` |
| PUT | `/api/admin/catalog/flower-materials/{id}` | 管理员 | `ApiResponse<FlowerMaterialVO>` |
| DELETE | `/api/admin/catalog/flower-materials/{id}` | 管理员 | `ApiResponse<Void>` |
| GET | `/api/admin/catalog/wrap-colors` | 管理员 | `ApiResponse<WrapColorVO[]>` |
| POST | `/api/admin/catalog/wrap-colors` | 管理员 | `ApiResponse<WrapColorVO>` |
| PUT | `/api/admin/catalog/wrap-colors/{id}` | 管理员 | `ApiResponse<WrapColorVO>` |
| DELETE | `/api/admin/catalog/wrap-colors/{id}` | 管理员 | `ApiResponse<Void>` |
| GET | `/api/admin/catalog/business-hours` | 管理员 | `ApiResponse<BusinessHourVO[]>` |
| PUT | `/api/admin/catalog/business-hours` | 管理员 | `ApiResponse<BusinessHourVO[]>` |
| GET | `/api/admin/stores` | 管理员 | `ApiResponse<StoreVO[]>` |
| GET | `/api/admin/stores/{id}` | 管理员 | `ApiResponse<StoreVO>` |
| POST | `/api/admin/stores` | 管理员 | `StoreSaveRequest` | `ApiResponse<StoreVO>` |
| PUT | `/api/admin/stores/{id}` | 管理员 | `StoreSaveRequest` | `ApiResponse<StoreVO>` |
| DELETE | `/api/admin/stores/{id}` | 管理员 | 无 | `ApiResponse<Void>` |
| GET | `/api/admin/tags` | 管理员 | `ApiResponse<TagOverviewVO>` |
| POST | `/api/admin/tags` | 管理员 | `ApiResponse<TagOptionVO>` |
| PUT | `/api/admin/tags/{id}` | 管理员 | `ApiResponse<TagOptionVO>` |
| DELETE | `/api/admin/tags/{id}` | 管理员 | `ApiResponse<Void>` |
| PUT | `/api/admin/tags/max-count` | 管理员 | `ApiResponse<{ maxCount: number }>` |
| PUT | `/api/admin/tags/home-display` | 管理员 | `ApiResponse<Void>` |
| GET | `/api/admin/metrics` | 管理员 | `ApiResponse<MetricConfigVO>` |
| PUT | `/api/admin/metrics` | 管理员 | `ApiResponse<MetricConfigVO>` |
| GET | `/api/admin/metrics/distribution` | 管理员 | `ApiResponse<MetricDistributionVO>` |
| GET | `/api/admin/order-settings` | 管理员 | `ApiResponse<OrderSettingVO>` |
| PUT | `/api/admin/order-settings` | 管理员 | `ApiResponse<OrderSettingVO>` |
| GET | `/api/admin/reviews` | 管理员 | `ApiResponse<PageResult<ReviewVO>>` |
| PUT | `/api/admin/reviews/{id}/status` | 管理员 | `ApiResponse<ReviewVO>` |
| PUT | `/api/admin/reviews/{id}/reply` | 管理员 | `ApiResponse<ReviewVO>` |
| GET | `/api/admin/reviews/export` | 管理员 | `text/csv` 文件流 |
| POST | `/api/feedback` | 登录 | `ApiResponse<FeedbackVO>` |
| GET | `/api/admin/operation-logs` | 管理员 | `ApiResponse<PageResult<OperationLog>>` |
| GET | `/api/admin/operation-logs/export` | 管理员 | `text/csv` 文件流 |
| GET | `/api/admin/feedback` | 管理员 | `ApiResponse<PageResult<FeedbackVO>>` |
| PUT | `/api/admin/feedback/{id}/status` | 管理员 | `ApiResponse<FeedbackVO>` |
| DELETE | `/api/admin/feedback/{id}` | 管理员 | `ApiResponse<Void>` |
| GET | `/api/admin/announcements` | 管理员 | `ApiResponse<AnnouncementVO[]>` |
| POST | `/api/admin/announcements` | 管理员 | `AnnouncementSaveRequest` | `ApiResponse<AnnouncementVO>` |
| PUT | `/api/admin/announcements/{id}` | 管理员 | `AnnouncementSaveRequest` | `ApiResponse<AnnouncementVO>` |
| DELETE | `/api/admin/announcements/{id}` | 管理员 | 无 | `ApiResponse<Void>` |
| GET | `/api/admin/staff-menus` | 管理员 | 无 | `ApiResponse<StaffMenuUserVO[]>` |
| GET | `/api/admin/staff-menus/{userId}` | 管理员 | 无 | `ApiResponse<StaffMenuUserVO>` |
| PUT | `/api/admin/staff-menus/{userId}` | 管理员 | `StaffMenuConfigRequest` | `ApiResponse<StaffMenuUserVO>` |
| GET | `/api/admin/staff-menu-templates` | 管理员 | 无 | `ApiResponse<StaffMenuTemplateVO[]>` |
| POST | `/api/admin/staff-menu-templates` | 管理员 | `StaffMenuTemplateSaveRequest` | `ApiResponse<StaffMenuTemplateVO>` |
| PUT | `/api/admin/staff-menu-templates/{id}` | 管理员 | `StaffMenuTemplateSaveRequest` | `ApiResponse<StaffMenuTemplateVO>` |
| DELETE | `/api/admin/staff-menu-templates/{id}` | 管理员 | 无 | `ApiResponse<Void>` |
| GET | `/api/admin/maintenance/retention` | 管理员 | `ApiResponse<RetentionOverviewVO>` |
| PUT | `/api/admin/maintenance/retention/schedule` | 管理员 | `ApiResponse<RetentionOverviewVO>` |
| PUT | `/api/admin/maintenance/retention/days` | 管理员 | `ApiResponse<RetentionOverviewVO>` |
| PUT | `/api/admin/maintenance/retention/enabled` | 管理员 | `ApiResponse<RetentionOverviewVO>` |
| PUT | `/api/admin/maintenance/retention/auto-tables` | 管理员 | `ApiResponse<RetentionOverviewVO>` |
| GET | `/api/admin/maintenance/retention/preview` | 管理员 | `ApiResponse<RetentionPreviewVO>` |
| POST | `/api/admin/maintenance/retention/run` | 管理员 | `ApiResponse<RetentionRunVO>` |
| GET | `/api/admin/maintenance/archives` | 管理员 | `ApiResponse<RetentionArchiveVO[]>` |
| GET | `/api/admin/maintenance/archives/{table}/{fileName}` | 管理员 | `text/csv` 文件流 |
| PUT | `/api/admin/appearance/auth-background` | 管理员 | `ApiResponse<AuthBackgroundVO>` |
| GET | `/api/admin/recommendations/weights` | 管理员 | `ApiResponse<RecommendationWeightsVO>` |
| PUT | `/api/admin/recommendations/weights` | 管理员 | `ApiResponse<RecommendationWeightsVO>` |
| GET | `/api/admin/recommendations/scene-weights` | 管理员 | `ApiResponse<RecommendationSceneWeightVO[]>` |
| PUT | `/api/admin/recommendations/scene-weights` | 管理员 | `ApiResponse<RecommendationSceneWeightVO[]>` |
| GET | `/api/admin/recommendations/logs` | 管理员 | `ApiResponse<PageResult<RecommendationLogVO>>` |
| GET | `/api/admin/recommendations/logs/export` | 管理员 | `text/csv` 文件流 |
| GET | `/api/admin/recommendations/evaluation` | 管理员 | `ApiResponse<RecommendationEvaluationVO>` |
| GET | `/api/admin/recommendations/stats` | 管理员 | `ApiResponse<RecommendationStatsVO>` |
| POST | `/api/admin/ai/care-guide` | 管理员 | `ApiResponse<AiCareGuideVO>` |
| POST | `/api/admin/ai/recommendation-advice` | 管理员 | `ApiResponse<AiWeightAdviceVO>` |
| POST | `/api/admin/ai/recommendation-advice/apply` | 管理员 | `ApiResponse<RecommendationSceneWeightVO[]>` |
| GET | `/api/admin/ai/recommendation-advice/history` | 管理员 | `ApiResponse<PageResult<RecommendationAdviceHistoryVO>>` |
| DELETE | `/api/admin/ai/recommendation-advice/history` | 管理员 | `ApiResponse<Integer>` |
| GET | `/api/admin/ai/metrics` | 管理员 | `ApiResponse<AiMetricsVO>` |
| GET | `/api/admin/ai/calls` | 管理员 | `ApiResponse<PageResult<AiCallLogVO>>` |
| GET | `/api/admin/ai/calls/export` | 管理员 | `text/csv` 文件流 |
| GET | `/api/admin/ai/health` | 管理员 | `ApiResponse<AiHealthVO>` |
| POST | `/api/admin/ai/reindex` | 管理员 | `ApiResponse<AiReindexVO>` |
| GET | `/api/admin/ai/knowledge` | 管理员 | `ApiResponse<AiKnowledgeDocument[]>` |
| POST | `/api/admin/ai/knowledge` | 管理员 | `ApiResponse<AiKnowledgeDocument>` |
| PUT | `/api/admin/ai/knowledge/{id}` | 管理员 | `ApiResponse<AiKnowledgeDocument>` |
| DELETE | `/api/admin/ai/knowledge/{id}` | 管理员 | `ApiResponse<Void>` |
| GET | `/api/admin/ai/prompt-tags` | 管理员 | `ApiResponse<AiPromptTagVO[]>` |
| POST | `/api/admin/ai/prompt-tags` | 管理员 | `ApiResponse<AiPromptTagVO>` |
| PUT | `/api/admin/ai/prompt-tags/{id}` | 管理员 | `ApiResponse<AiPromptTagVO>` |
| DELETE | `/api/admin/ai/prompt-tags/{id}` | 管理员 | `ApiResponse<Void>` |
| POST | `/api/admin/ai/prompt-tags/bulk` | 管理员 | `ApiResponse<AiPromptTagVO[]>` |
| POST | `/api/admin/ai/prompt-tags/generate` | 管理员 | `ApiResponse<AiPromptTagGenerateVO>` |
| GET | `/api/admin/stats/overview` | 管理员 | `ApiResponse<OverviewStatsVO>` |
| GET | `/api/admin/stats/sales-trend` | 管理员 | `ApiResponse<SalesTrendVO[]>` |
| GET | `/api/admin/stats/category-sales` | 管理员 | `ApiResponse<CategorySalesVO[]>` |
| GET | `/api/admin/stats/order-status` | 管理员 | `ApiResponse<OrderStatusVO[]>` |
| GET | `/api/admin/stats/top-products` | 管理员 | `ApiResponse<TopProductVO[]>` |
| GET | `/api/admin/stats/staff-completions` | 管理员 | `ApiResponse<StaffCompletionVO[]>` |

## 4. 认证与个人中心

### 4.1 接口清单

| 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | 公开 | 注册消费者账号（需邮箱验证码） |
| POST | `/api/auth/email-code` | 公开 | 发送邮箱验证码（登录/注册/修改密码/更换邮箱） |
| POST | `/api/auth/login` | 公开 | 使用用户名密码登录并获取 JWT |
| POST | `/api/auth/login/email` | 公开 | 使用邮箱验证码登录并获取 JWT |
| POST | `/api/auth/logout` | 登录 | 吊销当前 JWT 会话 |
| GET | `/api/auth/me` | 登录 | 获取当前用户资料 |
| PUT | `/api/auth/me` | 登录 | 修改当前用户资料 |
| PUT | `/api/auth/password` | 登录 | 修改当前用户密码 |
| GET | `/api/auth/preferences` | 登录 | 获取当前账号的外观偏好 |
| PUT | `/api/auth/preferences` | 登录 | 保存当前账号的外观偏好 |
| GET | `/api/auth/preferences/map` | 登录 | 获取当前账号的地图选点偏好 |
| PUT | `/api/auth/preferences/map` | 登录 | 保存当前账号的地图选点偏好 |

### 4.2 请求体

`RegisterRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `username` | string | 是 | 3-30 位，只允许字母、数字、下划线；全局唯一 |
| `password` | string | 是 | 6-32 位 |
| `nickname` | string | 否 | 最长 30；为空时默认使用用户名 |
| `phone` | string | 否 | 空字符串或中国大陆手机号 `1[3-9]xxxxxxxxx` |
| `email` | string | 是 | 邮箱格式；注册后可作为邮箱验证码登录账号，不可与其他账号重复 |
| `emailCode` | string | 是 | 6 位数字；需先调用 `POST /api/auth/email-code` 且 `scene=REGISTER` |

`LoginRequest`

| 字段 | 类型 | 必填 |
| --- | --- | --- |
| `username` | string | 是 |
| `password` | string | 是 |

`EmailCodeRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `email` | string | 是 | 接收验证码的邮箱 |
| `scene` | string | 是 | `LOGIN`、`REGISTER`、`CHANGE_PASSWORD` 或 `CHANGE_EMAIL`；不同场景的验证码互不通用 |

发送规则：

- 验证码为 6 位数字，有效期 5 分钟，同一邮箱同一场景 60 秒内只能发送一次。
- 启用 Redis 时，验证码与发送冷却分别保存在 `auth:email-code:<SCENE>:<email>` 和 `:cooldown`，通过 Lua 脚本原子预占/校验/消费，多个后端实例共享同一份状态；验证码校验成功后立即删除，不能重复使用。
- Redis 未启用或不可用时自动回退为本机内存存储，仍保证单实例内原子性；此时多实例之间不共享验证码和发送冷却。邮件发送失败会释放本次预占的验证码与冷却，允许立即重试。
- `scene=REGISTER`：邮箱已注册时返回 `1009`。
- `scene=LOGIN`：邮箱未注册返回 `1008`，账号被禁用返回 `1004`。
- `scene=CHANGE_PASSWORD`：验证码发送到当前账号绑定的邮箱；邮箱未注册返回 `1008`，账号被禁用返回 `1004`。
- `scene=CHANGE_EMAIL`：验证码发送到要更换的新邮箱；新邮箱已被注册返回 `1009`。
- 连续输错 5 次后验证码失效，需要重新获取。

`EmailCodeLoginRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `email` | string | 是 | 已注册邮箱 |
| `code` | string | 是 | 6 位数字验证码 |

`UpdateProfileRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `nickname` | string | 否 | 最长 30；不传则不变 |
| `phone` | string | 否 | 传空字符串 `""` 可清空 |
| `email` | string | 否 | 传空字符串 `""` 可清空；改为新邮箱时必须同时提交 `emailCode` |
| `emailCode` | string | 否 | 6 位数字；修改为新邮箱时必填，需先调用 `POST /api/auth/email-code` 且 `scene=CHANGE_EMAIL`，验证码发送到新邮箱 |
| `avatarUrl` | string | 否 | 最长 500；传空字符串 `""` 可清空，恢复默认首字母头像 |

`ChangePasswordRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `oldPassword` | string | 条件 | 原密码；与 `emailCode` 二选一 |
| `emailCode` | string | 条件 | 6 位数字；发送到当前账号绑定邮箱，需 `scene=CHANGE_PASSWORD`；与 `oldPassword` 二选一 |
| `newPassword` | string | 是 | 6-32 位 |

### 4.3 登录响应示例

`POST /api/auth/login`

```json
{
  "username": "customer",
  "password": "customer123"
}
```

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiJ9...",
    "tokenType": "Bearer",
    "expiresIn": 86400,
    "user": {
      "id": 3,
      "username": "customer",
      "nickname": "小梅",
      "phone": "13900000003",
      "email": "customer@flower.local",
      "role": "CUSTOMER",
      "roleLabel": "消费者",
      "status": "ENABLED",
      "statusLabel": "正常",
      "createdAt": "2026-06-30T10:00:00"
    }
  },
  "timestamp": 1760000000000
}
```

### 4.4 关键行为

- 注册固定创建 `CUSTOMER` 角色，状态为 `ENABLED`。
- 登录失败返回 `401/1003`；账号被禁用返回 `403/1004`。
- `POST /api/auth/logout` 需要有效 JWT；控制器允许缺省 `Authorization` 头仅用于容错，实际没有有效令牌会在安全过滤器返回 `401`。令牌已失效时应直接清理本地状态。
- `PUT /api/auth/me` 只更新传入的非 `null` 字段；手机号、邮箱、头像地址传空字符串会清空。
- 邮箱改为新地址时必须提供发送到新邮箱的 `CHANGE_EMAIL` 验证码，否则返回 `400`；验证码错误或过期返回 `400/1006`，新邮箱被占用返回 `409/1009`。清空邮箱不需要验证码。
- 修改密码支持原密码或邮箱验证码两种方式：两者都未提供返回 `400`；原密码错误返回 `400/1005`；验证码错误或过期返回 `400/1006`；未绑定邮箱时无法使用验证码方式。
- 修改密码不会自动使当前 JWT 失效，前端可在成功后要求重新登录。

### 4.5 图片上传

`POST /api/files/images`

- 权限：登录用户即可调用；个人头像、商品图片、背景图片共用此接口。
- 请求：`multipart/form-data`
- 文件字段：`file`，支持 JPG/PNG/WEBP/GIF，单张最大 5MB。
- 内容校验：除声明的 `Content-Type` 外，后端会读取文件头校验 JPEG（`FF D8 FF`）、PNG（`89 50 4E 47 0D 0A 1A 0A`）、GIF（`GIF87a`/`GIF89a`）和 WebP（`RIFF....WEBP`）魔数；声明类型与实际内容不一致、空文件或伪造扩展名返回 `400/FILE_TYPE_INVALID`。
- 分类字段：`category`，取值为 `avatar`、`product`、`background`，默认 `product`。
- 响应：`ApiResponse<FileUploadVO>`，`data.url` 可直接保存到 `avatarUrl` 或 `imageUrl`。

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "url": "http://localhost:9000/flower-shop/product/2026-11-04/xxx.jpg",
    "objectName": "product/2026-11-04/xxx.jpg",
    "originalName": "rose.jpg",
    "contentType": "image/jpeg",
    "size": 245760
  },
  "timestamp": 1760000000000
}
```

MinIO 配置位于 `application.yml` 的 `app.minio`，默认关闭；启用后需保证 `bucket` 可公开读取，或配置 `public-url` 指向可访问的对象前缀。

### 4.6 登录页背景（外观设置）

登录页与注册页共用一张全局背景图，由管理员统一配置，所有访客读取。

`GET /api/appearance/auth-background`（公开）

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "backgroundType": "IMAGE",
    "imageUrl": "http://localhost:9000/flower-shop/background/2026-11-05/xxx.jpg",
    "backgroundOpacity": 0.78,
    "backgroundBlur": 0,
    "componentOpacity": 1,
    "palette": "rose-pine-dawn",
    "accent": "custom",
    "customAccent": "#b4637a",
    "fontFamily": "serif",
    "fontSize": 16,
    "showMascot": true,
    "showBackToTop": true,
    "updatedAt": "2026-11-05T10:30:00"
  },
  "timestamp": 1760000000000
}
```

- `backgroundType`：`NONE`（无背景）、`GRADIENT`（渐变光晕，与页面背景渐变一致）、`IMAGE`（自定义图片），默认 `NONE`；早期没有该字段的数据按是否有 `imageUrl` 推断为 `IMAGE`/`NONE`。
- `imageUrl` 为空或不存在时，前端使用默认主题背景。
- 图片地址由 `POST /api/files/images`（`category=background`）上传获得。
- `backgroundOpacity`：遮罩不透明度，取值 `0.4–0.98`，默认 `0.78`，仅对 `IMAGE` 生效。
- `backgroundBlur`：背景模糊像素，取值 `0–20`，默认 `0`（清晰），仅对 `IMAGE` 生效。
- `componentOpacity`：登录卡片与左侧介绍栏的不透明度，取值 `0.4–1`，默认 `1`。
- `palette`：登录页表面配色，可选 `default` / `rose-pine-dawn` / `catppuccin-latte` / `everforest-light` / `rose-pine`，默认 `default`。
- `accent`：登录页强调色，可选 `sky` / `blue` / `violet` / `rose` / `emerald` / `amber` / `orange` / `custom`，默认 `sky`。
- `customAccent`：`accent` 为 `custom` 时使用的 `#RRGGBB` 颜色，默认 `#38bdf8`。
- `fontFamily`：登录页与注册页字体风格，可选 `default` / `serif` / `rounded` / `kai`，默认 `default`。
- `fontSize`：登录页与注册页基础字号（px），取值 `12–20`，默认 `14`。
- `showMascot`：登录页与注册页右下角看板娘是否显示，默认 `true`。
- `showBackToTop`：登录页与注册页装饰性置顶按钮是否显示，默认 `true`。
- 历史六字体值会在读取时归并为四种系统字体：`sans`/`pixel` → `default`，`round` → `rounded`，`hand` → `kai`，`decol` → `serif`。
- 配色、字体、字号、看板娘与置顶按钮仅作用于登录页与注册页，不改变已登录用户本机的个人外观偏好。

`PUT /api/admin/appearance/auth-background`（管理员）

```json
{
  "backgroundType": "IMAGE",
  "imageUrl": "http://localhost:9000/flower-shop/background/2026-11-05/xxx.jpg",
  "backgroundOpacity": 0.72,
  "backgroundBlur": 4,
  "componentOpacity": 0.9,
  "palette": "rose-pine-dawn",
  "accent": "custom",
  "customAccent": "#b4637a",
  "fontFamily": "serif",
  "fontSize": 16,
  "showMascot": false,
  "showBackToTop": false
}
```

- `imageUrl` 传空字符串或空白字符表示清除背景，响应中 `imageUrl` 为 `null`。
- `backgroundType` 省略时按 `imageUrl` 是否有值推断为 `IMAGE`/`NONE`；传 `GRADIENT` 时无需图片。
- 三个调节参数、配色、字体、字号与两个开关字段均可省略；省略时保持服务端已有值，便于旧客户端只更新背景。
- 配色字段取值非法、`fontFamily` 不在允许范围、`fontSize` 不在 `12–20` 或 `customAccent` 不是 `#RRGGBB` 时返回 `400`。

### 4.7 用户外观偏好

外观偏好按账号保存，登录后读取、修改后自动同步；导航布局、侧栏固定状态和顶部栏开关也随账号保存。登录页背景与配色（`palette` / `accent` / `customAccent`）仍是 4.6 的全局配置。

`GET /api/auth/preferences`（登录）

- 已保存：返回 `ApiResponse<ThemePreferenceVO>`；
- 未保存：`data` 为空（响应中省略），前端可用当前本地主题初始化并调用 `PUT`。

`PUT /api/auth/preferences`（登录）

```json
{
  "mode": "dark",
  "palette": "rose-pine",
  "accent": "rose",
  "customAccent": "#c25b6a",
  "fontFamily": "default",
  "fontSize": 15.5,
  "radius": "round",
  "density": "comfortable",
  "sidebarStyle": "follow",
  "scale": 1,
  "reduceMotion": false,
  "highContrast": false,
  "background": "gradient",
  "backgroundImage": "",
  "backgroundOpacity": 0.82,
  "backgroundBlur": 0,
  "componentOpacity": 1,
  "sidebarPinned": true,
  "sidebarLocked": false,
  "topbarVisible": true,
  "navLayout": "sidebar",
  "mascotModel": "Diana",
  "mascotCollapsed": false,
  "couponAdminOverviewChart": true,
  "couponAdminVisualStats": true,
  "couponStaffOverview": false,
  "couponStaffCardChart": false
}
```

字段约束：

| 字段 | 取值 |
| --- | --- |
| `mode` | `light` / `dark` / `system` |
| `palette` | `default` / `rose-pine-dawn` / `catppuccin-latte` / `everforest-light` / `rose-pine` |
| `accent` | `sky` / `blue` / `violet` / `rose` / `emerald` / `amber` / `orange` / `custom` |
| `customAccent` | `#RRGGBB` |
| `fontFamily` | `default` / `serif` / `rounded` / `kai` |
| `fontSize` | `12–20`，默认 `14` |
| `radius` | `compact` / `default` / `comfortable` / `round` |
| `density` | `compact` / `comfortable` |
| `sidebarStyle` | `follow` / `panel` / `accent` |
| `scale` | 0.8–1.2 |
| `background` | `solid` / `gradient` / `animated` / `image` |
| `backgroundImage` | ≤ 500 字符 |
| `backgroundOpacity` / `componentOpacity` | 0–1 |
| `backgroundBlur` | 0–30 |
| `sidebarPinned` | boolean，左侧菜单栏是否固定展开，按账号保存 |
| `sidebarLocked` | boolean，左侧菜单栏是否固定收起（悬停不展开），与 `sidebarPinned` 互斥；按账号保存 |
| `topbarVisible` | boolean，是否显示顶部栏，按账号保存 |
| `navLayout` | `sidebar` / `top`，导航使用左侧菜单或顶部菜单；缺省按 `sidebar` 处理，按账号保存 |
| `mascotModel` | `Diana` / `Ava`，看板娘模型；缺省按 `Diana` 处理，按账号保存 |
| `mascotCollapsed` | boolean，看板娘是否折叠为头像图标；缺省 `false`，按账号保存 |
| `couponAdminOverviewChart` | boolean，优惠券管理页是否展开数据概览图；缺省 `true`，按账号保存 |
| `couponAdminVisualStats` | boolean，优惠券管理页卡片是否使用图表模式；缺省 `true`，按账号保存 |
| `couponStaffOverview` | boolean，优惠券发放页是否展开数据概览；缺省 `false`，按账号保存 |
| `couponStaffCardChart` | boolean，优惠券发放页卡片是否使用图表模式；缺省 `false`，按账号保存 |

`GET /api/auth/preferences/map`（登录）

- 返回 `ApiResponse<MapPreferenceVO>`；未保存时 `snapToLandmark` 为 `false`。
- 地图选点偏好按账号保存，跨浏览器/设备登录同一账号时同步。

`PUT /api/auth/preferences/map`（登录）

```json
{
  "snapToLandmark": true
}
```

- 只更新地图选点开关，不会覆盖用户的外观偏好；`snapToLandmark` 必填，缺失时返回 `400`。
- 该开关控制地址选择器选点后是否自动跳转到最近地标。

新注册用户（以及管理员新建用户）会自动写入以下默认外观偏好；已有偏好的用户不会被覆盖：

```json
{
  "mode": "light",
  "palette": "default",
  "accent": "emerald",
  "customAccent": "#38bdf8",
  "fontFamily": "default",
  "fontSize": 14,
  "radius": "comfortable",
  "density": "comfortable",
  "sidebarStyle": "panel",
  "scale": 0.999,
  "reduceMotion": false,
  "highContrast": true,
  "background": "gradient",
  "backgroundImage": "",
  "backgroundOpacity": 0.844,
  "backgroundBlur": 0,
  "componentOpacity": 0.999
}
```

表结构：`user_theme_preference`，主键 `user_id`，外键关联 `sys_user.id`；侧栏固定字段为 `sidebar_pinned` / `sidebar_locked`，导航布局字段为 `nav_layout`，顶部栏开关为 `topbar_visible`，地图选点偏好字段为 `map_snap_to_landmark`。
- 最长 500 字符；更新会记录操作日志（模块「外观管理」）。
- 数据保存在 `appearance_setting` 表单行记录（`id=1`），首次读取或更新时自动创建。

### 4.8 地址簿

地址簿按账号保存，结算时可传 `addressId` 让后端快照收货信息；高德地图选点坐标会随地址保存，并写入订单用于履约地图。

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/addresses` | 登录 | 无 | `ApiResponse<AddressVO[]>` |
| POST | `/api/addresses` | 登录 | `AddressSaveRequest` | `ApiResponse<AddressVO>` |
| GET | `/api/addresses/{id}` | 登录 | 无 | `ApiResponse<AddressVO>` |
| PUT | `/api/addresses/{id}` | 登录 | `AddressSaveRequest` | `ApiResponse<AddressVO>` |
| DELETE | `/api/addresses/{id}` | 登录 | 无 | `ApiResponse<Void>` |
| PUT | `/api/addresses/{id}/default` | 登录 | 无 | `ApiResponse<AddressVO>` |

`AddressSaveRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `receiverName` | string | 是 | 最长 50 |
| `receiverPhone` | string | 是 | 中国大陆手机号 |
| `label` | string | 否 | 最长 10，默认「家」 |
| `province` / `city` / `district` | string | 否 | 各最长 30 |
| `detailAddress` | string | 是 | 最长 100 |
| `formattedAddress` | string | 否 | 地图逆地理编码地址，最长 150 |
| `longitude` / `latitude` | number | 否 | 必须同时提供；GCJ-02 坐标 |
| `isDefault` | boolean | 否 | 设为默认地址 |

说明：

- 每个账号最多 10 个地址，超出返回 `409/9002`；地址不存在或不属于当前用户返回 `404/9001`。
- 第一个地址自动成为默认地址；设置新默认地址会自动取消旧默认地址。
- 删除默认地址后，剩余地址中最近更新的一个会自动成为默认地址；历史订单快照不受影响。
- `AddressVO.fullAddress` 由省、市（与省相同时去重）、区、详细地址拼接；没有省市区时回退到 `formattedAddress`。
- 地址与坐标只允许当前用户访问；下单时后端会校验 `addressId` 归属并覆盖请求里的收货快照字段。

### 4.9 地图标注

地图标注按账号保存，供员工履约详情、管理端店铺总览和员工门店地图共享使用；每个账号只能读取和删除自己的标注。

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/map-annotations` | 登录 | 无 | `ApiResponse<MapAnnotationVO[]>` |
| POST | `/api/map-annotations` | 登录 | `MapAnnotationSaveRequest` | `ApiResponse<MapAnnotationVO>` |
| DELETE | `/api/map-annotations/{id}` | 登录 | 无 | `ApiResponse<Void>` |

`MapAnnotationSaveRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `name` | string | 是 | 最长 60 |
| `note` | string | 否 | 最长 255 |
| `longitude` / `latitude` | number | 是 | GCJ-02 坐标；经度 -180–180，纬度 -90–90 |

说明：

- 列表按 `updatedAt`、`id` 倒序返回当前登录账号的标注。
- 删除不存在或不属于当前账号的标注返回 `404/9301`；删除采用逻辑删除。
- 标注点坐标为个人地图辅助信息，不参与订单配送范围或履约状态计算。

### 4.10 首页公告

公告栏支持多条公告：公开列表按置顶、发布时间倒序返回启用公告；管理端可新建、编辑、删除公告并控制展示状态。

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/announcements` | 公开 | 无 | `ApiResponse<AnnouncementVO[]>` |
| POST | `/api/announcements/{id}/view` | 公开 | 无 | `ApiResponse<number>`（自增后的浏览量） |
| GET | `/api/admin/announcements` | 管理员 | 无 | `ApiResponse<AnnouncementVO[]>` |
| POST | `/api/admin/announcements` | 管理员 | `AnnouncementRequest` | `ApiResponse<AnnouncementVO>` |
| PUT | `/api/admin/announcements/{id}` | 管理员 | `AnnouncementRequest` | `ApiResponse<AnnouncementVO>` |
| DELETE | `/api/admin/announcements/{id}` | 管理员 | 无 | `ApiResponse<void>` |

`AnnouncementVO`：`{ id, title, summary, content, category, pinned, hot, enabled, views, publishedAt, updatedAt }`。

`AnnouncementRequest`：`{ title, summary, content, category, pinned, hot, enabled, publishedAt }`。

- `title` 必填，最长 120 字符；`content` 必填，最长 2000 字符；`summary` 最长 255 字符。
- `category` 取值：`activity`（活动）、`new`（上新）、`delivery`（配送）、`store`（门店）、`holiday`（节日）。
- `pinned=true` 的公告展示为首页顶部置顶横幅；`hot=true` 用于列表 HOT 标记。
- `publishedAt` 为空时新建取当前时间、更新保留原发布时间。
- 公开列表只返回 `enabled=true` 的公告，按 `pinned`、`publishedAt` 倒序排列；调用浏览量接口时公告不存在或已停用返回 `404`。
- 首页公告栏在公开列表为空时整块隐藏；访客打开详情时浏览量 `+1`。

## 5. 商品浏览与字典

### 5.1 公开商品接口

| 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/api/products` | 公开 | 组合条件分页检索，仅返回已上架商品 |
| GET | `/api/products/hot` | 公开 | 热销商品，按销量降序，最多 8 条 |
| GET | `/api/products/{id}` | 公开 | 商品详情，仅已上架商品可访问 |

`GET /api/products` 查询参数：

| 参数 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `page` | long | `1` | 页码 |
| `size` | long | `10` | 每页数量，最大 100 |
| `keyword` | string |  | 模糊匹配商品名、花语、场景标签、节日标签 |
| `category` | string |  | 品类精确匹配，如 `玫瑰` |
| `occasion` | string |  | 场景标签模糊匹配，如 `表白` |
| `festival` | string |  | 节日标签模糊匹配 |
| `season` | string |  | `SPRING/SUMMER/AUTUMN/WINTER/ALL`；会同时匹配对应季节和 `ALL` |
| `minPrice` | number |  | 最低价格，包含边界 |
| `maxPrice` | number |  | 最高价格，包含边界 |
| `stockLevel` | string |  | `ALL/OVERSTOCK/SUFFICIENT/LOW`，按指标配置中的库存阈值分档筛选 |
| `sort` | string | `recommend` | `recommend`（综合推荐，仅公开列表且无 `keyword` 时生效）、`sales_desc`、`price_asc`、`price_desc`、`newest`、`rating_desc`、`stock_asc`、`stock_desc`；其他值回退为销量降序 |

说明：

- 公开接口忽略 `status` 参数，始终只查 `ON_SALE`。
- `sort=recommend` 使用 `catalog` 推荐场景的权重和当季/节日上下文重新排序；带 `keyword` 时回退为普通销量排序。默认推荐排序会按当前页把实际展示的商品写入 `catalog` 推荐日志；带分类、场合、节日、季节或价格筛选时只要仍走推荐排序也会记录当前页。管理端/店员端商品列表和显式排序不会写推荐日志，未传排序时仍按销量降序。
- 综合推荐最多扫描前 `app.recommendation.catalog-scan-limit`（默认 500）条候选，筛选结果总数仍按完整条件统计。
- `season` 非法时返回 `400`，消息为“季节参数不合法”。
- `occasionTags`、`festivalTags` 是逗号分隔字符串；`occasion`/`festival` 查询参数目前是单个模糊匹配值，不支持把多个标签拼成一个字符串做多选筛选。
- 商品详情下架或不存在分别返回 `409/2002`、`404/2001`。
- 热销接口返回数组，不分页；缓存约 5 分钟。

商品列表响应示例（`ProductVO` 单条）：

```json
{
  "id": 1,
  "name": "红玫瑰花束·11枝",
  "category": "玫瑰",
  "flowerMeaning": "热烈爱意，真诚告白",
  "occasionTags": "表白,纪念日,求婚",
  "festivalTags": "情人节,七夕",
  "price": 199.00,
  "originalPrice": 239.00,
  "stock": 120,
  "imageUrl": "/images/products/rose-11.svg",
  "description": "精选红玫瑰与尤加利叶搭配。",
  "giftAccessories": "手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1",
  "careGuide": "01 45° 斜剪根\\n收到花束后，在根部以上 2cm 处以 45° 斜剪。\\n\\n02 去叶入水\\n摘除会浸入水中的叶片，每两天换水。",
  "seasonSuitability": "ALL",
  "seasonLabel": "四季",
  "priceBand": "中端",
  "salesCount": 320,
  "ratingAvg": 4.80,
  "ratingCount": 86,
  "status": "ON_SALE",
  "statusLabel": "已上架",
  "createdAt": "2026-05-21T10:00:00",
  "updatedAt": "2026-10-28T10:00:00"
}
```

### 5.2 商品配置公开数据

| 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/api/catalog/flower-materials` | 公开 | 启用的花材列表，按 `sortOrder` 升序 |
| GET | `/api/catalog/wrap-colors` | 公开 | 启用的包装色系列表，按 `sortOrder` 升序 |
| GET | `/api/catalog/business-hours` | 公开 | 周一至周日营业时间 |

公开接口只返回 `enabled=true` 的花材/色系；管理端 `/api/admin/catalog/*` 返回全部记录并支持删除、营业时间维护。店员端 `/api/staff/catalog/*` 受 `staff.catalog` 菜单控制：`GET` 需要 `VIEW`，新增需要 `CREATE`，编辑需要 `UPDATE`，删除需要 `DELETE`（`READ_ONLY`/`MAINTAIN` 无删除权限，返回 `403/9602`）；店员可读取全部记录并新增/编辑/删除花材与包装色系，但不维护营业时间。花材和包装色系保存后立即生效，商品详情与结算页会重新读取。

```ts
export interface FlowerMaterialVO {
  id: number;
  name: string;
  latinName?: string;
  note?: string;
  colorHex?: string;
  imageUrl?: string;
  enabled: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt?: string;
}

export interface WrapColorVO {
  id: number;
  name: string;
  hex: string;
  ringHex?: string;
  description?: string;
  enabled: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt?: string;
}

export interface BusinessHourVO {
  dayOfWeek: number;
  dayLabel: string;
  openTime: string;
  closeTime: string;
  enabled: boolean;
  note?: string;
}
```

`BusinessHourVO.openTime` / `closeTime` 为 `HH:mm`。商品 `giftAccessories` 为 `null` 时前端展示默认配件，空字符串时展示“无”。

结算页按营业时间生成可选送达时刻，至少提前 1 小时、最多预约 6 天内；后端 `BusinessHourService` 使用相同窗口校验。商品 `careGuide` 为空时前端使用默认养护指南；纯文本按空行分章节，每段第一行作为小标题；标题为「常见小状况」的章节会渲染为右侧提示卡，正文每行一条「问题：处理方法」。

## 6. 购物车

### 6.1 接口清单

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/cart` | 登录 | 无 | `ApiResponse<CartItemVO[]>` |
| POST | `/api/cart/items` | 登录 | `CartAddRequest` | `ApiResponse<CartItemVO>` |
| PUT | `/api/cart/items/{id}` | 登录 | `CartUpdateRequest` | `ApiResponse<CartItemVO>` |
| DELETE | `/api/cart/items/{id}` | 登录 | 无 | `ApiResponse<Void>` |
| DELETE | `/api/cart` | 登录 | 无 | `ApiResponse<Void>` |

### 6.2 请求体

`CartAddRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `productId` | number | 是 | 商品 ID |
| `quantity` | number | 是 | 1-99 |

`CartUpdateRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `quantity` | number | 是 | 1-99 |

### 6.3 关键行为

- 购物车按当前用户隔离；列表按购物车记录 ID 降序。
- 加入已存在商品时会累加数量，合并后总数量必须在 1-99 且不能超过库存。
- `available=false` 表示商品已下架或库存小于购买数量，前端应提示用户调整或移除。
- 商品已被彻底删除时，该购物车记录不会出现在列表中。
- `DELETE /api/cart/items/{id}` 只能删除当前用户自己的记录，否则返回 `404/3001`。
- 清空购物车不会影响订单和收藏。
- 创建订单成功后，被选中的购物车记录会被自动删除。

## 7. 收藏

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/favorites` | 登录 | 无 | `ApiResponse<ProductVO[]>` |
| POST | `/api/favorites/{productId}` | 登录 | 无 | `ApiResponse<Void>` |
| DELETE | `/api/favorites/{productId}` | 登录 | 无 | `ApiResponse<Void>` |

说明：

- 收藏列表只返回仍在售的商品；已下架商品不会展示。
- 重复收藏是幂等操作，不会报错。
- 取消不存在的收藏也是幂等操作。
- 收藏商品不存在返回 `404/2001`，已下架返回 `409/2002`。
- 收藏列表没有分页，前端如需分页应在本地处理或让后端补充接口。

## 8. 订单（用户端）

### 8.1 接口清单

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| POST | `/api/orders` | 登录 | `CreateOrderRequest` | `ApiResponse<OrderVO>` |
| GET | `/api/orders` | 登录 | `page`、`size`、`status`、`keyword` | `ApiResponse<PageResult<OrderVO>>` |
| GET | `/api/orders/{id}` | 登录 | 无 | `ApiResponse<OrderVO>` |
| POST | `/api/orders/{id}/cancel` | 登录 | `CancelOrderRequest` 可选 | `ApiResponse<OrderVO>` |
| POST | `/api/orders/{id}/quick-refund` | 登录 | `QuickRefundRequest` 可选 | `ApiResponse<OrderVO>` |
| POST | `/api/orders/{id}/after-sale` | 登录 | `AfterSaleRequest` | `ApiResponse<OrderVO>` |
| GET | `/api/orders/{id}/fulfillments` | 登录 | 无 | `ApiResponse<FulfillmentVO[]>` |

### 8.2 请求体

`CreateOrderRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `cartItemIds` | number[] | 否 | 要结算的购物车记录 ID；不传或空数组表示结算整个购物车；不能与 `buyNow` 同时传非空数组 |
| `buyNow` | object | 否 | 立即购买单项 `BuyNowItemRequest`；传此字段时不读取、不修改也不清空购物车，购物车为空也可下单；与 `cartItemIds` 互斥（同时传非空 `cartItemIds` 返回 `400/400`） |
| `addressId` | number | 否 | 地址簿 ID；提供时后端校验归属并覆盖收货快照字段 |
| `storeId` | number | 否 | 发货店铺 ID；不传时使用 `sortOrder`、`id` 最前的启用店铺，但没有任何启用店铺时返回 `409/9103`；显式指定时店铺不存在/停用分别返回 `404/9101`、`409/9102` |
| `receiverName` | string | 是 | 最长 50；兼容旧客户端，提供 `addressId` 时以地址簿为准 |
| `receiverPhone` | string | 是 | 中国大陆手机号；提供 `addressId` 时以地址簿为准 |
| `receiverAddress` | string | 是 | 最长 255；提供 `addressId` 时以地址簿为准 |
| `receiverLongitude` / `receiverLatitude` | number | 否 | 未传 `addressId` 时的地图坐标，必须同时提供 |
| `remark` | string | 否 | 最长 255 |
| `greetingCard` | string | 否 | 贺卡内容，最长 100 |
| `deliveryAt` | datetime | 否 | 同城配送预约时间；快递订单忽略并清空 |

`BuyNowItemRequest`（`CreateOrderRequest.buyNow`）

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `productId` | number | 是 | 立即购买的商品 ID |
| `quantity` | number | 是 | 购买数量，整数 1–99 |
| `specId` | number | 否 | 所选商品规格 ID；省略或 `<=0` 表示不选规格；跨商品或已停用规格返回 `400/400` |
| `wrapId` | number | 否 | 所选包装色系 ID；省略或 `<=0` 表示不选包装；已停用包装返回 `400/400` |

`CancelOrderRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `reason` | string | 否 | 最长 200；不传时使用默认原因 |

`QuickRefundRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `reason` | string | 否 | 最长 200；用户端快速退款可不传，传入时追加到 `afterSaleReason` |

`AfterSaleRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `reason` | string | 是 | 最长 200 |

### 8.3 创建订单示例

```json
{
  "cartItemIds": [1, 2],
  "addressId": 1,
  "storeId": 1,
  "receiverName": "李同学",
  "receiverPhone": "13800138000",
  "receiverAddress": "上海市杨浦区示例路 1 号",
  "receiverLongitude": 121.5201,
  "receiverLatitude": 31.2596,
  "remark": "请在工作日送达"
}
```

立即购买（不经过购物车）：

```json
{
  "buyNow": {
    "productId": 1,
    "quantity": 3,
    "specId": 2,
    "wrapId": 1
  },
  "addressId": 1,
  "storeId": 1,
  "userCouponId": 1,
  "receiverName": "李同学",
  "receiverPhone": "13800138000",
  "receiverAddress": "上海市杨浦区示例路 1 号"
}
```

说明：

- 后端按当前商品/规格价格重新计算金额，忽略客户端传入的金额；立即购买模式下单价取所选 `specId` 的规格价，未选规格时取商品价，包装色系不参与计价，与普通加购一致。
- 下单会原子扣减库存并写入库存变动记录，订单初始状态为 `PENDING_PAYMENT`。
- 成功后返回订单快照，包含 `items`；购物车结算模式下对应购物车记录被删除。`buyNow` 模式不新增、不清空也不修改任何购物车记录；与 `cartItemIds` 同时传非空数组返回 `400/400`。
- 传 `addressId` 时，收货人、电话、地址和坐标来自地址簿快照，避免客户端伪造；地址不存在或不属于当前用户返回 `404/9001`。
- 后端用店铺坐标与收货坐标计算直线距离：店铺和收货坐标都存在且距离超过店铺 `deliveryRadiusKm` 时，订单为 `EXPRESS`（快递配送），否则为 `DELIVERY`（同城配送）；坐标缺失时按 `DELIVERY` 处理。
- 订单快照 `storeId/storeName/storeAddress/storeLongitude/storeLatitude`、`deliveryType`、`deliveryTypeLabel`、`deliveryDistanceKm`；`EXPRESS` 订单会清空 `deliveryAt`，不再校验同城配送时段。
- 如果指定 `cartItemIds`，所有记录都必须属于当前用户，否则返回 `404/3001`。
- 购物车为空返回 `400/3002`（仅购物车结算模式；`buyNow` 模式不依赖购物车）。
- 商品不存在、下架、库存不足分别返回 `404/2001`、`409/2002`、`409/2003`；`buyNow` 数量缺失/非 1–99 整数返回 `400/400`。
- `buyNow` 与 `cartItemIds` 同时传非空数组返回 `400/400`；规格/包装色系缺失、停用或不属于该商品返回 `400/400`。

### 8.4 订单状态流转

```text
PENDING_PAYMENT --支付成功--> PAID --店员接单--> FULFILLING
FULFILLING --PREPARING--> FULFILLING --DELIVERING--> FULFILLING --SIGNED--> COMPLETED
PENDING_PAYMENT --用户取消/店员取消--> CANCELLED
PAID --店员取消--> CANCELLED（退款并回补库存、减少销量）
PAID --用户/店员快速退款（未接单）--> REFUNDED（退款、回补库存、减少销量并退回优惠券）
COMPLETED --用户申请售后--> AFTER_SALE
AFTER_SALE --店员同意--> REFUNDED（退款并回补库存、减少销量）
AFTER_SALE --店员拒绝--> COMPLETED
```

### 8.5 关键行为

- 用户端订单列表/详情只允许访问自己的订单。
- 用户取消仅允许 `PENDING_PAYMENT`，会回补库存并把待支付支付单标记为 `FAILED`。
- 待支付订单的有效期由管理员在 `/admin/orders` 配置的支付限时决定（默认 30 分钟，范围 1–1440 分钟）；创建订单时写入 `paymentExpireAt`，已有订单保留原截止时间。超时会自动取消、回补库存并把待支付支付单标记为 `FAILED`。过期后发起支付或回调返回 `409/4005`。
- 用户申请售后仅允许 `COMPLETED`，申请后订单变为 `AFTER_SALE`，此时尚未退款。
- 用户快速退款 `POST /api/orders/{id}/quick-refund` 仅允许本人已支付且未接单（`PAID`）的订单，无需人工审核：订单与支付记录变为 `REFUNDED`，`afterSaleReason` 为 `快速退款`（传入原因追加 `：原因`），回补库存、减少销量并退回本单使用的优惠券。他人订单返回 `404/4001`；待支付、已接单、已退款等其他状态返回 `409/4002`。用户端「我的订单」列表与订单详情仅对 `PAID` 订单显示“快速退款”。
- `GET /api/orders/{id}/fulfillments` 只允许订单所属用户访问；未接单时返回空数组。
- 订单列表支持 `status` 精确筛选，使用枚举值。
- 订单列表支持 `keyword` 模糊搜索订单号、收货人、收货电话或订单商品名称，搜索范围仅限当前用户自己的订单。
- `OrderVO.buyerUsername`、`buyerNickname`、`buyerPhone` 主要出现在店员端和创建订单响应中，普通用户列表/详情中通常省略。
- 订单项会快照 `specId`/`specName`、`wrapId`/`wrapName`、`flowerSummary` 与 `giftAccessories`；之后修改花材库、包装色系或商品配件不会改变历史订单。旧订单缺少快照字段时前端应显示“未记录”或“无”。
- `OrderVO` 同时返回发货店铺快照、配送方式与距离；`EXPRESS` 订单在店员发货后通过 `trackingNo` 返回快递单号，旧订单这些字段可能缺失。

### 8.6 客服咨询

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/service/conversation` | 登录 | 无 | `ApiResponse<ServiceConversationDetailVO>`（同时清零客户未读） |
| GET | `/api/service/unread` | 登录 | 无 | `ApiResponse<Integer>`（仅读取未读数，不清零） |
| DELETE | `/api/service/conversation` | 登录 | 无 | `ApiResponse<ServiceConversationDetailVO>`（删除全部消息并释放客服锁） |
| POST | `/api/service/context` | 登录 | `ServiceContextRequest` | `ApiResponse<ServiceConversationDetailVO>` |
| POST | `/api/service/messages` | 登录 | `ServiceMessageRequest` | `ApiResponse<ServiceConversationDetailVO>` |

`ServiceContextRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `type` | string | 是 | `PRODUCT` 或 `ORDER` |
| `productId` | number | 商品咨询必填 | 商品 ID；后端重新加载商品快照 |
| `orderId` | number | 订单咨询必填 | 订单 ID；必须是当前用户自己的订单 |
| `specName` | string | 否 | 商品规格名，最长 60 |
| `wrapName` | string | 否 | 包装名，最长 60 |
| `quantity` | number | 否 | 商品咨询数量，后端归一化到 1–99，默认 1 |

`ServiceMessageRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `content` | string | 条件 | 消息正文，去除首尾空白后 1–1000 字 |
| `imageUrl` | string | 条件 | 图片地址，最长 500；与 `content` 至少提供一个 |

说明：

- 每个用户只有一个客服会话；商品/订单咨询作为 `PRODUCT`/`ORDER` 消息追加到同一会话，用户之后发送的文本为 `TEXT` 消息。
- 商品上下文由后端按 `productId` 重新加载，包含 `productId/name/category/imageUrl/price/originalPrice/specName/wrapName/quantity`；订单上下文包含订单号、状态、金额、收货信息、配送信息和商品项快照。
- 订单咨询使用订单归属校验，访问他人订单返回 `404/4001`。
- `ServiceConversationDetailVO` 为 `{ conversation, messages }`；`conversation` 包含 `id/userId/userNickname/userUsername/userPhone/userAvatarUrl/lastMessagePreview/lastMessageAt/lastSenderRole/customerUnread/staffUnread/locked/lockedByMe/lockedByName/lockedAt/createdAt`。
- 消息包含 `id/conversationId/senderRole/senderName/messageType/content/imageUrl/context/createdAt`；`imageUrl` 为图片消息地址，`context` 仅商品/订单咨询消息返回。
- 用户读取会话会把 `customerUnread` 清零；店员回复会增加 `customerUnread`，客户发送消息会增加 `staffUnread`。

### 8.7 我的优惠券与领取

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/coupons/my` | 消费者/店员/管理员 | 无 | `ApiResponse<CustomerCouponVO[]>` |
| GET | `/api/coupons/my/all` | 消费者/店员/管理员 | 无 | `ApiResponse<CustomerCouponVO[]>`（含待领取） |
| GET | `/api/coupons/claimable` | 消费者/店员/管理员 | 无 | `ApiResponse<CustomerCouponVO[]>` |
| POST | `/api/coupons/{id}/claim` | 消费者/店员/管理员 | 无 | `ApiResponse<CustomerCouponVO>` |
| POST | `/api/coupons/claim-all` | 消费者/店员/管理员 | 无 | `ApiResponse<CustomerCouponVO[]>` |

说明：

- 领取接口的 `{id}` 是 `user_coupon` 的 ID，不是券模板 ID。
- `my` 只返回已领取的 `UNUSED`/`USED`/`EXPIRED`；`my/all` 额外包含 `UNCLAIMED`，前端“我的优惠券”页需过滤掉待领取状态。
- 待领取券的 `claimExpireAt` 由发放记录决定；过期后领取返回 `409/9409`。
- 重复领取返回 `409/9410`；券模板停用或发放记录失效返回 `409/9412`；发放库存已领完返回 `409/9413`。
- 领取成功后券状态变为 `UNUSED`，并写入 `claimedAt`、`sourceType`、`distributionId`。
- `CustomerCouponVO` 含 `totalQuantity`（发放总库存）与 `remainingQuantity`（剩余可领数量）；`my`/`my/all` 中已领取的发放券显示领取后的剩余库存。
- `claimable` 只返回领取截止时间和用户券有效期（`validTo`）均未过期的待领取券，并排除已使用/已过期记录；对同一券模板只返回一张待领取券（优先最早到期/最早生成），同一券的多个发放批次不会在领取中心重复展示；当前展示的券领取、过期或批次失效后，其他批次才可能重新出现。
- 用户券的 `validTo` 已过期时领取返回 `409/9409`，并将该用户券标记为 `EXPIRED`。
- `claim-all` 返回本次领取成功的券列表；没有可领取券时返回空数组。
- 这些接口允许 `CUSTOMER`、`STAFF` 和 `ADMIN` 角色；三种角色的优惠券数据均按当前登录用户隔离。

## 9. 支付（模拟支付）

### 9.1 接口清单

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| POST | `/api/payments/orders/{orderId}` | 登录 | 无 | `ApiResponse<PaymentVO>` |
| POST | `/api/payments/{paymentNo}/mock-callback` | 登录 | 无 | `ApiResponse<PaymentVO>` |
| GET | `/api/payments/orders/{orderId}` | 登录 | 无 | `ApiResponse<PaymentVO>` |

### 9.2 支付流程

1. 订单状态必须为 `PENDING_PAYMENT`。
2. 调用 `POST /api/payments/orders/{orderId}` 创建或复用待支付记录，得到 `paymentNo`。
3. 调用 `POST /api/payments/{paymentNo}/mock-callback` 模拟支付成功。
4. 回调成功后订单变为 `PAID`，支付记录变为 `SUCCESS`，商品销量增加。

说明：

- 同一订单存在 `PENDING` 支付记录时，发起支付会直接返回已有记录，不会重复创建。
- 已支付订单再次发起支付返回 `409/5003`。
- 其他订单状态发起支付返回 `409/4002`。
- 超过 `OrderVO.paymentExpireAt` 后发起支付或回调返回 `409/4005`，订单自动取消。
- 回调是幂等的：支付记录已经是 `SUCCESS` 时直接返回该记录。
- 支付记录必须属于当前用户，否则返回 `404/5001`。
- `GET /api/payments/orders/{orderId}` 返回最近一条支付记录；如果从未发起支付，接口返回 200 且不返回 `data`。
- `channel` 当前固定为 `MOCK`，没有真实支付渠道。

支付记录示例：

```json
{
  "id": 3,
  "paymentNo": "PAY202605030003",
  "orderId": 3,
  "orderNo": "FL202605030003",
  "amount": 238.00,
  "channel": "MOCK",
  "status": "PENDING",
  "statusLabel": "待支付",
  "createdAt": "2026-10-27T10:00:00"
}
```

## 10. 评价（用户端与公开）

### 10.1 接口清单

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| POST | `/api/reviews` | 登录 | `ReviewCreateRequest` | `ApiResponse<ReviewVO>` |
| GET | `/api/reviews/products/{productId}` | 公开 | `page`、`size` | `ApiResponse<PageResult<ReviewVO>>` |
| GET | `/api/reviews/my` | 登录 | `page`、`size`、`keyword` | `ApiResponse<PageResult<ReviewVO>>` |
| GET | `/api/reviews/my/unread` | 登录 | 无 | `ApiResponse<Long>`（未读商家回复数） |
| PUT | `/api/reviews/my/read` | 登录 | 无 | `ApiResponse<Void>`（将当前用户的商家回复全部标记为已读） |

### 10.2 请求体

`ReviewCreateRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `orderItemId` | number | 是 | 已完成订单的订单明细 ID |
| `rating` | number | 是 | 1-5 的整数 |
| `content` | string | 否 | 最长 500 |

### 10.3 关键行为

- 只有当前用户自己的、状态为 `COMPLETED` 的订单可以评价。
- 同一订单明细只能评价一次，重复返回 `409/6001`。
- 评价创建后订单明细 `reviewed` 变为 `true`，商品评分会按可见评价重新计算。
- 商品评价列表只返回 `VISIBLE` 评价，按评价 ID 降序；该接口不返回 `productName`。
- “我的评价”和管理员评价列表会返回 `productName`。
- “我的评价”支持 `keyword` 模糊搜索商品名称/花语、评价内容或门店回复，范围仅限当前用户自己的评价。
- 隐藏评价不会出现在商品评价列表，也不会进入商品评分统计。
- `ReviewVO` 中 `content`、`reply`、`productName` 可能因为空值被省略。
- 管理员回复或修改回复会重置该评价的 `reply_read_at`，使商家回复重新计入当前用户的未读数；用户进入“我的评价”时调用 `PUT /api/reviews/my/read` 清零。

评价提交示例：

```json
{
  "orderItemId": 2,
  "rating": 5,
  "content": "包装很用心，送达准时。"
}
```

## 11. 智能推荐

### 11.1 接口

`GET /api/recommendations` · 公开（可选登录） · `ApiResponse<RecommendationResponse>`

示例请求：`GET /api/recommendations?season=AUTUMN&festival=教师节&scene=home&limit=10`

查询参数：

| 参数 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `limit` | number | `10` | 推荐数量，1-50 |
| `festival` | string | 自动识别 | 节日名称，最长 20；不传时按当前日期识别 |
| `season` | string | 当前月份季节 | `SPRING/SUMMER/AUTUMN/WINTER/ALL`；非法值会回退到当前月份季节，不报错 |
| `scene` | string | `home` | 推荐场景：`home`、`catalog`、`recommendations`、`product`；非法值返回 `400` |
| `productId` | number |  | 种子商品 ID；`scene=product` 时必填 |

说明：

- 场景会影响权重、冷启动置信度、品类多样性和推荐理由：`home`/`recommendations` 每个品类最多 2 个，`product` 最多 3 个，`catalog` 不限制。
- `scene=product` 且未传 `productId` 返回 `400/7003`；种子商品不存在或已下架分别返回 `404/2001`、`409/2003`，推荐结果不会包含种子商品本身。
- `weights` 返回当前场景实际生效的四维权重。场景权重由管理员在 `/api/admin/recommendations/scene-weights` 配置；场景行缺失或停用时回退到全局权重 `/api/admin/recommendations/weights`。
- `mode` 可能为 `PERSONALIZED`、`CONTEXT_COLD_START`、`SEED_SIMILAR`、`CATALOG_POPULAR`；商品详情场景命中种子相似时优先返回 `SEED_SIMILAR`。
- `GET /api/products?sort=recommend` 复用 `catalog` 场景的权重与上下文排序，并按当前页把实际展示的商品写入 `catalog` 推荐日志；匿名请求的 `userId` 为空。带 `keyword` 或显式排序时不会写日志。
- 未登录或无历史行为时 `coldStart=true`，按当前节日/季节和热度降级推荐。
- 已登录时使用近 30 天已支付/履约中/已完成/售后中订单，以及当前用户的全部收藏和可见评价生成个性化画像。
- 只推荐 `ON_SALE` 商品。
- 推荐结果会写入推荐日志；匿名请求也会记录，但 `userId` 为空。
- 当前没有单独的“推荐结果为空”错误，商品为空时仍返回 200，`items` 为 `[]`。
- `strategy` 固定为 `CONTENT_TFIDF_MULTI_FACTOR`，表示基于内容 TF-IDF 与多因子融合的推荐策略。

响应示例：

```json
{
  "strategy": "CONTENT_TFIDF_MULTI_FACTOR",
  "coldStart": true,
  "season": "AUTUMN",
  "seasonLabel": "秋季",
  "festival": "教师节",
  "scene": "home",
  "sceneLabel": "首页推荐",
  "mode": "CONTEXT_COLD_START",
  "generatedAt": "2026-10-28T10:00:00",
  "weights": {
    "contentWeight": 0.300,
    "popularityWeight": 0.230,
    "festivalWeight": 0.330,
    "ratingWeight": 0.140
  },
  "items": [
    {
      "productId": 1,
      "name": "红玫瑰花束·11枝",
      "imageUrl": "/images/products/rose-11.svg",
      "category": "玫瑰",
      "price": 199.00,
      "originalPrice": 239.00,
      "priceBand": "中端",
      "occasionTags": ["表白", "纪念日", "求婚"],
      "festivalTags": ["情人节", "七夕"],
      "seasonLabel": "四季",
      "salesCount": 320,
      "ratingAvg": 4.80,
      "ratingCount": 86,
      "score": 0.9123,
      "contentSimilarity": 0.8211,
      "popularityScore": 0.7300,
      "festivalSeasonScore": 0.9500,
      "ratingScore": 0.9600,
      "reason": "匹配当前节日与季节，且销量和评分表现较好",
      "matchedTags": ["情人节", "四季"]
    }
  ]
}
```

`items` 字段：

- `score`：综合得分。
- `contentSimilarity`：内容相似度。
- `popularityScore`：销量热度。
- `festivalSeasonScore`：节日/季节匹配分。
- `ratingScore`：评分分。
- `reason`：面向用户展示的推荐理由。
- `matchedTags`：命中的标签。

### 11.2 匿名会话与 AI 挑花顾问

#### 获取匿名 AI 会话

`POST /api/ai/session` · 公开 · `ApiResponse<AiSessionVO>`

请求体为空，成功响应示例：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "sessionId": "as1.m9x2k...",
    "expiresAt": "2026-12-25T10:00:00"
  },
  "timestamp": 1760000000000
}
```

- `AiSessionVO` 为 `{ sessionId, expiresAt }`。`sessionId` 是服务端签发的匿名会话令牌，`ai_chat_conversation.session_key` 保存该值；`expiresAt` 为服务端本地时间。
- 会话有效期由 `app.ai.anonymous-session-ttl-seconds`（环境变量 `APP_AI_ANONYMOUS_SESSION_TTL_SECONDS`）控制，默认 `604800` 秒（7 天），低于 60 秒时按 60 秒签发。
- 该接口不需要登录。访客在调用 `POST /api/ai/chat` 或 `/api/ai/conversations/**` 前应先获取会话并缓存 `sessionId`，在后续请求中通过 `X-Session-Id` 请求头携带；令牌过期或无效时重新调用本接口获取新会话。

#### 流式问答

`POST /api/ai/chat` · 公开（匿名需匿名会话） · `text/event-stream`

请求头（匿名用户必填）：

```http
X-Session-Id: as1.m9x2k...
```

请求体：

```json
{
  "message": "送女朋友生日，预算 200 左右",
  "scene": "chat",
  "conversationId": 12
}
```

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `message` | string | 是 | 最多 500 字 |
| `scene` | string | 否 | 默认 `chat` |
| `conversationId` | number | 否 | 已有对话 ID；省略时自动创建新对话 |

- 匿名会话统一通过 `X-Session-Id` 请求头传递；请求体中的 `sessionId` 字段已废弃且会被忽略。`X-Session-Id` 缺失、格式错误、签名无效或已过期返回 `401/10006`（`AI_SESSION_INVALID`）。
- 携带有效 JWT 时按 `user_id` 识别用户并忽略 `X-Session-Id`；匿名用户按 `session_key`（即已验证的 `X-Session-Id`）隔离。越权访问他人对话返回 `403`。
- 对话历史只从服务端数据库加载，不接受客户端传入的历史；客户端只需传当前问题和 `conversationId`。
- 服务端在调用 AI 前保存用户消息；流结束后保存助手消息，状态记录为 `COMPLETE`、`ABORTED` 或 `FAILED`，空回复不落库。
- 新对话标题默认为「新的对话」，首轮成功回复后异步生成标题；AI 标题不超过 16 字，与对话无关时回退为首条问题前 16 字。
- AI 会先做问题准入：花店相关正常回答；无关但一两句话能回答的简短回答；无关且工作量大时只生成一句礼貌拒答并引导回花店话题。模型会在回答开头输出 `[[FLOWER]]`、`[[OFF_TOPIC_SMALL]]` 或 `[[OFF_TOPIC_LARGE]]` 内部标记；服务端会跨分片缓冲并解析该标记，标记不会出现在 `delta` 或持久化的消息正文中。缺少标记时回退到确定性分类；非花店相关回答不返回商品卡片、引用卡片和追问。
- AI 总开关或聊天开关关闭时，聊天请求返回 `503/10005`（`AI_DISABLED`）。

SSE 事件：

| 事件 | 数据 | 说明 |
| --- | --- | --- |
| `meta` | `{ requestId, model, degraded }` | 开始事件；`degraded=true` 表示降级为本地模板，`model` 仅管理员可见 |
| `products` | `{ items: [{ productId, name, category, price, ratingAvg, salesCount, reason }] }` | 花店相关问题时检索到的在售商品 |
| `citations` | `{ items: [{ documentId, title, category, source, snippet }] }` | 花店相关问题的知识库引用；管理员和店员可见 |
| `delta` | `{ content }` | 增量文本（已去除内部问题准入标记） |
| `suggestions` | `{ items: string[] }` | 3–4 条上下文追问；仅花店相关回答返回，随助手消息持久化 |
| `usage` | `{ promptTokens, completionTokens, totalTokens, estimatedCost, model }` | 用量与估算成本；仅管理员可见 |
| `done` | `{ requestId, degraded? }` | 流结束 |
| `error` | `{ message }` | 错误提示，前端应展示可重试状态 |

- `meta`、`products`、`delta`、`suggestions`、`done` 对所有用户返回；非管理员的 `meta` 会移除 `model`。`citations` 对管理员和店员返回，`usage` 仅管理员返回；普通用户两者都不接收。店员履约助手使用独立接口，见「12.3 AI 履约助手接口」。
- 追问在主回答结束后生成，最多等待 4 秒；超时、AI 不可用或问题被判定为无关时使用本地兜底或直接省略。追问 token 会计入同一条 `usage`。
- 匿名访问必须先取得有效匿名会话，并按已签发会话与 IP 限流，同时受每日次数和全局预算限制；超限返回 `429` 或 `10002`/`10003`。
- `GET /api/ai/status` 返回 `{ enabled, available, chatEnabled, merchantEnabled, anonymousAllowed, message }`：`enabled` 为后端 AI 总开关；`available` 表示 AI 服务健康；`chatEnabled` 为 `enabled && app.ai.chat-enabled`；`merchantEnabled` 为 `enabled && app.ai.merchant-enabled`；`anonymousAllowed` 仅反映 `app.ai.chat-allow-anonymous` 配置。`anonymousAllowed=true` 时匿名请求仍必须携带有效匿名会话。

### 11.3 AI 快捷提问标签

`GET /api/ai/prompt-tags` · 公开 · `ApiResponse<AiPromptTagBundleVO>`

返回 `{ scenes, audiences, needs, prompts }` 四个字符串数组，按 `sortOrder` 升序。商城花艺师使用 `scenes`/`audiences`/`needs` 随机组合快捷提问，履约与商家助手使用 `prompts`；公开接口只返回 `MALL` 范围，`prompts` 为空数组。

- 词库由管理员维护；新增、更新、删除或批量保存后，公开接口立即返回最新词库。
- `MALL` 范围的 `category` 支持 `SCENE`/`AUDIENCE`/`NEED`，也兼容中文 `场景/节日`/`关系/人群`/`诉求/痛点`；`FULFILLMENT`/`MERCHANT` 范围仅支持 `PROMPT`。
- 同一 `assistantScope` + 分类下标签词按不区分大小写去重，重复创建返回 `409`；手工单词最长 40 字符，AI 生成的快捷词为 2–10 字。
- 该接口不需要登录，不返回管理字段；店员快捷提问见 `GET /api/staff/ai/prompt-tags`，商家助手由管理端按 `assistantScope=MERCHANT` 读取。

### 11.4 AI 对话会话

所有会话接口均为公开（可选登录；匿名必须携带由 `POST /api/ai/session` 签发的有效 `X-Session-Id`），归属校验与聊天一致：登录用户按 JWT 用户 ID，匿名用户按已验证的 `X-Session-Id`（即 `session_key`）。匿名请求缺少或携带无效/过期的 `X-Session-Id` 返回 `401/10006`。

| 方法 | 路径 | 请求 | 响应 |
| --- | --- | --- | --- |
| GET | `/api/ai/conversations` | 无 | `ApiResponse<AiConversationVO[]>` |
| POST | `/api/ai/conversations` | 无 | `ApiResponse<AiConversationVO>` |
| GET | `/api/ai/conversations/{id}` | 无 | `ApiResponse<AiConversationDetailVO>` |
| PUT | `/api/ai/conversations/{id}` | `{ "title": "..." }` | `ApiResponse<AiConversationVO>` |
| DELETE | `/api/ai/conversations/{id}` | 无 | `ApiResponse<Void>` |
| POST | `/api/ai/conversations/batch-delete` | `{ "ids": [1, 2] }` | `ApiResponse<{ "count": 2 }>` |
| POST | `/api/ai/conversations/batch-pin` | `{ "ids": [1, 2], "pinned": true }` | `ApiResponse<{ "count": 2 }>` |

`AiConversationVO`：`{ id, title, pinned, createdAt, updatedAt, lastMessageAt }`。

`AiConversationDetailVO`：`{ conversation, messages }`，`messages` 按时间升序，元素字段为 `{ id, role, content, products, citations, suggestedQuestions, usage, model, degraded, status, createdAt, productDraft }`。`suggestedQuestions` 为助手消息的追问数组，对所有用户返回；`productDraft` 仅商家助手消息返回；普通用户读取详情时 `citations`、`usage`、`model` 返回 `null`；店员读取自己的履约会话时保留 `citations`，但 `usage`、`model` 仍为 `null`；管理员读取自己的履约会话时 `citations`、`usage`、`model` 均正常返回。

说明：

- 列表仅返回 `ACTIVE` 会话，按置顶优先、最近更新倒序排列；删除为软删除（`DELETED`），不再出现在列表。
- 标题最长 120 字；`batch-pin` 的 `ids` 不能为空，`pinned` 省略时按 `true` 处理。
- 会话不存在返回 `404`，访问他人或其他匿名会话的对话返回 `403`。
- `POST /api/ai/conversations` 等请求也需遵守匿名会话规则：先获取匿名会话并在请求头携带 `X-Session-Id`。

## 12. 店员端

### 12.1 库存接口

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/staff/products` | 店员 | `ProductQuery` | `ApiResponse<PageResult<ProductVO>>` |
| GET | `/api/staff/products/{id}` | 店员 | 无 | `ApiResponse<ProductVO>` |
| POST | `/api/staff/products/{id}/stock` | 店员 | `StockAdjustRequest` | `ApiResponse<InventoryRecord>` |
| GET | `/api/staff/inventory` | 店员 | 分页/筛选参数 | `ApiResponse<PageResult<InventoryRecord>>` |

店员商品查询复用 `ProductQuery`，与公开商品列表参数一致，但会同时返回已上架和下架商品；`status` 可用于精确筛选商品状态，`stockLevel` 可按过量/充足/低库存筛选，`sort=stock_asc/stock_desc` 可按库存升序或降序排列。商品详情同样不受上下架状态限制。

`StockAdjustRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `delta` | number | 是 | 有符号调整量；正数入库，负数出库，不能为 0 |
| `remark` | string | 否 | 最长 200 |

库存记录查询参数：

| 参数 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `page` | long | `1` | 页码 |
| `size` | long | `10` | 每页数量 |
| `productId` | number |  | 商品 ID |
| `keyword` | string |  | 模糊匹配商品名、花语、场景标签、节日标签 |
| `changeType` | string |  | `STOCK_IN/ORDER_DEDUCT/ORDER_CANCEL/MANUAL_ADJUST/AFTER_SALE_RESTORE` |
| `orderNo` | string |  | 关联订单号精确匹配 |
| `start` | datetime |  | 创建时间起 |
| `end` | datetime |  | 创建时间止 |

说明：

- 调整后库存不能小于 0，否则返回 `409/2003`。
- `delta=0` 返回 `400`。
- 商品不存在返回 `404/2001`。
- 每次调整都会生成 `MANUAL_ADJUST` 库存记录。
- 商品建档初始库存会生成 `STOCK_IN` 记录；下单、取消、售后退款也会生成对应记录。
- 调整后库存为 0 时商品自动下架；补货后不会自动上架，需要管理员手动上架。

### 12.2 订单履约接口

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/staff/orders` | 店员 | 分页/筛选参数 | `ApiResponse<PageResult<OrderVO>>` |
| GET | `/api/staff/orders/{id}` | 店员 | 无 | `ApiResponse<OrderVO>` |
| POST | `/api/staff/orders/{id}/accept` | 店员 | 无 | `ApiResponse<FulfillmentVO[]>` |
| POST | `/api/staff/orders/{id}/fulfillment` | 店员 | `FulfillmentRequest` | `ApiResponse<FulfillmentVO[]>` |
| POST | `/api/staff/orders/{id}/cancel` | 店员 | `CancelOrderRequest` 可选 | `ApiResponse<OrderVO>` |
| POST | `/api/staff/orders/{id}/quick-refund` | 店员 | `QuickRefundRequest` 可选 | `ApiResponse<OrderVO>` |
| POST | `/api/staff/orders/{id}/after-sale` | 店员 | `AfterSaleHandleRequest` | `ApiResponse<OrderVO>` |
| GET | `/api/staff/orders/{id}/fulfillments` | 店员 | 无 | `ApiResponse<FulfillmentVO[]>` |

店员订单查询参数：

| 参数 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `page` | long | `1` | 页码 |
| `size` | long | `10` | 每页数量，最大 100 |
| `status` | string |  | 订单状态精确匹配 |
| `keyword` | string |  | 模糊匹配订单号、收货人、联系电话、买家昵称/用户名、订单商品名 |
| `start` | datetime |  | 下单时间起 |
| `end` | datetime |  | 下单时间止 |

`FulfillmentRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `node` | string | 是 | `ACCEPTED/PREPARING/DELIVERING/SIGNED`；实际推进时只能传下一节点 |
| `remark` | string | 否 | 最长 200 |
| `trackingNo` | string | 否 | 快递单号，最长 50；快递订单推进到 `DELIVERING` 时必填，否则返回 `400/5503` |

`AfterSaleHandleRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `approved` | boolean | 是 | `true` 同意退款，`false` 拒绝 |
| `remark` | string | 否 | 最长 200，处理备注 |

`QuickRefundRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `reason` | string | 否 | 最长 200，退款原因 |

履约规则：

- 店员只能查看、接单、推进、取消或处理自己绑定店铺的订单；未绑定店铺的店员不做店铺过滤。跨店操作返回 `403/4003`，订单列表也只返回本店订单。
- 只有 `PAID` 订单可以接单，接单后状态变为 `FULFILLING`，并生成 `ACCEPTED` 记录。
- 接单后，后续履约节点仅接单店员可推进；管理员可代其他店员推进。其他店员尝试推进返回 `403/4003`。
- 推进顺序必须严格为 `PREPARING -> DELIVERING -> SIGNED`。
- `deliveryType=EXPRESS` 的订单推进到 `DELIVERING` 时必须传 `trackingNo`，保存后通过 `OrderVO.trackingNo` 返回给用户。
- `SIGNED` 是最后一个节点，推进后订单状态变为 `COMPLETED`。
- 不能跳过节点，也不能重复推进已完成节点；推进顺序错误返回 `409/5502`，订单状态不匹配或已签收后继续推进返回 `409/5501`。
- 店员取消仅支持 `PENDING_PAYMENT` 或 `PAID`：
  - 待支付：关闭待支付记录、回补库存；
  - 已支付：退款、回补库存、减少销量。
- 快速退款（店员 `POST /api/staff/orders/{id}/quick-refund`、用户 `POST /api/orders/{id}/quick-refund`）仅支持 `PAID`（已支付且未接单）：
  - 订单变为 `REFUNDED`，`afterSaleReason` 记录为 `快速退款`，传入原因时追加 `：原因`；
  - 支付记录变为 `REFUNDED`，回补库存、减少销量，并退回该订单使用的优惠券（`user_coupon` 恢复为 `UNUSED` 且清空 `usedOrderId`）；
  - 已接单（`FULFILLING`）及其他状态返回 `409/4002`；店员与管理员均受未接单条件限制，店员端还受绑定店铺隔离约束；用户端仅允许操作本人订单（他人订单返回 `404/4001`）。店员端详情页对待支付订单显示“取消订单”，对已支付未接单订单显示“快速退款”；用户端「我的订单」与订单详情仅对 `PAID` 订单显示“快速退款”，无需审核。
- 售后处理仅支持 `AFTER_SALE`：
  - 同意：订单变为 `REFUNDED`，支付记录变为 `REFUNDED`，回补库存并减少销量；
  - 拒绝：订单回到 `COMPLETED`。
- 售后处理备注会追加到订单的 `afterSaleReason` 中。

履约记录示例：

```json
{
  "id": 4,
  "orderId": 1,
  "orderNo": "FL202605010001",
  "node": "SIGNED",
  "nodeLabel": "签收",
  "operatorName": "staff",
  "remark": "客户已签收",
  "createdAt": "2026-10-25T16:00:00"
}
```

### 12.3 AI 履约助手接口

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| POST | `/api/staff/ai/chat` | 店员/管理员 | `AiChatRequest` | `text/event-stream` |
| GET | `/api/staff/ai/conversations` | 店员/管理员 | 无 | `ApiResponse<AiConversationVO[]>` |
| POST | `/api/staff/ai/conversations` | 店员/管理员 | 无 | `ApiResponse<AiConversationVO>` |
| GET | `/api/staff/ai/conversations/{id}` | 店员/管理员 | 无 | `ApiResponse<AiConversationDetailVO>` |
| PUT | `/api/staff/ai/conversations/{id}` | 店员/管理员 | `{ "title": "..." }` | `ApiResponse<AiConversationVO>` |
| DELETE | `/api/staff/ai/conversations/{id}` | 店员/管理员 | 无 | `ApiResponse<Void>` |
| POST | `/api/staff/ai/conversations/batch-delete` | 店员/管理员 | `{ "ids": [1, 2] }` | `ApiResponse<{ "count": 2 }>` |
| POST | `/api/staff/ai/conversations/batch-pin` | 店员/管理员 | `{ "ids": [1, 2], "pinned": true }` | `ApiResponse<{ "count": 2 }>` |
| GET | `/api/staff/ai/prompt-tags` | 店员/管理员 | 无 | `ApiResponse<AiPromptTagBundleVO>` |

- 权限：全部接口受 `staff.ai` 菜单保护，该菜单为必选、始终启用且固定为 `FULL` 范围；`ADMIN` 不受菜单限制。动作映射为：`POST .../chat` 需要 `EXECUTE`；`GET .../prompt-tags`、`GET .../conversations`、`GET .../conversations/{id}` 需要 `VIEW`；`POST .../conversations` 需要 `CREATE`；`PUT .../conversations/{id}`、`POST .../conversations/batch-pin` 需要 `UPDATE`；`DELETE .../conversations/{id}`、`POST .../conversations/batch-delete` 需要 `DELETE`。菜单关闭返回 `403/9601`，动作范围不足返回 `403/9602`。
- `POST /api/staff/ai/chat` 还要求 `app.ai.enabled=true` 且 `app.ai.chat-enabled=true`，否则返回 `503/10005`。
- `GET /api/staff/ai/prompt-tags` 返回 `FULFILLMENT` 范围的快捷提问词，`prompts` 即店员工作台展示的可配置问句；`scenes`/`audiences`/`needs` 为空数组。
- 聊天请求体与 `POST /api/ai/chat` 相同，但服务端强制 `scene=fulfillment`，会话按 `FULFILLMENT` 场景隔离；商城会话、商家会话和履约会话互不可见，跨场景读取返回 `404`。该接口面向已登录店员，不需要 `X-Session-Id`。
- 履约助手只检索 `assistant_scopes` 包含 `FULFILLMENT` 的知识库文档，不检索或返回商品卡片；SSE 事件为 `meta`、`citations`、`delta`、`suggestions`、`usage`、`done`、`error`。
- 店员可看到知识库引用 `citations`；`usage` 和 `model` 仅管理员可见，管理员读取自己的履约会话时正常返回。对话按登录用户 ID 隔离，访问他人会话返回 `403`。
- 会话列表、重命名、删除、批量置顶语义与「11.4 AI 对话会话」一致。

### 12.4 客服接待接口

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/staff/service/conversations` | 店员/管理员 | `keyword` 可选 | `ApiResponse<ServiceConversationVO[]>` |
| POST | `/api/staff/service/conversations/{id}/lock` | 店员/管理员 | 无 | `ApiResponse<ServiceConversationDetailVO>` |
| POST | `/api/staff/service/conversations/{id}/heartbeat` | 店员/管理员 | 无 | `ApiResponse<ServiceConversationDetailVO>` |
| DELETE | `/api/staff/service/conversations/{id}/lock` | 店员/管理员 | 无 | `ApiResponse<Void>` |
| GET | `/api/staff/service/conversations/{id}` | 店员/管理员 | 无，需持有锁 | `ApiResponse<ServiceConversationDetailVO>` |
| GET | `/api/staff/service/conversations/{id}/view` | 店员/管理员 | 无，无需持有锁 | `ApiResponse<ServiceConversationDetailVO>` |
| POST | `/api/staff/service/conversations/{id}/takeover` | 管理员 | 无 | `ApiResponse<ServiceConversationDetailVO>` |
| POST | `/api/staff/service/conversations/{id}/messages` | 店员/管理员 | `ServiceMessageRequest` | `ApiResponse<ServiceConversationDetailVO>` |

说明：

- 会话列表按最后消息时间倒序，最多返回 200 条；`keyword` 模糊匹配客户昵称、用户名、手机号、最后消息预览和接待人。客户新消息会增加 `staffUnread`，店员进入会话（`lock`/`detail`/`view`）后清零；前端侧边栏汇总 `staffUnread`，列表按日期分组显示组内未读数。
- 同一客户同一时间只允许一名店员回复。进入会话调用 `lock` 抢占，锁有效期 300 秒；页面打开期间每 60 秒调用 `heartbeat` 续期，离开页面调用 `DELETE .../lock` 释放。
- 已被其他店员锁定时 `lock` 返回 `409/9202`；其他店员或管理员仍可调用 `view` 只读查看会话和消息，但不能回复。管理员可调用 `takeover` 强制接管锁。
- 锁过期或已被释放后继续读取/回复返回 `409/9203`。锁过期后其他店员可重新抢占。
- 店员读取会话或只读查看都会把 `staffUnread` 清零；客户新消息会增加 `staffUnread`，店员回复会增加 `customerUnread`。
- 店员回复会同时刷新最后消息和锁续期时间；消息内容规则与用户端一致（1–1000 字或图片）。
- 店员端使用与用户端相同的 `ServiceConversationDetailVO` 和 `ServiceMessageVO`，因此商品/订单上下文卡片可直接复用。

### 12.5 优惠券发放中心

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/staff/coupons/options` | 店员/管理员 | 无 | `ApiResponse<CouponVO[]>` |
| GET | `/api/staff/coupons/quantity-limit` | 店员/管理员 | 无 | `ApiResponse<CouponQuantityLimitVO>` |
| GET | `/api/staff/coupons/customers` | 店员/管理员 | `keyword` 可选 | `ApiResponse<UserVO[]>` |
| GET | `/api/staff/coupon-distributions` | 店员/管理员 | 无 | `ApiResponse<CouponDistributionVO[]>` |
| GET | `/api/staff/coupon-distributions/export` | 店员/管理员 | 无 | `text/csv` 文件流 |
| POST | `/api/staff/coupon-distributions` | 店员/管理员 | `CouponDistributionSaveRequest` | `ApiResponse<CouponDistributionVO>` |
| DELETE | `/api/staff/coupon-distributions/{id}` | 店员/管理员 | 无 | `ApiResponse<Void>` |

`CouponDistributionSaveRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `couponId` | number | 是 | 券模板 ID |
| `title` | string | 否 | 发放标题，最长 100 |
| `audienceType` | string | 是 | `ALL` 全部用户、`NEW` 新注册用户、`SPECIFIED` 指定用户 |
| `claimExpireMinutes` | number | 是 | 领取截止时间，1–43200 分钟 |
| `quantity` | number | 否 | 发放总数量（所有目标用户共享库存），1 到 1 亿，默认 1 |
| `userIds` | number[] | 条件 | `SPECIFIED` 时不能为空 |
| `remark` | string | 否 | 备注，最长 200 |

说明：

- `CouponQuantityLimitVO` 返回 `{ "maxQuantity": 100000000, "maxOrderIssueQuantity": 100000000 }`：`maxQuantity` 为发放中心的批次总数量上限（1 亿张），`maxOrderIssueQuantity` 为订单履约发券的单次数量上限（1 亿张）。
- `quantity` 是该批次所有用户共享的总库存，不是每人数量；每位目标用户只生成 1 张待领取券，每人限领 1 次，领取后剩余库存按 `quantity - 已领数量` 计算，已领数量达到 `quantity` 后其他用户无法领取。
- 发放中心的 `quantity` 和订单履约发券的 `quantity` 都不能超过 1 亿；超出返回 `400`。
- 领取截止时间为发放时间 + `claimExpireMinutes`；超过库存的领取返回 `409/9413`。
- 领取截止时间不能晚于券的实际有效期；固定时间券和节日券会按实际 `effectiveValidTo` 校验，超出返回 `400`。
- `ALL` 覆盖当前全部已启用的消费者、店员与管理员；`NEW` 在顾客注册成功后自动生成 1 张待领取券；`SPECIFIED` 只发给 `userIds`（消费者、店员或管理员）。
- `GET /api/staff/coupons/customers` 返回启用状态的消费者、店员和管理员，`UserVO` 含 `role` 与 `roleLabel`（`CUSTOMER`/消费者、`STAFF`/店员、`ADMIN`/运营管理员）；发放页按「用户」「店员」「管理员」显示分类标签。
- `CouponDistributionVO` 返回券快照、领取窗口、总库存 `quantity`、覆盖人数 `recipientCount`、发放总量 `issuedCount`（等于批次 `quantity`）、已领 `claimedCount`、已用 `usedCount`；券面字段 `couponName/thresholdAmount/discountAmount/couponScopeType/validFrom/validTo` 取该发放记录最早一张 `user_coupon` 的发放时快照，没有用户券时回退当前模板，再回退发放标题/`ALL`/`null`，因此编辑券模板不会改变已发放记录的展示。
- `specifiedUsers` 仅在 `audienceType=SPECIFIED` 时返回，元素为 `{id, username, nickname, phone}`，用于在发放记录中展示具体指定用户；`ALL`/`NEW` 返回空数组。
- 删除发放记录只移除尚未领取的券；已领取的券不受影响，并保留历史来源快照。
- 发放与删除都会写入操作日志。
- `GET /api/staff/coupon-distributions/export` 导出全部发放记录（不跟随页面关键字筛选），列为发放 ID、券 ID、券名称、券类型、门槛金额、优惠金额、有效期开始/结束、发放标题、发放对象、领取期限、发放数量、覆盖人数、已领取、已使用、备注、创建人、创建时间；超过 50000 行返回 `400/9701`。

### 12.6 指标配置与分布

受 `staff.metrics` 菜单控制：`GET` 需要 `VIEW`，`PUT` 需要 `UPDATE`（`READ_ONLY` 保存返回 `403/9602`）。

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/staff/metrics` | 店员/管理员 | 无 | `ApiResponse<MetricConfigVO>` |
| PUT | `/api/staff/metrics` | 店员/管理员 | `MetricConfigRequest` | `ApiResponse<MetricConfigVO>` |
| GET | `/api/staff/metrics/distribution` | 店员/管理员 | 无 | `ApiResponse<MetricDistributionVO>` |

`MetricConfigRequest`：`{ priceMidThreshold, priceHighThreshold, stockLowThreshold, stockHighThreshold }`，四项必填。`priceMidThreshold >= 0.01`、`priceHighThreshold >= 0.02` 且必须大于 `priceMidThreshold`；`stockLowThreshold` 为 `1..10000`，`stockHighThreshold` 为 `2..100000` 且必须大于 `stockLowThreshold`，否则返回 `400`。默认阈值 `100/300/10/50`。`MetricConfigVO` 返回四项阈值与 `updatedAt`；`MetricDistributionVO` 返回 `totalProducts`、`priceLow/priceMid/priceHigh`、`stockLow/stockSufficient/stockOverstock`。

## 13. 管理员端

### 13.1 用户管理

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/users` | 管理员 | 分页/筛选参数 | `ApiResponse<PageResult<UserVO>>` |
| GET | `/api/admin/users/{id}` | 管理员 | 无 | `ApiResponse<UserVO>` |
| POST | `/api/admin/users` | 管理员 | `AdminUserCreateRequest` | `ApiResponse<UserVO>` |
| PUT | `/api/admin/users/{id}` | 管理员 | `AdminUserUpdateRequest` | `ApiResponse<UserVO>` |
| PUT | `/api/admin/users/{id}/password` | 管理员 | `ResetPasswordRequest` | `ApiResponse<Void>` |

查询参数：

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `page` | long | 默认 1 |
| `size` | long | 默认 10 |
| `keyword` | string | 模糊匹配用户名、昵称、手机号 |
| `role` | string | `CUSTOMER/STAFF/ADMIN` |
| `status` | string | `ENABLED/DISABLED` |

`AdminUserCreateRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `username` | string | 是 | 3-30 位，字母/数字/下划线，唯一 |
| `password` | string | 是 | 6-32 位 |
| `nickname` | string | 否 | 最长 30 |
| `phone` | string | 否 | 空字符串或手机号 |
| `email` | string | 否 | 邮箱 |
| `role` | string | 是 | `CUSTOMER/STAFF/ADMIN` |
| `storeId` | number | 否 | 店员所属店铺；仅 `STAFF` 生效，大于 0 时必须存在 |

`AdminUserUpdateRequest`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `nickname` | string | 否 | 不传则不变 |
| `phone` | string | 否 | 空字符串可清空 |
| `email` | string | 否 | 空字符串可清空 |
| `role` | string | 否 | `CUSTOMER/STAFF/ADMIN` |
| `status` | string | 否 | `ENABLED/DISABLED` |
| `storeId` | number | 否 | 大于 0 绑定店铺，`0` 解绑，不传则不变；非 `STAFF` 自动清空 |

`ResetPasswordRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `newPassword` | string | 是 | 6-32 位 |

说明：

- 管理员可以创建消费者、店员或管理员账号。
- 只有 `STAFF` 可以绑定店铺；绑定不存在的店铺返回 `404/9101`。`UserVO` 返回 `storeId` 与 `storeName`。
- 不允许把当前登录账号设置为 `DISABLED`，否则返回 `400`。
- 没有删除用户接口。
- 重置密码不会自动吊销该用户已有令牌。

### 13.2 商品管理

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/products` | 管理员 | `ProductQuery` | `ApiResponse<PageResult<ProductVO>>` |
| GET | `/api/admin/products/{id}` | 管理员 | 无 | `ApiResponse<ProductVO>` |
| POST | `/api/admin/products` | 管理员 | `ProductSaveRequest` | `ApiResponse<ProductVO>` |
| PUT | `/api/admin/products/{id}` | 管理员 | `ProductSaveRequest` | `ApiResponse<ProductVO>` |
| PUT | `/api/admin/products/{id}/status` | 管理员 | `status` 查询参数 | `ApiResponse<ProductVO>` |
| DELETE | `/api/admin/products/{id}` | 管理员 | 无 | `ApiResponse<Void>` |

`ProductQuery` 与公开商品接口相同，但管理员可以传 `status` 精确筛选；不传时包含已上架和已下架商品。`size` 最大 100。

`ProductSaveRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `name` | string | 是 | 最长 100 |
| `category` | string | 是 | 最长 30，建议使用字典中的品类 |
| `flowerMeaning` | string | 否 | 最长 200 |
| `occasionTags` | string | 否 | 最长 200，逗号分隔 |
| `festivalTags` | string | 否 | 最长 200，逗号分隔 |
| `price` | number | 是 | 大于等于 0.01 |
| `originalPrice` | number | 否 | 大于等于 0.01 |
| `stock` | number | 是 | 大于等于 0 |
| `imageUrl` | string | 否 | 最长 500 |
| `description` | string | 否 | 最长 2000 |
| `giftAccessories` | string | 否 | 最长 200；商品详情和订单快照中的随赠配件 |
| `careGuide` | string | 否 | 最长 2000；纯文本养护指南，空行分章节，每段第一行为小标题；标题为「常见小状况」的章节渲染为右侧提示卡，每行一条「问题：处理方法」；为空时使用默认指南 |
| `seasonSuitability` | string | 是 | `SPRING/SUMMER/AUTUMN/WINTER/ALL` |
| `status` | string | 否 | `ON_SALE/OFF_SHELF`；创建时默认 `ON_SALE`，编辑时不传则保持原状态；库存为 0 时强制为 `OFF_SHELF` |

说明：

- 创建商品时初始销量为 0、评分为 0；如果初始库存大于 0，会生成入库记录。
- 编辑商品时 `stock` 必填；后端按新库存与旧库存的差值自动调整，并记录库存变动。
- 商品上下架通过查询参数传入，例如：`PUT /api/admin/products/1/status?status=OFF_SHELF`。
- 库存为 0 时保存商品会自动下架；库存为 0 的商品调用上架接口返回 `400`，需先补充库存。
- 商品售空（下单扣减库存后为 0）或人工调整库存为 0 时会自动下架；补货后不会自动上架，需管理员手动上架。
- 删除商品是逻辑删除；删除后公开接口不可见。
- `imageUrl` 可保存上传接口返回的 URL，也可继续保存外部或相对地址。

### 13.3 评价管理

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/reviews` | 管理员 | `page`、`size`、`productId`、`status`、`keyword` | `ApiResponse<PageResult<ReviewVO>>` |
| PUT | `/api/admin/reviews/{id}/status` | 管理员 | `status` 查询参数 | `ApiResponse<ReviewVO>` |
| PUT | `/api/admin/reviews/{id}/reply` | 管理员 | `ReviewReplyRequest` | `ApiResponse<ReviewVO>` |

`ReviewReplyRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `reply` | string | 是 | 最长 500 |

说明：

- `status` 查询参数取 `VISIBLE` 或 `HIDDEN`。
- `keyword` 模糊匹配商品名、花语、场景标签、节日标签，以及评价用户昵称、用户名。
- 显示/隐藏评价会影响商品评分统计和公开评价列表。
- 回复评价会覆盖原回复内容（当前接口是设置而不是追加）。

### 13.4 操作日志

`GET /api/admin/operation-logs` · 管理员 · `ApiResponse<PageResult<OperationLog>>`

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `page` | long | 默认 1 |
| `size` | long | 默认 10 |
| `module` | string | 模块精确匹配，如“订单”“支付” |
| `username` | string | 用户名模糊匹配 |
| `start` | datetime | 创建时间起 |
| `end` | datetime | 创建时间止 |

`OperationLog` 字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | number | 日志 ID |
| `userId` | number | 操作者 ID，可能为空 |
| `username` | string | 操作者用户名 |
| `module` | string | 模块 |
| `operation` | string | 操作名称 |
| `method` | string | Controller 方法 |
| `requestUri` | string | 请求路径 |
| `requestMethod` | string | HTTP 方法 |
| `requestParams` | string | 已脱敏的请求参数 JSON 字符串，可能省略 |
| `success` | number | `1` 成功，`0` 失败 |
| `errorMessage` | string | 失败信息（内嵌手机号/邮箱已脱敏），可能省略 |
| `ip` | string | 来源 IP |
| `durationMs` | number | 耗时毫秒 |
| `createdAt` | datetime | 创建时间 |

PII 脱敏规则：

- AOP 记录操作日志时，请求参数和失败异常信息在写入数据库前即完成脱敏；查询历史日志和导出 CSV 时还会再次脱敏，以保护升级前已存在的记录。脱敏是幂等的，重复处理不会改变结果。
- 结构化 JSON 参数按键名递归脱敏：`password`/`oldPassword`/`newPassword`/`emailCode`/`token`/`authorization`/`secret`/`apiKey`/`sessionId`/`sessionKey` 等整段替换为 `******`；电话类键保留前 3 位、后 4 位（`138****8000`）；邮箱类键保留首字符和域名（`a***@example.com`）；收货人、联系人或买家姓名保留首字符（`张三 -> 张*`）；地址保留前 3 个字符（不超过 3 个字符时全部替换为 `*`）；`remark`、`greetingCard`、`afterSaleReason`、`cancelReason` 等自由文本整段替换为 `******`；经纬度替换为 `***`。
- 任意文本值中内嵌的手机号和邮箱同样会掩码，例如错误信息和菜单变更摘要中的 `13912345678`、`alice@example.com`。普通业务字段（如 `username`、`nickname`、`buyerNickname`、订单号、门店名称、门店地址、快递单号）保持原值。
- 参数不是合法 JSON 时，对形如 `"key":"value"` 的片段按键名脱敏并处理内嵌联系方式，其他普通文本保持原样。原始密码、验证码、令牌和完整联系方式无法从操作日志接口恢复。

### 13.5 推荐配置与效果

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/recommendations/weights` | 管理员 | 无 | `ApiResponse<RecommendationWeightsVO>` |
| PUT | `/api/admin/recommendations/weights` | 管理员 | `RecommendationWeightRequest` | `ApiResponse<RecommendationWeightsVO>` |
| GET | `/api/admin/recommendations/scene-weights` | 管理员 | 无 | `ApiResponse<RecommendationSceneWeightVO[]>` |
| PUT | `/api/admin/recommendations/scene-weights` | 管理员 | `RecommendationSceneWeightsRequest` | `ApiResponse<RecommendationSceneWeightVO[]>` |
| GET | `/api/admin/recommendations/logs` | 管理员 | 分页 + `scene`/`keyword`/`userId`/`start`/`end` 筛选 | `ApiResponse<PageResult<RecommendationLogVO>>` |
| GET | `/api/admin/recommendations/evaluation` | 管理员 | 无 | `ApiResponse<RecommendationEvaluationVO>` |
| GET | `/api/admin/recommendations/stats` | 管理员 | 无 | `ApiResponse<RecommendationStatsVO>` |

`RecommendationWeightRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `contentWeight` | number | 是 | 0-1 |
| `popularityWeight` | number | 是 | 0-1 |
| `festivalWeight` | number | 是 | 0-1 |
| `ratingWeight` | number | 是 | 0-1 |

四个权重会分别四舍五入到 3 位小数，四舍五入后的和必须严格等于 1；原始和与 1 的偏差也不能超过 `0.001`，否则返回 `400/7001`。该组权重是场景权重缺失或停用时的全局兜底值，默认：

```json
{
  "contentWeight": 0.400,
  "popularityWeight": 0.200,
  "festivalWeight": 0.250,
  "ratingWeight": 0.150
}
```

`RecommendationSceneWeightsRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `scenes` | array | 是 | 场景权重列表，不能为空；场景不能重复 |
| `scenes[].scene` | string | 是 | `home`、`catalog`、`recommendations`、`product` |
| `scenes[].contentWeight` | number | 是 | 0-1 |
| `scenes[].popularityWeight` | number | 是 | 0-1 |
| `scenes[].festivalWeight` | number | 是 | 0-1 |
| `scenes[].ratingWeight` | number | 是 | 0-1 |
| `scenes[].enabled` | boolean | 否 | 默认 `true`；为 `false` 时该场景回退到全局权重 |

每个场景单独校验四项之和，规则与全局权重一致。批量保存只更新请求中出现的场景，返回全部可配置场景的当前生效值；场景行缺失时读取接口展示全局兜底权重。`RecommendationSceneWeightVO` 额外返回 `sceneLabel`、`maxPerCategory`、`seedRequired`、`enabled`、`updatedBy`、`updatedByName`、`updatedAt`；`updatedByName` 为操作人昵称（缺失时回退用户名）。默认场景权重：

| 场景 | content | popularity | festival | rating |
| --- | --- | --- | --- | --- |
| `home` | 0.300 | 0.230 | 0.330 | 0.140 |
| `catalog` | 0.250 | 0.310 | 0.260 | 0.180 |
| `recommendations` | 0.460 | 0.150 | 0.240 | 0.150 |
| `product` | 0.550 | 0.090 | 0.220 | 0.140 |

推荐日志查询参数：

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `page` | long | 默认 1 |
| `size` | long | 默认 10，最大 100 |
| `userId` | number | 可选，按用户筛选 |
| `keyword` | string | 模糊匹配用户昵称、用户名、场景、季节、节日；支持中文场景/季节标签 |
| `start` | datetime | 创建时间起 |
| `end` | datetime | 创建时间止 |

推荐日志中的 `weightsJson`、`detailJson` 是 JSON 字符串，前端如果需要结构化展示需要先 `JSON.parse`。`productIds` 是逗号分隔的字符串，例如 `"1,6,8,13"`。`catalog` 日志由公开商品列表的默认推荐排序按当前页写入，`productIds` 和 `detailJson` 只包含当前页实际展示的商品。

推荐评估按四个可配置场景分别执行，每个场景固定包含 5 类画像：

1. 新用户冷启动
2. 玫瑰高频买家
3. 节日礼品偏好用户
4. 价格敏感型用户
5. 夏季时令偏好用户

场景为 `home`（首页推荐）、`catalog`（全部花礼）、`recommendations`（智能推荐）、`product`（商品详情），顺序固定。每个场景使用当前保存的场景权重；场景停用时使用全局兜底权重。`product` 场景为每个画像选择第一个匹配其相关商品的在售商品作为种子，没有匹配时回退到第一个在售商品。

评估字段：

- `cases`：该场景或该画像的评估案例数；当前每个画像每个场景 1 个案例。
- `hitRate`：有命中的案例数 / 总案例数。
- `precisionAt10`：相关推荐数 / 推荐总数。
- `recallAt10`：相关推荐数 / `cases × 该画像相关商品总数`。
- `coverage`：该场景所有画像推荐商品并集 / 在售商品数；只表示推荐广度，不是准确率。
- `weights`：该场景实际生效的四项权重。
- `relevantCount`：推荐结果中的相关商品数量。
- `seedProductId`：仅 `product` 场景返回的种子商品 ID。
- `sampleReason`：第一条推荐理由。

推荐覆盖率统计为近 30 天窗口：

- `totalRequests`：推荐请求数，匿名请求也计入。
- `distinctUsers`：去重登录用户数，匿名请求（`userId` 为空）不计入。
- `distinctRecommendedProducts`：被推荐过的不同商品数，包含已下架或已删除的商品。
- `onSaleProducts`：当前在售商品数。
- `coverage`：推荐记录中在售商品去重数 / 在售商品数，保留 4 位小数；不计入已下架或未知商品。
- `topRecommendedProductIds`：推荐次数最多的 5 个商品 ID 字符串数组（兼容字段，与 `topRecommendedProducts` 顺序一致）。
- `topRecommendedProducts`：推荐次数最多的 5 个商品及次数，元素为 `{ productId, recommendationCount }`。

### 13.6 经营统计

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/stats/overview` | 管理员 | 可选 `start`、`end` | `ApiResponse<OverviewStatsVO>` |
| GET | `/api/admin/stats/sales-trend` | 管理员 | 可选 `start`、`end`；未提供日期时用 `days` | `ApiResponse<SalesTrendVO[]>` |
| GET | `/api/admin/stats/category-sales` | 管理员 | 可选 `start`、`end` | `ApiResponse<CategorySalesVO[]>` |
| GET | `/api/admin/stats/order-status` | 管理员 | 可选 `start`、`end` | `ApiResponse<OrderStatusVO[]>` |
| GET | `/api/admin/stats/top-products` | 管理员 | 可选 `start`、`end` | `ApiResponse<TopProductVO[]>` |
| GET | `/api/admin/stats/staff-completions` | 管理员 | 可选 `start`、`end` | `ApiResponse<StaffCompletionVO[]>` |

日期范围规则：

- `start`、`end` 均为 `yyyy-MM-dd` 格式的闭区间日期，按服务端时区转换为 `[start 00:00:00, end 次日 00:00:00)` 参与查询。
- 全部统计接口在 `start`、`end` 均省略时统计全部时间；只传 `start` 或只传 `end` 时按该单日统计。
- `start` 晚于 `end`，或日期跨度超过 366 天（含首尾），返回 `400`。
- 销售和金额类统计（`overview.totalSales`、`sales-trend`、`category-sales`、`top-products`）用订单支付时间 `COALESCE(paid_at, created_at)` 归属日期；订单数量类统计（`overview.totalOrders`、`overview.pendingFulfillment`、`order-status`）按 `created_at`；`staff-completions` 按 `SIGNED` 履约记录的 `created_at`。
- `overview.todaySales`、`overview.todayOrders` 始终为当日数据，不受 `start`/`end` 影响；`overview` 中的库存、在售商品数、客户数、评价数和平均分也是当前快照，不受日期影响。
- `sales-trend` 在两日期均省略时按 `days` 统计：`days` 默认 30，会被限制在 1-90，结束日为当天；只要提供了任一日期参数就忽略 `days` 并使用上述日期范围规则（最多 366 天）。返回按日期升序、无数据日期补 0 的连续序列。
- 不存在日期参数时，除上述当日/快照字段外，其余统计覆盖全部历史数据。

统计口径：

- 销售类统计只计算状态为 `PAID`、`FULFILLING`、`COMPLETED`、`AFTER_SALE` 的未删除订单，不包含待支付、取消、已退款订单。
- `overview.pendingFulfillment` 统计 `PAID` 订单；`lowStockProducts` 统计在售且库存低于指标配置中低库存阈值的商品（默认 `<10`）；`overstockProducts` 统计在售且库存达到过量库存阈值的商品（默认 `≥50`）；`averageRating` 基于可见评价。
- `order-status` 按订单创建时间筛选并返回全部 7 种订单状态（即使数量为 0），未指定日期时统计全部历史订单。
- `category-sales` 仅汇总上述计销售状态订单的明细，按金额降序；`top-products` 按销量降序，最多 10 条。
- `staff-completions` 按最早 `ACCEPTED` 履约记录的接单店员归属统计 `SIGNED` 订单，仅包含未删除的 `STAFF` 账号；`selfSignedOrders` 为接单店员本人签收，`adminSignedOrders` 为管理员代签，`completedOrders` 为两者合计去重订单数。返回 `{ staffId, staffName, completedOrders, selfSignedOrders, adminSignedOrders }`，按完成量降序、姓名升序。

### 13.7 指标配置

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/metrics` | 管理员 | 无 | `ApiResponse<MetricConfigVO>` |
| PUT | `/api/admin/metrics` | 管理员 | `MetricConfigRequest` | `ApiResponse<MetricConfigVO>` |
| GET | `/api/admin/metrics/distribution` | 管理员 | 无 | `ApiResponse<MetricDistributionVO>` |

`MetricConfigVO`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `priceMidThreshold` | number | 平价 / 中端价格分界（默认 100.00） |
| `priceHighThreshold` | number | 中端 / 高端价格分界（默认 300.00） |
| `stockLowThreshold` | number | 低库存 / 充足库存分界（默认 10） |
| `stockHighThreshold` | number | 充足库存 / 过量库存分界（默认 50） |
| `updatedAt` | string | 最近更新时间 |

`MetricConfigRequest` 字段与 `MetricConfigVO` 前四项一致，均为必填。

`MetricDistributionVO`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `totalProducts` | number | 参与统计的商品总数（`deleted=0`，含下架商品） |
| `priceLow` / `priceMid` / `priceHigh` | number | 平价、中端、高端价格带商品数 |
| `stockLow` / `stockSufficient` / `stockOverstock` | number | 低库存、库存充足、库存过量商品数 |

说明：

- 价格带用于商品 `priceBand` 标签和推荐算法的价格特征；库存分档用于店员库存筛选、管理员商品筛选、库存角标和经营总览低库存统计。
- `priceHighThreshold` 必须大于 `priceMidThreshold`；`stockHighThreshold` 必须大于 `stockLowThreshold`，否则返回 `400`。
- 保存后后端会清理商品详情与热销缓存，新的阈值立即生效。

### 13.7.1 订单支付限时

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/order-settings` | 管理员 | 无 | `ApiResponse<OrderSettingVO>` |
| PUT | `/api/admin/order-settings` | 管理员 | `{ paymentTimeoutMinutes: number }` | `ApiResponse<OrderSettingVO>` |

`OrderSettingVO`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `paymentTimeoutMinutes` | number | 待支付订单的支付时限（分钟），默认 30，范围 1–1440 |
| `updatedAt` | string | 最近更新时间 |

说明：

- 保存后仅影响之后创建的订单；已有订单继续使用创建时写入的 `paymentExpireAt`。
- 支付限时超时由 `OrderExpiryService` 定时扫描和客户订单列表/详情懒取消共同处理。
- 非管理员访问返回 `403`；非法分钟数返回 `400`。

### 13.8 标签管理

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/tags` | 管理员 | 无 | `ApiResponse<TagOverviewVO>` |
| POST | `/api/admin/tags` | 管理员 | `TagCreateRequest` | `ApiResponse<TagOptionVO>` |
| PUT | `/api/admin/tags/{id}` | 管理员 | `TagUpdateRequest` | `ApiResponse<TagOptionVO>` |
| DELETE | `/api/admin/tags/{id}` | 管理员 | 无 | `ApiResponse<Void>` |
| PUT | `/api/admin/tags/max-count` | 管理员 | `TagMaxCountRequest` | `ApiResponse<{ maxCount: number }>` |
| PUT | `/api/admin/tags/home-display` | 管理员 | `TagHomeDisplayRequest` | `ApiResponse<Void>` |
| GET | `/api/staff/tags` | 店员/管理员 | 无 | `ApiResponse<TagOverviewVO>` |
| POST | `/api/staff/tags` | 店员/管理员 | `TagCreateRequest` | `ApiResponse<TagOptionVO>` |
| PUT | `/api/staff/tags/{id}` | 店员/管理员 | `TagUpdateRequest` | `ApiResponse<TagOptionVO>` |
| DELETE | `/api/staff/tags/{id}` | 店员/管理员 | 无 | `ApiResponse<Void>` |
| PUT | `/api/staff/tags/max-count` | 店员/管理员 | `TagMaxCountRequest` | `ApiResponse<{ maxCount: number }>` |
| PUT | `/api/staff/tags/home-display` | 店员/管理员 | `TagHomeDisplayRequest` | `ApiResponse<Void>` |

`TagOverviewVO`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `categories` | `TagOptionVO[]` | 品类标签 |
| `occasions` | `TagOptionVO[]` | 场景标签 |
| `festivals` | `TagOptionVO[]` | 节日标签 |
| `flowerMeanings` | `TagOptionVO[]` | 花语标签 |
| `maxCounts` | object | 场景、节日、花语的最大可选数量 |

`TagOptionVO`：`{ id, name, homeVisible, homeSortOrder }`；`homeVisible` 与 `homeSortOrder` 仅对品类、场景标签的商城首页展示生效。

`TagCreateRequest`：`{ type: 'CATEGORY' | 'OCCASION' | 'FESTIVAL' | 'MEANING', name }`。

`TagMaxCountRequest`：`{ type: 'OCCASION' | 'FESTIVAL' | 'MEANING', maxCount }`；品类标签不支持该配置。

`TagHomeDisplayRequest`：`{ type: 'CATEGORY' | 'OCCASION', items: [{ id, visible }] }`，`items` 的顺序即首页展示顺序，必须包含该类型的全部标签，否则返回 `400`。

关键行为：

- 首次访问标签接口时会自动写入默认品类、场景、节日与花语标签，已有数据库无需手工插入。
- 首页「按品类挑花」读取 `homeCategories`，首页「把今天的花，送给在意的人」下方的场景标签读取 `homeOccasions`，二者只包含 `homeVisible=true` 的标签并按 `homeSortOrder` 升序排列。
- 场景标签默认只展示前 6 个，品类标签默认全部展示；关闭首页展示不影响商品筛选、编辑与推荐匹配。
- 删除标签不会清空商品中已保存的旧值。
- 店员端接口受 `staff.tags` 菜单开关与操作权限控制：`POST` 需要 `CREATE`，`PUT`（含 `max-count` 与 `home-display`）需要 `UPDATE`，`DELETE` 需要 `DELETE`；管理员不受菜单限制。店员在「标签维护」中同样可以配置品类与场景标签的首页展示及顺序。

### 13.9 AI 运营

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| POST | `/api/admin/ai/care-guide` | 管理员 | `AiCareGuideRequest` | `ApiResponse<AiCareGuideVO>` |
| POST | `/api/admin/ai/merchant/chat` | 管理员 | `AiMerchantChatRequest` | SSE |
| GET | `/api/admin/ai/merchant/conversations` | 管理员 | 无 | `ApiResponse<AiConversationVO[]>` |
| POST | `/api/admin/ai/merchant/conversations` | 管理员 | 无 | `ApiResponse<AiConversationVO>` |
| GET | `/api/admin/ai/merchant/conversations/{id}` | 管理员 | 无 | `ApiResponse<AiConversationDetailVO>` |
| PUT | `/api/admin/ai/merchant/conversations/{id}` | 管理员 | `{ "title": "..." }` | `ApiResponse<AiConversationVO>` |
| DELETE | `/api/admin/ai/merchant/conversations/{id}` | 管理员 | 无 | `ApiResponse<Void>` |
| POST | `/api/admin/ai/merchant/conversations/batch-delete` | 管理员 | `{ "ids": [1, 2] }` | `ApiResponse<{ "count": 2 }>` |
| POST | `/api/admin/ai/merchant/conversations/batch-pin` | 管理员 | `{ "ids": [1, 2], "pinned": true }` | `ApiResponse<{ "count": 2 }>` |
| POST | `/api/admin/ai/merchant/messages/{messageId}/confirm-product` | 管理员 | `ProductSaveRequest` | `ApiResponse<ProductVO>` |
| POST | `/api/admin/ai/merchant/messages/{messageId}/discard-draft` | 管理员 | 无 | `ApiResponse<Void>` |
| POST | `/api/admin/ai/recommendation-advice` | 管理员 | `AiWeightAdviceRequest` | `ApiResponse<AiWeightAdviceVO>` |
| POST | `/api/admin/ai/recommendation-advice/apply` | 管理员 | `AiWeightAdviceApplyRequest` | `ApiResponse<RecommendationSceneWeightVO[]>` |
| GET | `/api/admin/ai/recommendation-advice/history` | 管理员 | 分页 + `scene`/`start`/`end` | `ApiResponse<PageResult<RecommendationAdviceHistoryVO>>` |
| DELETE | `/api/admin/ai/recommendation-advice/history` | 管理员 | 可选 `scene`/`start`/`end` | `ApiResponse<Integer>` |
| GET | `/api/admin/ai/metrics` | 管理员 | `days` 默认 30 | `ApiResponse<AiMetricsVO>` |
| GET | `/api/admin/ai/calls` | 管理员 | 分页 + `scene`/`status` | `ApiResponse<PageResult<AiCallLogVO>>` |
| GET | `/api/admin/ai/health` | 管理员 | 无 | `ApiResponse<AiHealthVO>` |
| POST | `/api/admin/ai/reindex` | 管理员 | 无 | `ApiResponse<AiReindexVO>` |
| GET | `/api/admin/ai/knowledge` | 管理员 | `keyword`/`category`/`enabled` | `ApiResponse<AiKnowledgeDocument[]>` |
| POST | `/api/admin/ai/knowledge` | 管理员 | `KnowledgeDocumentRequest` | `ApiResponse<AiKnowledgeDocument>` |
| PUT | `/api/admin/ai/knowledge/{id}` | 管理员 | `KnowledgeDocumentRequest` | `ApiResponse<AiKnowledgeDocument>` |
| DELETE | `/api/admin/ai/knowledge/{id}` | 管理员 | 无 | `ApiResponse<Void>` |
| GET | `/api/admin/ai/prompt-tags` | 管理员 | `assistantScope` 默认 `MALL` | `ApiResponse<AiPromptTagVO[]>` |
| POST | `/api/admin/ai/prompt-tags` | 管理员 | `AiPromptTagRequest` | `ApiResponse<AiPromptTagVO>` |
| PUT | `/api/admin/ai/prompt-tags/{id}` | 管理员 | `AiPromptTagRequest` | `ApiResponse<AiPromptTagVO>` |
| DELETE | `/api/admin/ai/prompt-tags/{id}` | 管理员 | 无 | `ApiResponse<Void>` |
| POST | `/api/admin/ai/prompt-tags/bulk` | 管理员 | `AiPromptTagBulkRequest` | `ApiResponse<AiPromptTagVO[]>` |
| POST | `/api/admin/ai/prompt-tags/generate` | 管理员 | `AiPromptTagGenerateRequest` | `ApiResponse<AiPromptTagGenerateVO>` |

`AiPromptTagRequest`：`{ assistantScope?, category, word }`；`assistantScope` 默认 `MALL`，可选 `MALL`/`FULFILLMENT`/`MERCHANT`。`MALL` 支持 `SCENE`/`AUDIENCE`/`NEED`，`FULFILLMENT`/`MERCHANT` 仅支持 `PROMPT`；`word` 最长 40 字符，同一范围同一分类下重复返回 `409`。`AiPromptTagBulkRequest` 额外包含 `assistantScope`，`AiPromptTagVO` 返回 `assistantScope`。

`AiPromptTagBundleVO`：`{ scenes, audiences, needs, prompts }`。`GET /api/ai/prompt-tags` 返回 `MALL` 范围，其中 `prompts` 为空；`GET /api/staff/ai/prompt-tags` 返回 `FULFILLMENT` 范围的 `prompts`；商家助手通过 `GET /api/admin/ai/prompt-tags?assistantScope=MERCHANT` 读取并使用 `PROMPT` 词库。

`AiCareGuideRequest`：`{ productId?, name?, category?, description?, flowerMeaning?, currentCareGuide? }`；`productId` 与 `name` 至少提供一个。`AiCareGuideVO` 返回 `{ careGuide, degraded, fallbackReason }`，只生成草稿，不会自动保存到商品；AI 不可用时返回模板指南并标记 `degraded=true`。

`AiMerchantChatRequest`：`{ message: string, conversationId?: number }`。该接口要求 `ai.enabled=true` 且 `ai.merchantEnabled=true`，否则返回 `503/10005`。`POST /api/admin/ai/merchant/chat` 返回 `text/event-stream`，事件顺序为 `meta`、若干 `delta`、可选 `draft`、可选 `suggestions`、`usage`、`done`；`meta` 含 `requestId`、`conversationId`、`messageId`（以及 `intent`、`model`、`degraded`、`missingFields`），草稿事件为 `{ messageId, draft }`，`done` 后消息已持久化。若连接在完成前断开，已持久化的助手消息状态记为 `ABORTED`，不会生成自动标题；只有正常完成（`COMPLETE`）后才调度标题生成，失败消息记为 `FAILED`。普通经营问答即使已有历史草稿也保持 `intent=BUSINESS`、不合并草稿、不返回 `draft`；只有明确的商品创建/修改请求才返回 `intent=PRODUCT` 和草稿。商家会话与花艺师、履约会话通过 `ai_chat_conversation.scene` 隔离（`MERCHANT` / `FLORIST` / `FULFILLMENT`），商家会话只在管理端接口可见，履约会话只在店员接口可见；商家会话与商家助手读取 `MERCHANT` 范围的快捷词库。

`MerchantProductDraft`：`{ draftStatus, productId?, name?, category?, flowerMeaning?, occasionTags?, festivalTags?, price?, originalPrice?, stock?, imageUrl?, imageUrls?, flowerMaterialIds?, specs?, description?, giftAccessories?, careGuide?, seasonSuitability?, productStatus? }`；`specs` 为 `ProductSpecSaveRequest[]`，AI 会同时返回 `flowerMaterialIds` 和基于花材库的规格草案。`draftStatus` 为 `DRAFT`/`CREATED`/`DISCARDED`：`CREATED` 表示该草稿已通过确认接口创建商品，再次确认或放弃返回 `409`（创建时会返回已创建商品）；`DISCARDED` 表示管理员已放弃该草稿，重复放弃幂等返回成功，但不能再次确认创建商品（返回 `409`）。确认接口使用请求体中的最终商品字段创建商品，并把草稿状态回写为 `CREATED`。`POST /api/admin/ai/merchant/messages/{messageId}/discard-draft` 只能放弃当前管理员自己的商家会话消息，消息无草稿返回 `400`；放弃后前端清理本地草稿缓存，后续对话不会把已放弃的草稿作为 `draftState` 传给 AI。

`AiWeightAdviceRequest`：`{ scene: 'home' | 'catalog' | 'recommendations' | 'product', days?: number }`；`days` 取值 `1..90`，默认 30。

`AiWeightAdviceVO`：`{ adviceId, scene, currentWeights, suggestedWeights, reason, confidence, guardrails, evidence, windowStart, windowEnd, dataQuality, signals, degraded, fallbackReason }`。`currentWeights` 与 `suggestedWeights` 均包含 `content`、`popularity`、`festival`、`rating` 四项，且 `suggestedWeights` 之和严格为 1。生成前会聚合窗口内的订单/成交额、浏览点击、收藏/加购/评价、推荐日志请求与覆盖、库存与离线评估，作为 `signals` 注入 AI；`evidence` 为 2–4 条数据依据，AI 未返回时由后端按指标补齐，`reason`/`guardrails`/`evidence` 面向管理员的常见英文缩写会统一转换为中文术语；含英文字段名、camelCase、下划线/点号键名或 `key=value` 的原始参数文本会被过滤并使用中文兜底。`dataQuality` 由推荐请求数、订单数、行为事件数判定：`HIGH`（请求 ≥50、订单 ≥10、事件 ≥100）、`MEDIUM`（≥10、≥3、≥20）、否则 `LOW`。`suggestedWeights` 会被 `app.recommendation.advice-max-delta`（默认 0.05）约束，`MEDIUM` 封顶 0.04、`LOW`/无数据封顶 0.03，且保持总和为 1。每次生成都会写入 `recommendation_advice_log` 数据快照；生成接口只返回草稿，不会自动应用，管理员确认后调用 `POST /api/admin/ai/recommendation-advice/apply` 或 `PUT /api/admin/recommendations/scene-weights` 生效。

`AiWeightAdviceApplyRequest`：`{ scene: string, weights: { content, popularity, festival, rating }, adviceId?: number }`。后端会把四项权重 clamp 到 `0..1` 并归一化为总和 `1.000`，仅更新指定场景，其他场景保持原值，成功后返回全部场景权重并记录操作日志；传入 `adviceId` 时同时把对应历史建议标记为已应用，并将同一场景下其他历史建议重置为未应用（清空 `appliedAt`/`appliedBy`）。

`RecommendationAdviceHistoryVO`：`{ id, scene, sceneLabel, days, windowStart, windowEnd, currentWeights, suggestedWeights, dataQuality, reason, confidence, guardrails, evidence, status, degraded, fallbackReason, createdBy, createdAt, applied, appliedAt, appliedBy }`；`status` 为 `SUCCESS`/`FALLBACK`。`GET /api/admin/ai/recommendation-advice/history` 按创建时间倒序分页，支持 `scene` 与 `start`/`end`（`yyyy-MM-dd`，包含结束日）过滤；`start > end` 返回 `400`。`DELETE /api/admin/ai/recommendation-advice/history` 接受相同的可选 `scene`/`start`/`end`，按筛选删除并返回删除条数，不带筛选时清空全部历史，并记录操作日志。

`AiMetricsVO`：包含 `startDate`、`endDate`、`totalCalls`、`successCalls`、`fallbackCalls`、`failedCalls`、`successRate`、`fallbackRate`、`totalTokens`、`promptTokens`、`completionTokens`、`estimatedCost`、`todayCost`、`monthCost`、`avgLatencyMs`、`p95LatencyMs`、`firstTokenP95Ms`、`qps`、`avgLatencyMs5m`、`p95LatencyMs5m`、`callsByScene`、`costByScene`、`degradedStages`、`daily`、`hourly`、`endpoints`。`qps`/`avgLatencyMs5m`/`p95LatencyMs5m` 来自 5 分钟实时窗口；`daily` 含 `calls/fallback/failed/tokens/promptTokens/completionTokens/cost`，`hourly` 含 `calls/fallback/failed/tokens/cost/avgLatencyMs/p95LatencyMs`，`endpoints` 含 `path/calls/failures/qps/avgLatencyMs/p95LatencyMs/lastStatus/lastCalledAt`。

`AiCallLogVO`：包含 `requestId`、`userId`、`userRole`、`scene`、`model`、`status`、`degraded`、`fallbackReason`、`latencyMs`、`firstTokenMs`、`promptTokens`、`completionTokens`、`totalTokens`、`estimatedCost`、`createdAt` 等字段；`fallbackReason` 在返回前会掩码其中的内嵌手机号和邮箱，`sessionId`（如有）在列表、CSV 导出和日志归档中均整体替换为 `******`。场景包含 `CHAT`、`MERCHANT_CHAT`、`FULFILLMENT_CHAT`、`PRODUCT_CARE_GUIDE`、`RECOMMENDATION_ADVICE`、`TITLE`、`PROMPT_TAG` 等；自动标题和填写主题后的快捷词生成即使走降级也会记录真实 token/cost（未发生模型调用时记为 0）；快捷词未填写主题时直接使用内置候选词，不写入 AI 调用记录。

`AiHealthVO`：`{ enabled, reachable, endpoint, service, status, qdrantReady, llmReady, embeddingReady, degraded, message }`。

`AiReindexVO`：`{ accepted, productCount, knowledgeCount, message }`。

`KnowledgeDocumentRequest`：

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `title` | string | 是 | 最长 120 |
| `category` | string | 是 | 固定为 `选花搭配`、`订单服务`、`配送签收`、`花材验收`、`制作打包`、`异常处理`、`商品运营`、`花材知识`、`经营分析`、`合规话术` 之一 |
| `content` | string | 是 | 知识库正文 |
| `source` | string | 否 | 最长 200 |
| `assistantScopes` | string[] | 是 | 适用助手，至少一个；可选 `MALL`（商城）、`FULFILLMENT`（履约）、`MANAGEMENT`（管理），自动去重 |
| `enabled` | boolean | 否 | 默认 `true` |

`AiKnowledgeDocument` 在请求字段外额外返回 `id`、`createdAt`、`updatedAt`。未知分类或范围返回 `400`；`assistantScopes` 为空也返回 `400`。

知识库是公开内容库：启用的文档只会进入其 `assistantScopes` 对应助手的问答上下文，并可能被用户复述。只允许存放可公开的选花搭配、花材知识、配送、订单服务等内容，不要写入成本、供应商、毛利、内部 SOP、客户信息或密钥。旧的 `花语`、`养护`、`礼仪`、`节日`、`售后` 分类已合并迁移，当前 API 不再接受这些分类值。知识库新增、更新、删除后会尽力触发向量索引重建；AI 服务不可用时 CRUD 仍成功，但向量索引可能滞后。`POST /api/admin/ai/reindex` 可手动重建商品与知识库索引。

`AiPromptTagRequest`：`{ assistantScope?, category, word, sortOrder? }`，字段约束见上文。`word` 最长 40 字；同一助手范围、同一分类内重复返回 `409`；`sortOrder` 省略时自动追加到该分类末尾。

`AiPromptTagBulkRequest`：`{ assistantScope?, category, words: string[], mode?: 'APPEND' | 'REPLACE' }`。`assistantScope` 默认 `MALL`；`words` 最多 30 个，默认 `APPEND`，自动去重并跳过空值与超长词；`REPLACE` 会先删除该助手范围与分类下的全部标签再写入，适合 AI 生成后整体替换。

`AiPromptTagGenerateRequest`：`{ category, theme? }`。`theme` 为空时不会调用 AI 服务，直接返回内置候选词，`degraded=false`、`fallbackReason` 为空，并且不写入 AI 调用记录；填写 `theme`（最长 100 字，会优先作为第一个候选词）后才调用 AI 服务生成 5–10 个候选标签词。AI 未启用或调用失败时返回本地兜底词，`degraded=true` 并带 `fallbackReason`。

`AiPromptTagGenerateVO`：`{ words, degraded, fallbackReason, totalTokens }`。生成接口只返回草稿，不会写库；管理员确认后调用新增、批量追加或批量替换接口生效。所有写操作都会记录操作日志。

### 13.10 商品配置管理

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/catalog/flower-materials` | 管理员 | 无 | `ApiResponse<FlowerMaterialVO[]>` |
| POST | `/api/admin/catalog/flower-materials` | 管理员 | `FlowerMaterialSaveRequest` | `ApiResponse<FlowerMaterialVO>` |
| PUT | `/api/admin/catalog/flower-materials/{id}` | 管理员 | `FlowerMaterialSaveRequest` | `ApiResponse<FlowerMaterialVO>` |
| DELETE | `/api/admin/catalog/flower-materials/{id}` | 管理员 | 无 | `ApiResponse<Void>` |
| GET | `/api/admin/catalog/wrap-colors` | 管理员 | 无 | `ApiResponse<WrapColorVO[]>` |
| POST | `/api/admin/catalog/wrap-colors` | 管理员 | `WrapColorSaveRequest` | `ApiResponse<WrapColorVO>` |
| PUT | `/api/admin/catalog/wrap-colors/{id}` | 管理员 | `WrapColorSaveRequest` | `ApiResponse<WrapColorVO>` |
| DELETE | `/api/admin/catalog/wrap-colors/{id}` | 管理员 | 无 | `ApiResponse<Void>` |
| GET | `/api/admin/catalog/business-hours` | 管理员 | 无 | `ApiResponse<BusinessHourVO[]>` |
| PUT | `/api/admin/catalog/business-hours` | 管理员 | `BusinessHourBatchRequest` | `ApiResponse<BusinessHourVO[]>` |

`FlowerMaterialSaveRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `name` | string | 是 | 最长 50，同名返回 `409` |
| `latinName` | string | 否 | 最长 80 |
| `note` | string | 否 | 最长 200 |
| `colorHex` | string | 否 | `#RRGGBB` |
| `imageUrl` | string | 否 | 最长 500 |
| `enabled` | number | 否 | `0/1`，默认 `1` |
| `sortOrder` | number | 否 | 大于等于 0；创建时省略则追加到末尾（步长 10） |

`WrapColorSaveRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `name` | string | 是 | 最长 50，同名返回 `409` |
| `hex` | string | 是 | `#RRGGBB`，保存时转为大写 |
| `ringHex` | string | 否 | `#RRGGBB` |
| `description` | string | 否 | 最长 200 |
| `enabled` | number | 否 | `0/1`，默认 `1` |
| `sortOrder` | number | 否 | 大于等于 0；创建时省略则追加到末尾（步长 10） |

`BusinessHourBatchRequest`：`{ hours: BusinessHourSaveRequest[] }`，最多 7 天，`hours` 不能为空。`BusinessHourSaveRequest` 字段：`dayOfWeek`（1-7）、`openTime`/`closeTime`（`HH:mm` 或 `HH:mm:ss`）、`enabled`（`0/1`）、`note`（最长 100）。

说明：

- 花材/包装色系的名称在全局唯一，重复返回 `409`。
- 删除已被商品、规格、购物车或订单引用的花材/色系会返回 `400`，应改为停用。
- 保存花材或色系会清理商品详情缓存；营业时间保存后由前端重新请求公开接口生效。所有写操作都会记录操作日志。
- 管理员列表包含停用项；公开 `/api/catalog/*` 只返回启用项。

### 13.11 店铺管理

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/stores` | 公开 | 无 | `ApiResponse<StoreVO[]>` |
| GET | `/api/admin/stores` | 管理员 | 无 | `ApiResponse<StoreVO[]>` |
| GET | `/api/admin/stores/{id}` | 管理员 | 无 | `ApiResponse<StoreVO>` |
| POST | `/api/admin/stores` | 管理员 | `StoreSaveRequest` | `ApiResponse<StoreVO>` |
| PUT | `/api/admin/stores/{id}` | 管理员 | `StoreSaveRequest` | `ApiResponse<StoreVO>` |
| DELETE | `/api/admin/stores/{id}` | 管理员 | 无 | `ApiResponse<Void>` |

`StoreSaveRequest`

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `name` | string | 是 | 最长 60 |
| `phone` | string | 是 | 最长 30 |
| `province` / `city` / `district` | string | 否 | 各最长 30 |
| `detailAddress` | string | 是 | 最长 150 |
| `formattedAddress` | string | 否 | 最长 200；优先作为 `fullAddress` 返回 |
| `longitude` / `latitude` | number | 是 | 经度 -180~180、纬度 -90~90 |
| `deliveryRadiusKm` | number | 否 | 0.5~200，默认 20 |
| `enabled` | number | 否 | `0/1`，默认 `1` |
| `sortOrder` | number | 否 | 大于等于 0，创建时省略默认 `0` |

说明：

- 公开接口只返回启用店铺，按 `sortOrder`、`id` 升序；管理员接口返回全部店铺。
- 删除为逻辑删除；删除后历史订单仍保留店铺快照。
- `StoreVO` 返回 `id/name/phone/province/city/district/detailAddress/fullAddress/longitude/latitude/deliveryRadiusKm/enabled/sortOrder/createdAt/updatedAt`。
- 店铺停用后不能再用于新订单；已下单订单不受影响。所有写操作都会记录操作日志。
- 创建订单时，显式传入 `storeId` 校验该店铺存在且启用（`404/9101`、`409/9102`）；未传时自动选择排序最前的启用店铺。系统中没有任何启用店铺时创建订单返回 `409/9103`，因此至少需保留一家启用店铺才能接单。

### 13.12 优惠券管理

优惠券是**固定金额券**，一个订单最多使用一张；管理端不提供物理删除，只允许新建、编辑和启用/停用，避免已发放到用户手里的券快照被改掉。

| 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/api/admin/coupons` | 管理员 | 全部优惠券模板 |
| POST | `/api/admin/coupons` | 管理员 | 新建模板 |
| PUT | `/api/admin/coupons/{id}` | 管理员 | 编辑模板 |
| PUT | `/api/admin/coupons/{id}/status?status=ENABLED\|DISABLED` | 管理员 | 启用/停用 |
| GET | `/api/admin/coupons/stats` | 管理员 | 发放/领取/使用/过期数量与领取率/使用率 |
| GET | `/api/admin/coupon-festivals` | 管理员 | 年度节日列表 |
| POST | `/api/admin/coupon-festivals` | 管理员 | 新建节日 |
| PUT | `/api/admin/coupon-festivals/{id}` | 管理员 | 编辑节日 |
| DELETE | `/api/admin/coupon-festivals/{id}` | 管理员 | 删除节日（被优惠券引用时返回 `400`） |
| GET | `/api/coupons/my` | 消费者/店员/管理员 | 我的可用券 |
| GET | `/api/staff/coupons/options` | 店员 | 可发放的启用券 |
| GET | `/api/staff/coupons/quantity-limit` | 店员 | 发放数量上限（发放中心与订单发券均为 1 亿） |
| GET | `/api/staff/orders/{id}/coupons` | 店员 | 该订单已发放的券 |
| POST | `/api/staff/orders/{id}/coupons` | 店员 | 向订单买家发券 |

`CouponSaveRequest`：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `name` | string | 是 | ≤100 字符 |
| `thresholdAmount` | number | 是 | 使用门槛，≥0；0 表示无门槛 |
| `discountAmount` | number | 是 | 优惠金额，>0 |
| `scopeType` | string | 是 | `ALL` 或 `PRODUCT` |
| `status` | string | 是 | `ENABLED` 或 `DISABLED` |
| `validityType` | string | 否 | `FIXED` 固定时间（默认）、`REGISTRATION` 注册后、`FESTIVAL` 特定节日 |
| `validFrom` / `validTo` | datetime | 条件 | `FIXED` 时使用；新建或修改日期时要求开始时间至少晚于当前 1 小时、结束时间至少晚于开始时间 30 分钟；两者都为空表示长期有效 |
| `festivalId` | number | 条件 | `FESTIVAL` 时必填，引用 `coupon_festival` |
| `registrationValidDays` | number | 条件 | `REGISTRATION` 时使用，1–3650 天，默认 30 |
| `productIds` | number[] | 条件 | `PRODUCT` 范围时不能为空 |

`CouponFestivalSaveRequest`：`{ "name": "春节", "startMonth": 1, "startDay": 20, "endMonth": 2, "endDay": 10 }`。节日按每年固定月日循环，开始/结束支持跨年；`CouponVO` 会返回当前或下一次生效区间的 `effectiveValidFrom`/`effectiveValidTo`。

`CouponIssueRequest`：`{ "couponId": 1, "quantity": 2, "claimExpireMinutes": 1440 }`；`quantity` 为本次发放数量（1 到 100000000，默认 1），`claimExpireMinutes` 可选，用于订单发券后的领取截止时间，且不能超过券的实际有效期。

`CouponStatsVO`：`{ issuedCount, claimedCount, usedCount, expiredCount, claimRate, useRate, items[] }`；`items` 按券模板返回 `couponId/name/status/statusLabel/issuedCount/claimedCount/usedCount/expiredCount/claimRate/useRate`。`claimRate`、`useRate` 为 0–100 的百分比数值（后端已乘 100），前端直接拼接 `%` 即可。

规则：

- 门槛按“可用商品小计”判断：`ALL` 看整单商品小计，`PRODUCT` 只看适用商品小计；
- 优惠金额不能超过可用小计，`payAmount = totalAmount - discountAmount`；
- 店员只能对 `COMPLETED` 订单发券；
- 店员发券支持 `quantity`，一次生成多张 `user_coupon`（`issueSeq` 1..N）；同一订单 + 同一券模板只能发放一次，唯一键兜底，重复返回 `9407`；
- `REGISTRATION` 券从用户注册时间起算，`FESTIVAL` 券按年度节日的当前/下一次区间生效；两者都在发放时按实际用户计算有效期；
- 编辑模板不会修改已发放的 `user_coupon` 快照，发放记录接口返回的券面字段同样固定为发放时快照；待领取券在领取时仍会校验当前模板的启用状态和有效期；
- 订单取消、支付超时、售后退款会释放已使用的券；
- 发放中心与订单发券共用 `user_coupon` 快照逻辑；领取、使用、过期统计包含两种来源。

相关错误码：`9401` 券不存在、`9402` 券已停用、`9403` 用户券不存在、`9404` 用户券不可用、`9405` 未达门槛、`9406` 适用范围为空、`9407` 已发放、`9408` 发放记录不存在、`9409` 领取已过期、`9410` 已领取、`9411` 发放对象为空、`9412` 券不可领取。

### 13.13 客户洞察

客户洞察只对 `STAFF` / `ADMIN` 开放，统计范围是全部消费者，不按门店隔离。默认最近 7 天，最大 366 天；`start > end` 返回 `400`。

| 方法 | 路径 | 查询参数 |
| --- | --- | --- |
| GET | `/api/staff/insights` | `start`、`end`（可选，ISO 日期） |
| GET | `/api/staff/insights/customers` | `start`、`end`、`keyword`、`onlineOnly`、`page`、`size` |
| GET | `/api/staff/insights/customers/{userId}` | `start`、`end` |

`InsightsOverviewVO` 主要字段：

| 字段 | 说明 |
| --- | --- |
| `totalCustomers` | 消费者总数 |
| `activeCustomers` | 区间内有过在线/行为/消费的客户数 |
| `onlineCustomers` | 当前在线客户数（心跳 90 秒内） |
| `onlineRate` | 在线率，后端返回百分比数值 |
| `avgOnlineMinutes` | 平均在线时长（分钟） |
| `totalViews` / `totalClicks` | 区间内商品浏览/点击次数 |
| `favoriteCount` / `cartItemCount` / `reviewCount` | 收藏、购物车、评价总数（全量口径） |
| `topViewedProducts` / `topClickedProducts` | 浏览/点击 Top 商品 |

`CustomerInsightVO` 包含客户基础信息、是否在线、在线分钟、最后活跃时间、浏览/点击/收藏/购物车/评价数量；详情接口额外返回浏览商品、点击商品、收藏商品、购物车商品和评价明细。

### 13.14 客户在线行为

前端 `activity-tracker` 只对 `CUSTOMER` 启动，每 30 秒心跳一次；超过 90 秒没有心跳视为离线。

| 方法 | 路径 | 请求 | 说明 |
| --- | --- | --- | --- |
| POST | `/api/customer-activity/heartbeat` | `{ sessionKey? }` | 创建/续期在线会话，返回新 `sessionKey` |
| POST | `/api/customer-activity/events` | `{ sessionKey?, eventType, productId }` | `VIEW_PRODUCT` / `CLICK_PRODUCT` |
| POST | `/api/customer-activity/end` | `{ sessionKey? }` | 主动结束会话 |

- 心跳过期后旧会话会被关闭，再以新 UUID 会话继续；
- 事件去重由前端 1.5 秒内相同 `eventType + productId` 控制；
- 埋点失败不阻塞浏览；
- 同一用户同一时间只保留一个有效在线会话。

### 13.15 数据导出与维护

#### CSV 导出

以下接口返回 `text/csv;charset=UTF-8` 文件流，不包裹 `ApiResponse`；请求需携带 `Authorization: Bearer <token>`。前端应读取 `Content-Disposition` 获取文件名（接口同时返回 `filename*=UTF-8''...`，`Access-Control-Expose-Headers` 已包含 `Content-Disposition`）。

| 方法 | 路径 | 权限 | 筛选参数 | 导出内容 |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/operation-logs/export` | 管理员 | `module`、`username`、`start`、`end` | 操作日志 |
| GET | `/api/admin/ai/calls/export` | 管理员 | `scene`、`status`、`start`、`end` | AI 调用日志 |
| GET | `/api/admin/recommendations/logs/export` | 管理员 | `userId`、`keyword`、`scene`、`start`、`end` | 推荐日志 |
| GET | `/api/admin/users/export` | 管理员 | `keyword`、`role`、`status` | 用户列表 |
| GET | `/api/admin/products/export` | 管理员 | `ProductQuery` 的筛选字段 | 商品列表 |
| GET | `/api/admin/reviews/export` | 管理员 | `productId`、`status`、`keyword` | 评价列表 |
| GET | `/api/staff/orders/export` | 店员/管理员 | `status`、`keyword`、`start`、`end` | 订单列表（店员仅本店） |
| GET | `/api/staff/coupon-distributions/export` | 店员/管理员（`staff.coupons`） | 无 | 全部优惠券发放记录 |

说明：

- `start`、`end` 使用 ISO 日期时间，如 `2026-12-14T00:00:00`、`2026-12-14T23:59:59`；`end` 包含该秒。
- 导出接口忽略前端传入的 `page`/`size`，直接导出全部筛选结果；单次最多 **50000** 行。超过上限返回 `400/9701`，不会生成文件。
- CSV 带 UTF-8 BOM，兼容 Excel；逗号、双引号、换行会正确转义；以 `=`、`+`、`-`、`@` 开头的文本会加 `'` 前缀，避免公式注入。
- 操作日志包含操作者、模块、方法、URI、请求参数、成功标记、异常、IP、耗时与创建时间；`requestParams` 按结构化 JSON 脱敏，`errorMessage` 掩码内嵌手机号/邮箱，用户名与操作者 ID 保留。
- AI 调用日志包含操作者、场景、状态、模型、延迟、Token、成本、异常与创建时间；`fallbackReason` 掩码内嵌手机号/邮箱，`sessionId`（会话标识）整体输出为 `******`。
- 推荐日志包含用户、场景、请求参数、推荐结果与创建时间；匿名请求的用户字段为空；`detailJson` 按结构化 JSON 脱敏。
- 用户导出不包含密码；`phone` 保留前 3/后 4 位、`email` 保留首字符和域名，`username`/`nickname` 保留。评价导出中评价内容与商家回复仅掩码内嵌手机号/邮箱。
- 订单导出沿用后台列表字段，并额外包含门店、配送方式、收货信息和时间信息；`buyerPhone`、`receiverName`、`receiverPhone`、`receiverAddress` 脱敏，`remark`/`greetingCard` 整体替换为 `******`，`buyerUsername`、`buyerNickname`、门店名称/地址与快递单号保留；订单商品明细不包含个人联系方式。
- 优惠券发放导出包含 18 列（发放、领取、核销统计与创建信息），备注仅掩码内嵌手机号/邮箱。
- 所有 CSV 导出在写入行时应用上述脱敏；导出结果中的掩码为幂等处理，不能据此恢复原始手机号、邮箱、密码、令牌或完整地址/备注。
- 订单导出与 `GET /api/staff/orders` 一样受门店隔离限制：未绑定门店的店员可导出全部，已绑定门店的店员只能导出本店订单，管理员不受限。

#### 保留策略与归档清理

`GET /api/admin/maintenance/retention` · 管理员 · `ApiResponse<RetentionOverviewVO>`

```json
{
  "enabled": true,
  "schedule": "0 30 3 * * *",
  "nextRunAt": "2026-12-16T03:30:00",
  "archiveDir": "archive/retention",
  "batchSize": 1000,
  "maxRowsPerRun": 100000,
  "tables": [
    {
      "table": "OPERATION_LOG",
      "tableName": "operation_log",
      "label": "操作日志",
      "timeColumn": "created_at",
      "retentionDays": 180,
      "cutoff": "2026-06-17T10:00:00",
      "pendingCount": 0,
      "autoSelected": true
    }
  ],
  "manualTables": [
    {
      "table": "CUSTOMER_ONLINE_SESSION",
      "tableName": "customer_online_session",
      "label": "客户在线会话",
      "timeColumn": "last_heartbeat_at",
      "retentionDays": 30,
      "cutoff": "2026-11-15T10:00:00",
      "pendingCount": 0,
      "autoSelected": false
    }
  ]
}
```

自动清理表（`tables`）与手动可选表（`manualTables`）及默认保留天数（保留天数均可在维护页修改并通过 `PUT /api/admin/maintenance/retention/days` 持久化；初始值来自 `app.retention.*`）：

| `table` | 物理表 | 时间列 | 默认保留 | 自动清理 |
| --- | --- | --- | --- | --- |
| `OPERATION_LOG` | `operation_log` | `created_at` | 180 天 | 是（可勾选，默认选中） |
| `AI_CALL_LOG` | `ai_call_log` | `created_at` | 180 天 | 是（可勾选，默认选中） |
| `RECOMMENDATION_LOG` | `recommendation_log` | `created_at` | 90 天 | 是（可勾选，默认选中） |
| `CUSTOMER_ACTIVITY_EVENT` | `customer_activity_event` | `created_at` | 90 天 | 是（可勾选，默认选中） |
| `CUSTOMER_ONLINE_SESSION` | `customer_online_session` | `last_heartbeat_at` | 30 天 | 是（可勾选，默认未选中） |
| `COUPON_DISTRIBUTION` | `coupon_distribution` | `created_at` | 180 天 | 是（可勾选，默认未选中） |
| `STAFF_MENU_OPERATION_LOG` | `operation_log`（`request_uri LIKE '/api/admin/staff-menu%'`） | `created_at` | 180 天 | 是（可勾选，默认未选中） |

> 全部 7 张表都支持自动归档清理，也可通过手动清理接口按截止时间归档并删除；`tables` 返回全部 7 张自动清理表，`manualTables` 也返回全部 7 张可手动清理的表。`pendingCount` 为按该表当前 `cutoff` 统计的待清理条数，维护页自动清理表列表中的“待清理”列直接展示该值。
> `STAFF_MENU_OPERATION_LOG` 是 `operation_log` 的过滤视图，仅统计 `/api/admin/staff-menu` 前缀（店员菜单权限与角色模板操作）的记录，归档目录与文件名使用 `staff_menu_operation_log`；通用 `OPERATION_LOG` 仍包含这些记录，两类清理可独立执行，先执行的一方删除后另一方自动减少。
> 自动清理表由 `retention_setting.auto_tables` 的已选集合决定，默认只选中前 4 张；`tables[].autoSelected` 表示该表是否参与定时清理。全部取消勾选时 `nextRunAt` 为 `null` 且调度器不执行，但手动清理仍可用。
> `enabled` 为 `retention_setting.auto_cleanup_enabled` 开关状态（默认开启）；关闭时 `nextRunAt` 为 `null`、调度器取消后续自动执行，但周期、保留天数、自动表选择与手动清理仍可用。实际调度/执行还受 `app.retention.enabled` 总开关约束。

`PUT /api/admin/maintenance/retention/schedule` · 管理员 · `RetentionScheduleRequest`

```json
{
  "schedule": "0 30 3 * * *"
}
```

`schedule` 为 Spring 6 段 Cron 表达式（秒 分 时 日 月 周），时区固定为 `Asia/Shanghai`，最长 64 个字符；保存后写入 `retention_setting` 单例表并立即按新周期重新调度，无需重启服务。返回最新的 `RetentionOverviewVO`（含重新计算的 `nextRunAt`）。表达式不合法或没有下一次执行时间返回 `400/9708`。

`PUT /api/admin/maintenance/retention/days` · 管理员 · `RetentionDaysRequest`

```json
{
  "days": {
    "OPERATION_LOG": 180,
    "STAFF_MENU_OPERATION_LOG": 180,
    "AI_CALL_LOG": 180,
    "RECOMMENDATION_LOG": 90,
    "CUSTOMER_ACTIVITY_EVENT": 90,
    "CUSTOMER_ONLINE_SESSION": 30,
    "COUPON_DISTRIBUTION": 180
  }
}
```

`days` 为 `table` 枚举名到保留天数的映射，必须包含全部 7 张自动清理表且每项为 1–3650 的整数；保存后写入 `retention_setting`（含 `staff_menu_operation_log_days`/`customer_online_session_days`/`coupon_distribution_days`）并返回最新 `RetentionOverviewVO`（各表 `cutoff` 按新的保留天数重新计算）。未知表返回 `400/9703`；缺少自动清理表或天数超出范围返回 `400/9709`。

`PUT /api/admin/maintenance/retention/enabled` · 管理员 · `RetentionEnabledRequest`

```json
{
  "enabled": false
}
```

`enabled` 必填；保存 `retention_setting.auto_cleanup_enabled` 后立即刷新调度器并返回最新 `RetentionOverviewVO`。关闭时取消已调度的定时任务，`nextRunAt` 返回 `null`，保留的周期与保留天数不变，重新开启后按当前周期恢复；手动预览/归档清理不受影响。

`PUT /api/admin/maintenance/retention/auto-tables` · 管理员 · `RetentionAutoTablesRequest`

```json
{
  "tables": ["OPERATION_LOG", "RECOMMENDATION_LOG"]
}
```

`tables` 必填，可传空数组表示不选择任何自动清理表；接受全部 7 张表（`OPERATION_LOG`、`AI_CALL_LOG`、`RECOMMENDATION_LOG`、`CUSTOMER_ACTIVITY_EVENT`、`CUSTOMER_ONLINE_SESSION`、`COUPON_DISTRIBUTION`、`STAFF_MENU_OPERATION_LOG`），服务端按固定枚举顺序持久化到 `retention_setting.auto_tables`。未知表返回 `400/9703`。保存后立即刷新调度器并返回最新 `RetentionOverviewVO`；空选择时 `nextRunAt=null`，定时清理不执行，但总开关、周期和保留天数保持不变。

`GET /api/admin/maintenance/retention/preview?table=OPERATION_LOG&before=2026-06-01T00:00:00` · 管理员

返回 `RetentionPreviewVO`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `table` | string | 枚举名 |
| `label` | string | 中文表名 |
| `before` | datetime | 截止时间 |
| `count` | number | 待清理条数 |
| `maxRowsPerRun` | number | 单次上限 |
| `allowed` | boolean | 是否未超过上限 |

`POST /api/admin/maintenance/retention/run` · 管理员 · `RetentionRunRequest`

```json
{
  "table": "OPERATION_LOG",
  "before": "2026-06-01T00:00:00"
}
```

返回 `RetentionRunVO`：`table`、`label`、`before`、`archived`、`deleted`、`fileName`、`durationMs`。处理流程：

1. 校验白名单表与截止时间；`table` 可传枚举名或物理表名，其他值返回 `400/9703`。
2. `before` 不能晚于当前时间，否则返回 `400/9707`；待清理数超过单次上限返回 `400/9704`。
3. 先把命中的全部列写入归档 CSV，写入前对敏感列脱敏（`request_params` 按结构化 JSON；`error_message`/`error`/`fallback_reason` 掩码内嵌手机号/邮箱；`session_id`/`session_key`/`token` 整体替换为 `******`），再按 ID 每批（默认 1000 条）删除；归档与删除在同一事务内，归档失败返回 `500/9705` 且不删除任何数据。归档文件本身不保存原始敏感值。
4. `COUPON_DISTRIBUTION` 只归档 `coupon_distribution` 发放记录，删除时依次删除该批次中状态为 `UNCLAIMED` 的 `user_coupon_product`、同状态 `user_coupon`、`coupon_distribution_user`，最后删除 `coupon_distribution`；已领取/已使用的用户券保留，并允许保留其历史 `distribution_id` 快照。
5. `STAFF_MENU_OPERATION_LOG` 只归档并删除 `operation_log` 中 `request_uri` 以 `/api/admin/staff-menu` 开头的记录，归档目录为 `archive/retention/staff_menu_operation_log/`；其他操作日志不受影响。
6. 定时任务默认每天 `03:30`（`Asia/Shanghai`）执行，周期优先读取 `retention_setting.cleanup_cron`（初始值来自 `app.retention.cron`），可通过 `PUT /api/admin/maintenance/retention/schedule` 在线调整；同时受 `app.retention.enabled`、`retention_setting.auto_cleanup_enabled`（`PUT /api/admin/maintenance/retention/enabled`）和 `retention_setting.auto_tables`（`PUT /api/admin/maintenance/retention/auto-tables`）控制，任一关闭或未选择任何自动表都不会调度/执行自动清理，但手动清理仍可用；与手动清理共用单实例运行锁，冲突时手动接口返回 `409/9702`，定时任务跳过本轮。
7. 定时任务仅逐表处理 `auto_tables` 中已勾选的自动清理表（7 张表均可勾选，默认前 4 张），保留天数优先读取 `retention_setting` 中保存的 `operation_log_days`/`staff_menu_operation_log_days`/`ai_call_log_days`/`recommendation_log_days`/`customer_activity_days`/`customer_online_session_days`/`coupon_distribution_days`（初始值来自 `app.retention.*`），可通过 `PUT /api/admin/maintenance/retention/days` 在线调整；单表失败只记录日志并跳过该表；每张表单次最多处理 `app.retention.max-rows-per-run` 条，剩余数据留到下一次执行。
8. 归档文件默认写到进程工作目录下的 `archive/retention/<archiveName>/`，文件名前缀为 `<archiveName>`（普通表等于物理表名，`STAFF_MENU_OPERATION_LOG` 为 `staff_menu_operation_log`）；本地开发从 `backend/` 启动即 `backend/archive/retention/...`，该目录已加入 `.gitignore`。

`GET /api/admin/maintenance/archives` · 管理员 · `ApiResponse<RetentionArchiveVO[]>`

返回最多 200 个归档文件，按修改时间倒序：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `table` | string | 表枚举名 |
| `tableLabel` | string | 中文表名 |
| `fileName` | string | CSV 文件名 |
| `sizeBytes` | number | 文件大小 |
| `modifiedAt` | datetime | 生成/修改时间 |

`GET /api/admin/maintenance/archives/{table}/{fileName}` · 管理员 · `text/csv` 文件流

`fileName` 不能包含 `/` 或 `\`，服务端会规范化路径并确认文件位于对应归档目录内，否则返回 `404`。归档下载同样通过 `Content-Disposition` 返回文件名。

维护相关错误码：

| 错误码 | HTTP | 说明 |
| --- | --- | --- |
| `EXPORT_TOO_LARGE` / `9701` | 400 | 导出结果超过 50000 行 |
| `RETENTION_RUNNING` / `9702` | 409 | 已有清理任务在运行 |
| `RETENTION_TABLE_INVALID` / `9703` | 400 | 表不在清理白名单，或自动表选择包含未知表 |
| `RETENTION_LIMIT_EXCEEDED` / `9704` | 400 | 待清理条数超过单次上限 |
| `RETENTION_ARCHIVE_FAILED` / `9705` | 500 | 归档失败，已回滚且未删除数据 |
| `EXPORT_FAILED` / `9706` | 500 | 导出写入失败 |
| `RETENTION_CUTOFF_INVALID` / `9707` | 400 | 截止时间晚于当前时间 |
| `RETENTION_SCHEDULE_INVALID` / `9708` | 400 | 自动清理周期表达式不合法 |
| `RETENTION_DAYS_INVALID` / `9709` | 400 | 保留天数不在 1–3650 天或缺少自动表 |

### 13.16 用户反馈

登录用户（`CUSTOMER`/`STAFF`/`ADMIN`）可提交反馈，管理员在“用户反馈”页面查看、标记处理或删除。

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| POST | `/api/feedback` | 登录 | `FeedbackCreateRequest` | `ApiResponse<FeedbackVO>` |
| GET | `/api/admin/feedback` | 管理员 | `page`、`size`、`keyword`、`status` | `ApiResponse<PageResult<FeedbackVO>>` |
| PUT | `/api/admin/feedback/{id}/status` | 管理员 | `FeedbackStatusRequest` | `ApiResponse<FeedbackVO>` |
| DELETE | `/api/admin/feedback/{id}` | 管理员 | 无 | `ApiResponse<Void>` |

`FeedbackCreateRequest`：

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `content` | string | 是 | 1–1000 字符，保存时去除首尾空白 |
| `contact` | string | 否 | ≤100 字符，空白时保存为 `null` |

`FeedbackStatusRequest`：`{ "status": "PENDING" }` 或 `{ "status": "HANDLED" }`。标记为 `HANDLED` 时记录操作管理员和 `handledAt`；恢复为 `PENDING` 时清空处理人/处理时间。`POST /api/feedback` 会快照当前用户的 `userId`、`username`、`nickname`、`role`。

`FeedbackVO` 返回 `id/userId/username/nickname/role/content/contact/status/handledBy/handledByName/handledAt/createdAt/updatedAt`。`keyword` 模糊匹配用户名、昵称、反馈内容和联系方式；`status` 省略或为空时返回全部状态。列表按 `createdAt`、`id` 倒序，`size` 最大 100，默认每页 10 条。

相关错误码：`9710`（`FEEDBACK_NOT_FOUND`，404）反馈不存在；`9711`（`FEEDBACK_STATUS_INVALID`，400）状态不是 `PENDING`/`HANDLED` 或缺少状态。

### 13.17 店员菜单权限与角色模板

店员端菜单由管理员按账号配置，接口统一受 `ADMIN` 角色保护。菜单开关与范围同时决定前端可见入口和后端接口校验。

| 方法 | 路径 | 权限 | 请求 | 响应 |
| --- | --- | --- | --- | --- |
| GET | `/api/admin/staff-menus` | 管理员 | 无 | `ApiResponse<StaffMenuUserVO[]>` |
| GET | `/api/admin/staff-menus/{userId}` | 管理员 | 无 | `ApiResponse<StaffMenuUserVO>` |
| PUT | `/api/admin/staff-menus/{userId}` | 管理员 | `StaffMenuConfigRequest` | `ApiResponse<StaffMenuUserVO>` |
| GET | `/api/admin/staff-menu-templates` | 管理员 | 无 | `ApiResponse<StaffMenuTemplateVO[]>` |
| POST | `/api/admin/staff-menu-templates` | 管理员 | `StaffMenuTemplateSaveRequest` | `ApiResponse<StaffMenuTemplateVO>` |
| PUT | `/api/admin/staff-menu-templates/{id}` | 管理员 | `StaffMenuTemplateSaveRequest` | `ApiResponse<StaffMenuTemplateVO>` |
| DELETE | `/api/admin/staff-menu-templates/{id}` | 管理员 | 无 | `ApiResponse<Void>` |
| GET | `/api/staff/menus` | 店员/管理员 | 无 | `ApiResponse<StaffMenuVO[]>` |

菜单 key 共 11 个：`staff.products`（商品管理）、`staff.catalog`（花材包装）、`staff.tags`（标签维护）、`staff.metrics`（指标配置）、`staff.orders`（履约工作台）、`staff.inventory`（库存管理）、`staff.service`（客服接待）、`staff.insights`（客户洞察）、`staff.coupons`（优惠券发放）、`staff.store`（我的门店）、`staff.ai`（AI 履约助手）。

范围与操作权限：

| 范围 | 可用动作 |
| --- | --- |
| `READ_ONLY` | `VIEW` |
| `MAINTAIN` | `VIEW`、`CREATE`、`UPDATE`（支持的动作还包含 `EXECUTE`，如客服接待回复） |
| `FULL` | `VIEW`、`CREATE`、`UPDATE`、`DELETE`、`EXECUTE` |

`StaffMenuConfigItem` 为 `{ key, enabled, scope }`；`StaffMenuConfigRequest` 为 `{ menus: StaffMenuConfigItem[] }`，`menus` 不能为空。未知 key、非法 scope 或重复 key 返回 `400`；目标用户不是 `STAFF` 返回 `400`。`staff.store` 与 `staff.ai` 为必选菜单，始终启用且分别固定为 `READ_ONLY`、`FULL`。未单独配置的店员默认使用各菜单默认范围：`staff.insights`/`staff.store` 为 `READ_ONLY`，其他菜单默认 `MAINTAIN`（`staff.coupons` 默认 `FULL`）；范围超过菜单最大范围时会被收敛。店员调用超出当前菜单开关或动作范围的接口时：菜单被关闭返回 `403/9601`，动作未授权返回 `403/9602`；`ADMIN` 不受菜单配置限制。`StaffMenuVO` 返回 `key/label/description/path/group/scope/scopeLabel/defaultScope/maxScope/enabled/required/actions/availableActions`，`GET /api/staff/menus` 返回当前登录账号生效的菜单列表。保存店员菜单配置会写入操作日志（含开关/范围变更摘要）。

`StaffMenuTemplateSaveRequest`：`{ name, description?, icon, tone, menus }`。`name` 必填、最长 30 字符且不可重名（重复返回 `409/9604`）；`description` 最长 200 字符；`icon` 取值为 `shield`/`flower`/`headset`/`truck`/`package`/`leaf`/`tags`/`sliders`/`clipboard`/`chart`/`ticket`/`sparkles`/`store`/`users`；`tone` 取值为 `sage`/`sand`/`lavender`/`rose`/`blue`。模板保存时会补齐全部 11 个菜单项并规范必选菜单/默认范围；模板不存在返回 `404/9603`，非法图标或色调返回 `400`。

`staff.ai` 是必选菜单且固定为 `FULL`，其下 9 个接口还会校验具体动作：`POST /api/staff/ai/chat` 需要 `EXECUTE`；`GET /api/staff/ai/prompt-tags`、`GET /api/staff/ai/conversations`、`GET /api/staff/ai/conversations/{id}` 需要 `VIEW`；`POST /api/staff/ai/conversations` 需要 `CREATE`；`PUT /api/staff/ai/conversations/{id}` 与 `POST /api/staff/ai/conversations/batch-pin` 需要 `UPDATE`；`DELETE /api/staff/ai/conversations/{id}` 与 `POST /api/staff/ai/conversations/batch-delete` 需要 `DELETE`。未启用 `staff.ai` 返回 `403/9601`，动作未授权返回 `403/9602`（`ADMIN` 不受限）。

## 14. 前端对接流程

### 14.1 访客浏览

1. `GET /api/dict/options` 获取筛选/表单字典。
2. `GET /api/products` 查询商品，或 `GET /api/products/hot` 获取热销。
3. `GET /api/products/{id}` 查看详情。
4. `GET /api/recommendations?scene=home` 获取首页推荐，商品详情用 `scene=product&productId={id}` 获取相似商品；不登录时 `coldStart=true`。
5. 使用 AI 挑花顾问时，访客先调用 `POST /api/ai/session` 获取 `sessionId`，再调用 `POST /api/ai/chat`，并在请求头携带 `X-Session-Id: <sessionId>`（登录用户可直接用 JWT，不携带该头）；前端按 SSE 事件增量渲染 `delta`，花店相关回答展示 `products`，管理员/店员额外按权限处理 `citations`/`usage`，非花店回答不展示商品/引用/追问卡片。
6. `GET /api/reviews/products/{productId}` 查看公开评价。

### 14.2 登录与个人中心

1. 注册：先 `POST /api/auth/email-code`（`scene=REGISTER`）获取邮箱验证码，再 `POST /api/auth/register` 提交 `email` 与 `emailCode`。
2. 登录：`POST /api/auth/login`，保存 `data.token`；也可以先发送 `scene=LOGIN` 验证码，再调用 `POST /api/auth/login/email` 使用邮箱验证码登录。
3. 后续请求加 `Authorization: Bearer <token>`。
4. 进入个人中心前可调用 `GET /api/auth/me` 获取最新用户信息。
5. 退出时调用 `POST /api/auth/logout`，然后清理本地 token。

### 14.3 购物车到支付

1. `POST /api/cart/items` 加购。
2. `GET /api/cart` 查看购物车，检查 `available`。
3. `PUT /api/cart/items/{id}` 修改数量，`DELETE` 删除。
4. `GET /api/stores` 获取启用店铺；前端默认选默认地址并按直线距离自动选最近门店，切换地址时重新选最近门店；结算时传 `storeId` 与收货地址，由后端计算同城配送/快递。无启用门店时 `POST /api/orders` 返回 `409/9103`；显式 `storeId` 不存在返回 `404/9101`、已停用返回 `409/9102`。
5. `POST /api/orders` 创建订单；不传 `cartItemIds` 表示全部结算；立即购买传 `buyNow` 单项，不读写购物车。
6. `POST /api/payments/orders/{orderId}` 获取 `paymentNo`。
7. `POST /api/payments/{paymentNo}/mock-callback` 模拟支付成功。
8. 支付成功后刷新订单详情。

### 14.4 收货、评价与售后

1. 店员 `POST /api/staff/orders/{id}/accept` 接单。
2. 接单店员依次推送 `PREPARING`、`DELIVERING`、`SIGNED`；`SIGNED` 后订单完成，管理员可代其他店员推进。快递订单推进到 `DELIVERING` 时需同时提交 `trackingNo`。
3. 用户 `GET /api/orders/{id}/fulfillments` 查看履约轨迹。
4. 订单 `COMPLETED` 后，用户 `POST /api/reviews` 提交评价。
5. 订单 `COMPLETED` 后，用户可 `POST /api/orders/{id}/after-sale` 申请售后；此时订单变为 `AFTER_SALE`。
6. 店员 `POST /api/staff/orders/{id}/after-sale` 处理售后。
7. 已支付且店员尚未接单时，用户可在「我的订单」或订单详情调用 `POST /api/orders/{id}/quick-refund` 自助快速退款，无需人工审核，优惠券自动退回；接单后不可快速退款（`409/4002`）。

### 14.5 客服咨询

1. 商品详情或订单页打开客服弹窗时，先调用 `POST /api/service/context` 发送 `PRODUCT`/`ORDER` 上下文。
2. 随后轮询 `GET /api/service/conversation` 获取会话和消息。
3. 用户输入调用 `POST /api/service/messages`，发送成功后用响应刷新本地消息。
4. 店员在 `/staff/service` 轮询 `GET /api/staff/service/conversations`，点击会话先 `POST .../lock`，打开期间每 60 秒 `POST .../heartbeat`，离开时 `DELETE .../lock`。
5. `lock` 返回 `409/9202` 时，前端改用 `GET .../view` 只读查看；管理员可调用 `POST .../takeover` 强制接管。
6. 店员回复调用 `POST /api/staff/service/conversations/{id}/messages`；收到 `409/9202` 表示其他店员正在接待，收到 `409/9203` 表示锁已失效，应结束当前会话。
7. 用户在 `/messages` 清除记录时调用 `DELETE /api/service/conversation`；接口删除该会话全部消息、清零未读并释放客服锁，会话行保留供后续复用。

### 14.6 建议的角色菜单

| 角色 | 菜单 |
| --- | --- |
| 访客 | 首页、商品列表、商品详情、推荐、评价浏览、登录、注册 |
| `CUSTOMER` | 首页、商品、推荐、收藏、购物车、我的优惠券、我的订单、支付、我的评价、售后、客服咨询 |
| `STAFF` | 订单履约（仅本店）、订单详情、库存调整、库存记录、优惠券发放、客户洞察、售后处理、客服接待 |
| `ADMIN` | 用户管理、商品管理、标签管理、指标配置、店铺管理、优惠券管理、我的优惠券、评价管理、操作日志、场景权重/日志/评估/统计、经营统计、客服接待 |

## 15. 数据结构（TypeScript 参考）

> 以下类型可直接用于前端接口定义。由于后端会省略 `null` 字段，可空字段均标记为可选。

### 15.1 通用类型与枚举

```ts
export interface ApiResponse<T> {
  code: number;
  message: string;
  data?: T;
  timestamp: number;
}

export interface PageResult<T> {
  records: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export type UserRole = 'CUSTOMER' | 'STAFF' | 'ADMIN';
export type UserStatus = 'ENABLED' | 'DISABLED';
export type ProductStatus = 'ON_SALE' | 'OFF_SHELF';
export type SeasonSuitability = 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER' | 'ALL';
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'FULFILLING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'AFTER_SALE'
  | 'REFUNDED';
export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';
export type FulfillmentNode = 'ACCEPTED' | 'PREPARING' | 'DELIVERING' | 'SIGNED';
export type DeliveryType = 'DELIVERY' | 'EXPRESS';
export type ReviewStatus = 'VISIBLE' | 'HIDDEN';
export type InventoryChangeType =
  | 'STOCK_IN'
  | 'ORDER_DEDUCT'
  | 'ORDER_CANCEL'
  | 'MANUAL_ADJUST'
  | 'AFTER_SALE_RESTORE';
```

### 15.2 用户与认证

```ts
export interface UserVO {
  id: number;
  username: string;
  nickname?: string;
  phone?: string;
  email?: string;
  avatarUrl?: string;
  role: UserRole;
  roleLabel: string;
  status: UserStatus;
  statusLabel: string;
  storeId?: number;
  storeName?: string;
  createdAt: string;
}

export interface LoginResponse {
  token: string;
  tokenType: string;
  expiresIn: number;
  user: UserVO;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  password: string;
  nickname?: string;
  phone?: string;
  email?: string;
}

export interface UpdateProfileRequest {
  nickname?: string;
  phone?: string;
  email?: string;
  emailCode?: string;
  avatarUrl?: string;
}

export type ImageCategory = 'avatar' | 'product' | 'background';

export interface FileUploadVO {
  url: string;
  objectName: string;
  originalName?: string;
  contentType: string;
  size: number;
}

export interface ChangePasswordRequest {
  oldPassword?: string;
  emailCode?: string;
  newPassword: string;
}

export interface AdminUserCreateRequest {
  username: string;
  password: string;
  nickname?: string;
  phone?: string;
  email?: string;
  role: UserRole;
  storeId?: number;
}

export interface AdminUserUpdateRequest {
  nickname?: string;
  phone?: string;
  email?: string;
  role?: UserRole;
  status?: UserStatus;
  storeId?: number;
}

export interface ResetPasswordRequest {
  newPassword: string;
}
```

### 15.3 商品、字典与购物车

```ts
export interface OptionItem {
  value: string;
  label: string;
}

export interface DictOptions {
  categories: string[];
  homeCategories: string[];
  homeOccasions: string[];
  occasions: string[];
  festivals: string[];
  flowerMeanings: string[];
  tagMaxCounts: { occasions: number; festivals: number; flowerMeanings: number };
  priceBands: string[];
  seasons: OptionItem[];
  roles: OptionItem[];
  orderStatuses: OptionItem[];
  paymentStatuses: OptionItem[];
  reviewStatuses: OptionItem[];
  fulfillmentNodes: OptionItem[];
  inventoryChangeTypes: OptionItem[];
}

export type TagType = 'CATEGORY' | 'OCCASION' | 'FESTIVAL' | 'MEANING';

export interface TagOptionVO {
  id: number;
  name: string;
  homeVisible: boolean;
  homeSortOrder: number;
}

export interface TagOverview {
  categories: TagOptionVO[];
  occasions: TagOptionVO[];
  festivals: TagOptionVO[];
  flowerMeanings: TagOptionVO[];
  maxCounts: { occasions: number; festivals: number; flowerMeanings: number };
}

export interface ProductVO {
  id: number;
  name: string;
  category: string;
  flowerMeaning?: string;
  occasionTags?: string;
  festivalTags?: string;
  price: number;
  originalPrice?: number;
  stock: number;
  imageUrl?: string;
  description?: string;
  giftAccessories?: string;
  careGuide?: string;
  seasonSuitability: SeasonSuitability;
  seasonLabel: string;
  priceBand: string;
  salesCount: number;
  ratingAvg: number;
  ratingCount: number;
  status: ProductStatus;
  statusLabel: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ProductQuery {
  page?: number;
  size?: number;
  keyword?: string;
  category?: string;
  occasion?: string;
  festival?: string;
  season?: SeasonSuitability;
  status?: ProductStatus;
  stockLevel?: 'ALL' | 'OVERSTOCK' | 'SUFFICIENT' | 'LOW';
  minPrice?: number;
  maxPrice?: number;
  sort?: 'recommend' | 'sales_desc' | 'price_asc' | 'price_desc' | 'newest' | 'rating_desc' | 'stock_asc' | 'stock_desc';
}

export interface ProductSaveRequest {
  name: string;
  category: string;
  flowerMeaning?: string;
  occasionTags?: string;
  festivalTags?: string;
  price: number;
  originalPrice?: number;
  stock: number;
  imageUrl?: string;
  description?: string;
  giftAccessories?: string;
  careGuide?: string;
  seasonSuitability: SeasonSuitability;
  status?: ProductStatus;
}

export interface CartItemVO {
  id: number;
  productId: number;
  productName: string;
  productImage?: string;
  price: number;
  quantity: number;
  subtotal: number;
  stock: number;
  status: ProductStatus;
  statusLabel: string;
  available: boolean;
}

export interface CartAddRequest {
  productId: number;
  quantity: number;
}

export interface CartUpdateRequest {
  quantity: number;
}
```

### 15.4 订单、支付与履约

```ts
export interface OrderItemVO {
  id: number;
  productId: number;
  productName: string;
  productImage?: string;
  category: string;
  specId?: number;
  specName?: string;
  wrapId?: number;
  wrapName?: string;
  flowerSummary?: string;
  giftAccessories?: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  reviewed: boolean;
}

export interface OrderVO {
  id: number;
  orderNo: string;
  userId: number;
  buyerUsername?: string;
  buyerNickname?: string;
  buyerPhone?: string;
  totalAmount: number;
  payAmount: number;
  status: OrderStatus;
  statusLabel: string;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  receiverLongitude?: number;
  receiverLatitude?: number;
  storeId?: number;
  storeName?: string;
  storeAddress?: string;
  storeLongitude?: number;
  storeLatitude?: number;
  deliveryType?: DeliveryType;
  deliveryTypeLabel?: string;
  deliveryDistanceKm?: number;
  deliveryAt?: string;
  trackingNo?: string;
  remark?: string;
  cancelReason?: string;
  afterSaleReason?: string;
  paymentExpireAt?: string;
  paidAt?: string;
  completedAt?: string;
  createdAt: string;
  items: OrderItemVO[];
}

export interface AddressVO {
  id: number;
  receiverName: string;
  receiverPhone: string;
  label: string;
  province?: string;
  city?: string;
  district?: string;
  detailAddress: string;
  formattedAddress?: string;
  fullAddress: string;
  longitude?: number;
  latitude?: number;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddressSaveRequest {
  receiverName: string;
  receiverPhone: string;
  label?: string;
  province?: string;
  city?: string;
  district?: string;
  detailAddress: string;
  formattedAddress?: string;
  longitude?: number;
  latitude?: number;
  isDefault?: boolean;
}

export interface BuyNowItemRequest {
  productId: number;
  quantity: number;
  specId?: number;
  wrapId?: number;
}

export interface CreateOrderRequest {
  cartItemIds?: number[];
  buyNow?: BuyNowItemRequest;
  addressId?: number;
  storeId?: number;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  receiverLongitude?: number;
  receiverLatitude?: number;
  remark?: string;
  greetingCard?: string;
  deliveryAt?: string;
}

export interface CancelOrderRequest {
  reason?: string;
}

export interface QuickRefundRequest {
  reason?: string;
}

export interface AfterSaleRequest {
  reason: string;
}

export interface AfterSaleHandleRequest {
  approved: boolean;
  remark?: string;
}

export interface PaymentVO {
  id: number;
  paymentNo: string;
  orderId: number;
  orderNo: string;
  amount: number;
  channel: string;
  status: PaymentStatus;
  statusLabel: string;
  paidAt?: string;
  createdAt: string;
}

export interface FulfillmentVO {
  id: number;
  orderId: number;
  orderNo: string;
  node: FulfillmentNode;
  nodeLabel: string;
  operatorName: string;
  remark?: string;
  createdAt: string;
}

export interface FulfillmentRequest {
  node: FulfillmentNode;
  remark?: string;
  trackingNo?: string;
}

export interface StoreVO {
  id: number;
  name: string;
  phone?: string;
  province?: string;
  city?: string;
  district?: string;
  detailAddress: string;
  fullAddress?: string;
  longitude: number;
  latitude: number;
  deliveryRadiusKm: number;
  enabled: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoreSaveRequest {
  name: string;
  phone: string;
  province?: string;
  city?: string;
  district?: string;
  detailAddress: string;
  formattedAddress?: string;
  longitude: number;
  latitude: number;
  deliveryRadiusKm?: number;
  enabled?: number;
  sortOrder?: number;
}
```

### 15.5 评价、库存与日志

```ts
export interface ReviewCreateRequest {
  orderItemId: number;
  rating: number;
  content?: string;
}

export interface ReviewReplyRequest {
  reply: string;
}

export interface ReviewVO {
  id: number;
  orderId: number;
  orderItemId: number;
  productId: number;
  productName?: string;
  userId: number;
  nickname?: string;
  rating: number;
  content?: string;
  reply?: string;
  status: ReviewStatus;
  statusLabel: string;
  createdAt: string;
}

export interface StockAdjustRequest {
  delta: number;
  remark?: string;
}

export interface InventoryRecord {
  id: number;
  productId: number;
  productName: string;
  changeType: InventoryChangeType;
  changeQuantity: number;
  stockBefore: number;
  stockAfter: number;
  orderNo?: string;
  operatorId?: number;
  operatorName: string;
  remark?: string;
  createdAt: string;
}

export interface OperationLog {
  id: number;
  userId?: number;
  username: string;
  module: string;
  operation: string;
  method: string;
  requestUri: string;
  requestMethod: string;
  requestParams?: string;
  success: number;
  errorMessage?: string;
  ip: string;
  durationMs: number;
  createdAt: string;
}
```

### 15.6 推荐

```ts
export type RecommendationScene = 'home' | 'catalog' | 'recommendations' | 'product';

export type RecommendationMode =
  | 'PERSONALIZED'
  | 'CONTEXT_COLD_START'
  | 'SEED_SIMILAR'
  | 'CATALOG_POPULAR';

export interface RecommendationQueryParams {
  limit?: number;
  festival?: string;
  season?: SeasonSuitability;
  scene?: RecommendationScene;
  productId?: number;
}

export interface RecommendationWeightsVO {
  contentWeight: number;
  popularityWeight: number;
  festivalWeight: number;
  ratingWeight: number;
  updatedBy?: number;
  updatedByName?: string;
  updatedAt?: string;
}

export interface RecommendationWeightRequest {
  contentWeight: number;
  popularityWeight: number;
  festivalWeight: number;
  ratingWeight: number;
}

export interface RecommendationSceneWeightRequest extends RecommendationWeightRequest {
  scene: RecommendationScene;
  enabled?: boolean;
}

export interface RecommendationSceneWeightsRequest {
  scenes: RecommendationSceneWeightRequest[];
}

export interface RecommendationSceneWeightVO extends RecommendationWeightRequest {
  scene: RecommendationScene;
  sceneLabel: string;
  maxPerCategory: number;
  seedRequired: boolean;
  enabled: boolean;
  updatedBy?: number;
  updatedByName?: string;
  updatedAt?: string;
}

export interface RecommendationItemVO {
  productId: number;
  name: string;
  imageUrl?: string;
  category: string;
  price: number;
  originalPrice?: number;
  priceBand: string;
  occasionTags: string[];
  festivalTags: string[];
  seasonLabel?: string;
  salesCount: number;
  ratingAvg: number;
  ratingCount: number;
  score: number;
  contentSimilarity: number;
  popularityScore: number;
  festivalSeasonScore: number;
  ratingScore: number;
  reason: string;
  matchedTags: string[];
}

export interface RecommendationResponse {
  strategy: string;
  coldStart: boolean;
  season: SeasonSuitability;
  seasonLabel: string;
  festival?: string;
  scene: RecommendationScene;
  sceneLabel: string;
  seedProductId?: number;
  mode: RecommendationMode;
  generatedAt: string;
  weights: RecommendationWeightsVO;
  items: RecommendationItemVO[];
}

export interface RecommendationLogVO {
  id: number;
  userId?: number;
  userNickname?: string;
  scene: string;
  sceneLabel: string;
  festival?: string;
  season: SeasonSuitability;
  seasonLabel: string;
  coldStart: boolean;
  productIds: string;
  weightsJson?: string;
  detailJson?: string;
  createdAt: string;
}

export interface PersonaResult {
  name: string;
  description: string;
  coldStart: boolean;
  cases: number;
  itemCount: number;
  relevantCount: number;
  hitRate: number;
  precisionAt10: number;
  recallAt10: number;
  seedProductId?: number | null;
  sampleReason?: string;
  recommendedProducts: PersonaRecommendedProduct[];
}

export interface PersonaRecommendedProduct {
  id: number;
  name: string;
  relevant: boolean;
}

export interface RecommendationSceneEvaluation {
  scene: RecommendationScene;
  sceneLabel: string;
  maxPerCategory: number;
  seedRequired: boolean;
  cases: number;
  hitRate: number;
  precisionAt10: number;
  recallAt10: number;
  coverage: number;
  weights: RecommendationWeightsVO;
  personas: PersonaResult[];
}

export interface RecommendationEvaluationVO {
  generatedAt: string;
  totalProducts: number;
  scenes: RecommendationSceneEvaluation[];
}

export interface TopRecommendedProductVO {
  productId: string;
  recommendationCount: number;
}

export interface RecommendationStatsVO {
  totalRequests: number;
  distinctUsers: number;
  distinctRecommendedProducts: number;
  onSaleProducts: number;
  coverage: number;
  topRecommendedProductIds: string[];
  topRecommendedProducts: TopRecommendedProductVO[];
}
```

### 15.7 经营统计

```ts
export interface OverviewStatsVO {
  totalSales: number;
  todaySales: number;
  totalOrders: number;
  todayOrders: number;
  pendingFulfillment: number;
  lowStockProducts: number;
  overstockProducts: number;
  onSaleProducts: number;
  customerCount: number;
  totalReviews: number;
  averageRating: number;
}

export interface SalesTrendVO {
  date: string;
  amount: number;
  orderCount: number;
}

export interface CategorySalesVO {
  category: string;
  amount: number;
  quantity: number;
}

export interface OrderStatusVO {
  status: OrderStatus;
  statusLabel: string;
  count: number;
}

export interface TopProductVO {
  productId: number;
  productName: string;
  quantity: number;
  amount: number;
}

export interface StaffCompletionVO {
  staffId: number;
  staffName: string;
  completedOrders: number;
  selfSignedOrders: number;
  adminSignedOrders: number;
}
```

### 15.8 AI

```ts
export interface AiStatusVO {
  enabled: boolean;
  available: boolean;
  chatEnabled: boolean;
  merchantEnabled: boolean;
  anonymousAllowed: boolean;
  message?: string;
}

export interface AiSessionVO {
  sessionId: string;
  expiresAt: string;
}

export interface AiChatRequest {
  message: string;
  scene?: string;
  conversationId?: number;
  sessionId?: string;
}

export interface AiMerchantChatRequest {
  message: string;
  conversationId?: number;
}

export type AiMessageStatus = 'COMPLETE' | 'ABORTED' | 'FAILED';

export interface AiWeightAdviceRequest {
  scene: RecommendationScene;
  days?: number;
}

export interface AiWeightAdviceVO {
  adviceId?: number;
  scene: string;
  currentWeights: Record<'content' | 'popularity' | 'festival' | 'rating', number>;
  suggestedWeights: Record<'content' | 'popularity' | 'festival' | 'rating', number>;
  reason: string;
  confidence: number;
  guardrails: string[];
  evidence: string[];
  windowStart?: string;
  windowEnd?: string;
  dataQuality?: 'HIGH' | 'MEDIUM' | 'LOW';
  signals?: Record<string, unknown>;
  degraded: boolean;
  fallbackReason?: string;
}

export interface KnowledgeDocumentRequest {
  title: string;
  category: string;
  assistantScopes: string[];
  content: string;
  source?: string;
  enabled?: boolean;
}

export interface AiKnowledgeDocument {
  id: number;
  title: string;
  category: string;
  assistantScopes: string[];
  content: string;
  source?: string;
  enabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AiMetricsDailyPoint {
  date: string;
  calls: number;
  fallback: number;
  failed: number;
  tokens: number;
  promptTokens: number;
  completionTokens: number;
  cost: number;
}

export interface AiMetricsHourlyPoint {
  hour: string;
  calls: number;
  fallback: number;
  failed: number;
  tokens: number;
  cost: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
}

export interface AiMetricsSceneCost {
  scene: string;
  calls: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cost: number;
}

export interface AiMetricsEndpointPoint {
  path: string;
  calls: number;
  failures: number;
  qps: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  lastStatus: string;
  lastCalledAt: string;
}

export interface AiMetricsVO {
  startDate: string;
  endDate: string;
  totalCalls: number;
  successCalls: number;
  fallbackCalls: number;
  failedCalls: number;
  successRate: number;
  fallbackRate: number;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
  estimatedCost: number;
  todayCost: number;
  monthCost: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  firstTokenP95Ms: number;
  qps: number;
  avgLatencyMs5m: number;
  p95LatencyMs5m: number;
  callsByScene: Record<string, number>;
  costByScene: Record<string, AiMetricsSceneCost>;
  degradedStages: Record<string, number>;
  daily: AiMetricsDailyPoint[];
  hourly: AiMetricsHourlyPoint[];
  endpoints: AiMetricsEndpointPoint[];
}

export interface AiCallLogVO {
  id: number;
  requestId: string;
  userId?: number;
  userRole?: string;
  scene: string;
  model?: string;
  status: string;
  degraded: boolean;
  degradedStage?: string;
  fallbackReason?: string;
  latencyMs?: number;
  firstTokenMs?: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCost?: number;
  requestChars?: number;
  responseChars?: number;
  sessionId?: string;
  errorCode?: number;
  createdAt: string;
}

export interface AiHealthVO {
  enabled: boolean;
  reachable: boolean;
  endpoint?: string;
  service?: string;
  status?: string;
  qdrantReady: boolean;
  llmReady: boolean;
  embeddingReady: boolean;
  degraded: boolean;
  message?: string;
}

export interface AiReindexVO {
  accepted: boolean;
  productCount: number;
  knowledgeCount: number;
  message?: string;
}

export type AiPromptTagCategory = 'SCENE' | 'AUDIENCE' | 'NEED' | 'PROMPT';
export type AiPromptTagScope = 'MALL' | 'FULFILLMENT' | 'MERCHANT';

export interface AiPromptTagBundleVO {
  scenes: string[];
  audiences: string[];
  needs: string[];
  prompts: string[];
}

export interface AiPromptTagVO {
  id: number;
  assistantScope: AiPromptTagScope;
  category: AiPromptTagCategory;
  word: string;
  sortOrder: number;
}

export interface AiPromptTagGenerateVO {
  words: string[];
  degraded: boolean;
  fallbackReason?: string;
  totalTokens?: number;
}
```

`AiChatRequest.sessionId` 已废弃且被服务端忽略，仅为兼容旧客户端保留；匿名调用请使用 `POST /api/ai/session` 获取 `AiSessionVO.sessionId`，并通过 `X-Session-Id` 请求头传递。`AiCallLogVO.fallbackReason` 与 `AiCallLogVO.sessionId` 返回的是已脱敏值；会话消息状态使用 `AiMessageStatus`，商家会话连接中断时可能为 `ABORTED` 且不生成标题。

### 15.9 客服

```ts
export type ServiceContextType = 'PRODUCT' | 'ORDER';
export type ServiceMessageType = 'TEXT' | 'PRODUCT' | 'ORDER';
export type ServiceSenderRole = 'CUSTOMER' | 'STAFF';

export interface ServiceProductContext {
  type: 'PRODUCT';
  productId: number;
  name: string;
  category?: string;
  imageUrl?: string;
  price?: number;
  originalPrice?: number;
  specName?: string;
  wrapName?: string;
  quantity: number;
}

export interface ServiceOrderContextItem {
  productId: number;
  productName: string;
  productImage?: string;
  specName?: string;
  wrapName?: string;
  quantity: number;
  subtotal: number;
}

export interface ServiceOrderContext {
  type: 'ORDER';
  orderId: number;
  orderNo: string;
  status: OrderStatus;
  statusLabel: string;
  payAmount: number;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  deliveryAt?: string;
  deliveryType?: 'DELIVERY' | 'EXPRESS';
  items: ServiceOrderContextItem[];
}

export type ServiceContext = ServiceProductContext | ServiceOrderContext;

export interface ServiceConversation {
  id: number;
  userId: number;
  userNickname: string;
  userUsername?: string;
  userPhone?: string;
  userAvatarUrl?: string;
  lastMessagePreview?: string;
  lastMessageAt?: string;
  lastSenderRole?: ServiceSenderRole;
  customerUnread: number;
  staffUnread: number;
  locked: boolean;
  lockedByMe: boolean;
  lockedByName?: string;
  lockedAt?: string;
  createdAt: string;
}

export interface ServiceMessage {
  id: number;
  conversationId: number;
  senderRole: ServiceSenderRole;
  senderName: string;
  messageType: ServiceMessageType;
  content: string;
  context?: ServiceContext;
  createdAt: string;
}

export interface ServiceConversationDetail {
  conversation: ServiceConversation;
  messages: ServiceMessage[];
}

export interface ServiceContextRequest {
  type: ServiceContextType;
  productId?: number;
  orderId?: number;
  specName?: string;
  wrapName?: string;
  quantity?: number;
}
```

## 16. 已知边界与前端注意事项

- 图片上传依赖 MinIO；未配置时上传接口返回 `503/8001`。商品历史相对地址仍可使用占位图或独立静态资源服务兜底。
- 地址簿已支持，但订单仍会保存收货信息快照；优惠券为固定金额、一单一券，没有积分、真实物流，支付只有模拟回调。
- 没有订单预览接口：前端可从购物车列表计算预计金额，但最终金额以下单响应为准。
- `RecommendationQuery.scene` 已参与场景权重、冷启动置信度、品类多样性和推荐理由；`scene=product` 还需传 `productId`，缺少时返回 `400/7003`。地点维度仍未建模。
- 公开商品列表的 `sort=recommend` 最多扫描 `app.recommendation.catalog-scan-limit`（默认 500）条候选，并按当前页写入 `catalog` 推荐日志；带 `keyword` 或显式排序时回退为普通排序且不写日志。
- 推荐接口允许匿名访问；需要个性化时必须携带有效 JWT。
- 商品标签在 `ProductVO`/`ProductSaveRequest` 中是逗号分隔字符串；在 `RecommendationItemVO` 中是数组，二者不要混用。
- 公开商品接口只返回在售商品；管理端商品接口才可看到下架商品。
- `POST /api/auth/register` 不返回 token，不等于完成登录。
- 订单支付成功后才会增加销量；取消/退款会回补库存并减少销量。
- 只允许已完成订单评价和申请售后。
- 售后申请后是 `AFTER_SALE`，只有店员同意后才变为 `REFUNDED`。
- `GET /api/payments/orders/{orderId}` 在没有支付记录时返回 200 且无 `data`，前端应处理空结果。
- 订单列表、详情、支付、售后等接口均按当前登录用户隔离，不能用其他用户 ID 直接访问。
- 本文档未列出 Springdoc 自动文档中的全部实现细节；调试时也可访问 `/doc.html`、`/swagger-ui.html` 或 `/v3/api-docs`。



# 花店管理系统前端开发提示词

## 项目概述

基于已有的后端 API（详见接口文档），开发一套完整的花店管理系统前端。系统包含三个视角：**访客/消费者端**、**店员端**、**管理员端**。

**核心视觉目标**：参考 Make Me Pulse 2019（2019.makemepulse.com）的交互式插画场景设计——整个网站不是由「导航栏 + 列表 + 卡片」组成，而是由 **一个个可交互的全屏插画场景** 组成。花园场景中的每一朵花、每一个物品、每一个角色都是 **真实可点击的功能入口**，悬浮时有生动的动画反馈，点击后场景变形展开进入对应功能。用户感觉自己在 **探索一座活的魔法花园**，而不是在操作一个网站。

------

## 技术栈要求

- **框架**：Vue 3 + Composition API + `<script setup>`
- **构建工具**：Vite
- **路由**：Vue Router 4
- **状态管理**：Pinia
- **HTTP 请求**：Axios（封装统一拦截器）
- **UI 组件库**：Element Plus（仅管理端表单/表格，消费者端完全自定义）
- **CSS**：SCSS + CSS Variables + CSS 3D Transforms
- **动画引擎**：GSAP 3（核心：ScrollTrigger + Flip + MorphSVG 插件）
- **交互**：`@vueuse/core`（useMouse、useScroll、useElementSize、useIntersectionObserver）
- **SVG 动画**：内联 SVG + GSAP 驱动 SVG 属性动画（路径变形、描边动画、颜色过渡）
- **图表**：ECharts 5（管理端统计）
- **类型**：TypeScript 全量类型定义
- **响应式**：桌面端优先，适配平板

------

## 设计哲学 —— 「可交互的魔法花园」

### 参考网站核心特征（2019.makemepulse.com）

| 特征     | Make Me Pulse 2019                           | 花店应用方式                               |
| -------- | -------------------------------------------- | ------------------------------------------ |
| 整体结构 | 全屏场景逐屏滚动，每屏是一个完整插画世界     | 每个主要功能是一个花园场景，滚动或点击切换 |
| 交互物品 | 场景中的人物、物体可悬浮高亮、点击触发动画   | 花园中的花朵、花篮、工具、角色都是功能按钮 |
| 视觉风格 | 2.5D 扁平插画，多层叠加，色彩鲜明            | 2.5D 花园插画，前景花朵/中景内容/远景天空  |
| 视差     | 滚动时各层以不同速度移动                     | 鼠标移动 + 滚动双重视差                    |
| 微交互   | 鼠标经过任何元素都有反馈（弹跳、发光、旋转） | 花朵摇曳、蝴蝶飞走、露珠滑落、花瓣飘散     |
| 过渡     | 场景间无缝 morph 过渡                        | 点击花朵→花朵放大展开成页面内容            |
| 粒子     | 场景中有浮动光点、星星                       | 花粉、萤火虫、飘落花瓣                     |
| 叙事     | 通过滚动讲故事                               | 通过探索花园了解花店                       |

### 核心创新：场景内物品即按钮（Interactive Scene Objects）

**这是整个项目最重要的创意。**

传统网站：导航栏 → 点击链接 → 跳转页面
我们的花园：**场景中的物品本身就是按钮**，点击物品直接进入对应功能

#### 首页花园场景中的可交互物品：

text



```
                    ☁️        ☁️
          🦋                    🦋
    ┌─────────────────────────────────────┐
    │                                     │
    │   🌹花束展示架    🌻向日葵田         │
    │   [点击→商品列表]  [点击→热销推荐]    │
    │                                     │
    │        🏪 花店小屋                   │
    │        [点击→展开主菜单]              │
    │                                     │
    │   🧺花篮        💌信封    🧑‍🌾花艺师  │
    │   [点击→购物车]  [点击→推荐] [点击→我的]│
    │                                     │
    │   📋订单板       💳收银台             │
    │   [点击→我的订单]  [点击→支付]        │
    │                                     │
    │  🌿草地  🌸花瓣  🐝蜜蜂  🌷郁金香    │
    │  (装饰性，悬浮有微动画)               │
    └─────────────────────────────────────┘
```

#### 交互行为设计：

**悬浮（Hover）时**：

- 物品 **轻微放大**（`scale(1.08)`）+ **上浮**（`translateY(-6px)`）
- 物品周围出现 **柔和光晕**（`drop-shadow` 或径向渐变）
- 物品旁边 **弹出标签气泡**，显示功能名称（如「浏览花束」）
- 关联的装饰元素响应：花朵旁的蝴蝶飞起、花篮里的花瓣飘出
- 鼠标光标变为 **花朵形状**

**点击（Click）时**：

- 物品 **脉冲放大**（`scale(1.2) → scale(1)`）

- 从物品中心 **爆开粒子**（花瓣/光点）

- 物品 

  morph 展开

   成对应的内容面板或跳转页面

  - 例如点击花束展示架 → 展示架放大铺满屏幕 → 变形为商品列表页
  - 例如点击花篮 → 花篮飞到屏幕中央 → 展开为购物车面板

**空闲（Idle）时**：

- 所有物品有 

  持续的微动画

  ：

  - 花朵轻轻摇曳（`rotate(-2deg) → rotate(2deg)` 循环）
  - 蝴蝶沿贝塞尔曲线飞行
  - 蜜蜂绕花朵盘旋
  - 云朵缓慢飘移
  - 露珠在叶片上滑动
  - 向日葵缓慢转向鼠标方向（像真正的向日葵追光）

------

## 视觉设计系统

### 色彩体系 —— 「童话花园」

SCSS



```
// 主色调 —— 温暖、饱和、童话感（参考 makemepulse 的鲜明配色）
$primary: #E86B7A;          // 玫瑰红（鲜艳、活力）
$primary-light: #FFB3C1;    // 樱花粉
$primary-dark: #C44D5E;     // 深玫红
$secondary: #5BA88C;        // 翡翠绿（叶片、茎）
$secondary-light: #A8D8B9;  // 薄荷绿
$accent-gold: #F5B942;      // 向日葵金
$accent-purple: #9B72CF;    // 鸢尾紫
$accent-blue: #6BB5E0;      // 晴空蓝

// 场景色板（每个场景/物品有自己的主色）
$scene-morning: #FFE8D6;    // 晨光暖橙
$scene-garden: #E8F5E0;     // 花园嫩绿
$scene-shop: #FFF0E0;       // 花店暖黄
$scene-night: #2D2040;      // 夜晚深紫（管理端）

// 物品色板
$item-rose: #E86B7A;
$item-sunflower: #F5C147;
$item-lavender: #B8A4D4;
$item-basket: #D4A574;
$item-envelope: #FFB3C1;
$item-board: #8EB8D4;
$item-register: #A8D8B9;

// 背景
$bg-sky-top: #87CEEB;       // 天空蓝（场景顶部）
$bg-sky-bottom: #FFE8D6;    // 地平线暖色
$bg-ground: #7CB342;        // 草地绿
$bg-canvas: #FAF5EF;        // 画布底色（非场景页面）
$bg-glass: rgba(255, 255, 255, 0.7);

// 文字
$text-primary: #2D2028;
$text-secondary: #5A4550;
$text-light: #FFFFFF;
$text-on-dark: #FAF5EF;
```

### 插画风格规范

**2.5D 扁平插画风格**（参考 makemepulse）：

1. **无描边**：所有形状用纯色填充，不用 stroke（除非是装饰线条）
2. **分层叠加**：前景、中景、远景明确分层，用大小和颜色深浅区分
3. **柔和阴影**：物品底部有椭圆形半透明阴影（模拟地面投影）
4. **圆润造型**：所有形状圆角化，没有尖锐棱角
5. **渐变色块**：大面积色块使用微妙渐变（如天空从上到下渐变）
6. **装饰细节**：场景中散布小装饰（小花、草叶、石子、蝴蝶、瓢虫）

### SVG 插画组件架构

每个场景是一个大型 SVG 组件，内部物品分组并添加交互：

vue



```
<template>
  <svg viewBox="0 0 1920 1080" class="garden-scene">
    <!-- 远景层 -->
    <g class="layer-sky" data-depth="0.1">
      <rect fill="url(#skyGradient)" width="1920" height="600"/>
      <g class="cloud cloud-1"><!-- 云朵 --></g>
      <g class="cloud cloud-2"><!-- 云朵 --></g>
    </g>
    
    <!-- 中景层 -->
    <g class="layer-hills" data-depth="0.3">
      <path d="..." fill="#A8D8B9"/> <!-- 远山 -->
    </g>
    
    <!-- 地面层 -->
    <g class="layer-ground" data-depth="0.5">
      <path d="..." fill="#7CB342"/> <!-- 草地 -->
    </g>
    
    <!-- 可交互物品层 -->
    <g class="layer-interactive" data-depth="0.7">
      <!-- 花束展示架 -->
      <g class="interactive-item" 
         data-action="products"
         @mouseenter="onItemHover('products', true)"
         @mouseleave="onItemHover('products', false)"
         @click="onItemClick('products')">
        <g class="item-shadow"><ellipse .../></g>
        <g class="item-body">
          <!-- 展示架 SVG 形状 -->
        </g>
        <g class="item-label" opacity="0">
          <!-- 悬浮标签 -->
          <text>浏览花束</text>
        </g>
        <g class="item-glow" opacity="0">
          <!-- 光晕 -->
        </g>
      </g>
      
      <!-- 花篮 -->
      <g class="interactive-item" data-action="cart" ...>
        <!-- 花篮 SVG -->
      </g>
      
      <!-- 更多物品... -->
    </g>
    
    <!-- 前景装饰层 -->
    <g class="layer-foreground" data-depth="1.0">
      <g class="deco-flower deco-1"><!-- 前景大花 --></g>
      <g class="deco-butterfly"><!-- 蝴蝶 --></g>
    </g>
    
    <!-- 粒子层 -->
    <g class="layer-particles">
      <!-- 花粉/萤火虫/花瓣 -->
    </g>
  </svg>
</template>
```

### 空间与深度

SCSS



```
// 视差深度系数（data-depth 属性）
// 0.1 = 最远（天空），移动最慢
// 1.0 = 最近（前景），移动最快

// 鼠标视差
.layer-sky        { transform: translate(calc(var(--mx) * -5px), calc(var(--my) * -3px)); }
.layer-hills      { transform: translate(calc(var(--mx) * -15px), calc(var(--my) * -8px)); }
.layer-ground     { transform: translate(calc(var(--mx) * -25px), calc(var(--my) * -12px)); }
.layer-interactive{ transform: translate(calc(var(--mx) * -35px), calc(var(--my) * -18px)); }
.layer-foreground { transform: translate(calc(var(--mx) * -50px), calc(var(--my) * -25px)); }
```

------

## 页面与场景清单

### 一、消费者端场景

#### 场景 1：花园入口 (`/`) —— 主场景

**这是一个全屏的 2.5D 花园插画，所有功能入口都是场景中的物品。**

**场景构成**：

- **天空**：渐变蓝天 + 飘动白云 + 太阳（太阳跟随鼠标方向微微移动）
- **远景**：起伏的绿色山丘 + 远处的花田色块
- **中景**：花店小屋（中央主体建筑）+ 花园围栏
- **地面**：绿色草地 + 小径 + 散落的花瓣
- **前景**：大型花朵（左右两侧，部分遮挡画面边缘，营造景深）

**可交互物品**（6-8 个）：

| 物品         | 位置               | 功能     | 悬浮动画                               | 点击动画                    |
| ------------ | ------------------ | -------- | -------------------------------------- | --------------------------- |
| 🌹 花束展示架 | 左侧               | 商品列表 | 花朵逐朵绽放 + 标签「浏览花束」        | 展示架放大→变形为商品列表   |
| 🌻 向日葵田   | 右后方             | 热销推荐 | 向日葵转向鼠标 + 标签「热门推荐」      | 向日葵放大→展开推荐轮播     |
| 🧺 花篮       | 左前方             | 购物车   | 花篮摇晃 + 花瓣飘出 + 角标显示数量     | 花篮飞到中央→展开购物车面板 |
| 💌 信封       | 右侧桌上           | 智能推荐 | 信封打开 + 信纸弹出 + 标签「为你推荐」 | 信纸飞出→展开推荐内容       |
| 🧑‍🌾 花艺师    | 中央小屋前         | 个人中心 | 花艺师挥手 + 标签「我的花园」          | 镜头推进→进入个人中心       |
| 📋 订单板     | 小屋墙上           | 我的订单 | 板上的纸张翻动 + 标签「我的订单」      | 纸张飞出→展开订单列表       |
| 💳 收银台     | 小屋内（透过窗户） | 支付     | 窗户亮起 + 标签「结账」                | 镜头推入窗户→进入支付       |
| 🌷 花圃       | 右前方             | 收藏     | 花朵发光 + 心形粒子 + 标签「我的收藏」 | 花朵放大→展开收藏列表       |

**装饰性元素**（不可点击但有动画）：

- 🦋 蝴蝶：沿贝塞尔曲线在场景中飞行，鼠标靠近时飞走
- 🐝 蜜蜂：绕花朵盘旋，发出嗡嗡声（可选）
- 🐞 瓢虫：在草叶上缓慢爬行
- 💧 露珠：在叶片上闪烁
- 🌸 花瓣：从树上飘落
- ☁️ 云朵：缓慢飘移
- 🌈 彩虹：特定条件下出现（如鼠标在天空画圈）

**滚动行为**：

- 向下滚动时，镜头 **缓慢推进**（scale 从 1 到 1.1），仿佛走进花园
- 继续滚动，场景 **平滑过渡** 到第二个场景（商品花园）

#### 场景 2：商品花园 (`/products`) —— 花田场景

**从主场景的花束展示架点击进入，或滚动进入。**

**场景构成**：

- 一片开阔的花田，不同区域种着不同品类的花
- 每个品类是一个 **花圃区域**，花圃中的花朵就是商品

**可交互物品**：

- 品类花圃

  （从字典 

  ```
  categories
  ```

   渲染）：

  - 玫瑰花圃（红色区域）→ 点击筛选玫瑰
  - 百合花圃（白色区域）→ 点击筛选百合
  - 向日葵花圃（黄色区域）→ 点击筛选向日葵
  - 等等...

- 筛选工具

  （场景中的物品）：

  - 花园栅栏上的标牌 → 价格筛选
  - 天气风向标 → 季节筛选
  - 日历牌 → 节日筛选
  - 放大镜（挂在树枝上）→ 搜索

- 商品花朵

  ：

  - 花圃中每朵花代表一个商品
  - 悬浮时花朵放大 + 显示名称和价格气泡
  - 点击花朵 → 花朵飞到屏幕中央 → 展开为商品详情面板
  - 花朵大小反映销量（热销的花更大）
  - 花朵颜色反映品类

**布局**：

- 不是传统列表，而是 **俯瞰花田的 2.5D 视角**
- 花圃按品类分区排列
- 滚动时镜头在花田上方平移
- 支持无限滚动（新花圃从远处出现）

#### 场景 3：商品详情 (`/products/:id`) —— 花束特写

**从商品花朵点击后，花朵放大展开的沉浸式面板。**

- 背景：模糊的花田场景
- 中央：大型花束插画（SVG，根据品类变化）
- 花束周围环绕着信息卡片（毛玻璃）：
  - 名称、花语（手写体）
  - 价格（金色大字）
  - 标签（叶片形状）
  - 库存、评分
- 底部操作栏：加入购物车（花瓣形按钮）、立即购买、收藏
- 评价区：从花束底部生长出的藤蔓，每片叶子是一条评价
- 返回：花束缩小飞回花田原位

#### 场景 4：购物车 (`/cart`) —— 花篮场景

**从主场景的花篮点击进入。**

- 中央是一个 **大型花篮 SVG**
- 购物车中的商品是花篮里的 **花朵**
- 每朵花可以拖拽调整数量（花朵变大/变小）
- 删除商品：花朵从花篮中飞出消散
- 花篮底部显示合计金额
- 「去结算」按钮是花篮上的丝带

#### 场景 5：订单 (`/orders`) —— 花园公告板

**从主场景的订单板点击进入。**

- 场景是一个花园中的 **木质公告板**
- 每张订单是钉在公告板上的一张 **便签纸**
- 便签颜色对应订单状态（花瓣色板）
- 悬浮便签时纸张微微翘起
- 点击便签 → 纸张飞到前方展开为订单详情
- 订单详情中的进度条是 **花茎生长** 动画

#### 场景 6：个人中心 (`/profile`) —— 花艺师工作台

**从主场景的花艺师点击进入。**

- 场景是花艺师的工作台
- 桌上的物品是功能入口：
  - 镜子 → 编辑资料
  - 日记本 → 我的评价
  - 相框 → 我的收藏
  - 钥匙 → 修改密码
  - 门 → 退出登录

#### 场景 7：支付 (`/payment/:orderId`) —— 收银场景

- 花店收银台场景
- 收银机显示金额
- 点击收银机按钮完成支付
- 支付成功：收银机弹出花朵 + 全屏撒花

#### 场景 8：推荐 (`/recommendations`) —— 魔法信封

- 从主场景的信封进入
- 信封打开，信纸飞出
- 信纸上展示推荐商品（卡片式）
- 推荐理由以手写体呈现

#### 场景 9：收藏 (`/favorites`) —— 秘密花园

- 一个被围栏围起的小花园
- 收藏的商品是花园中特别照料的花朵
- 每朵花有心形光环

### 二、店员端场景

#### 场景 10：店员工作台 (`/staff/*`)

- 场景是花店的 **后厨工作台**
- 工作台上的物品：
  - 订单打印机 → 订单管理
  - 货架 → 库存管理
  - 工具箱 → 履约操作
- 保留花园背景但降低动画密度
- 功能面板以毛玻璃浮层形式出现在场景上方

### 三、管理员端场景

#### 场景 11：管理员花园 (`/admin/*`)

- 场景是 **俯瞰整个花园的鸟瞰视角**
- 花园中的不同区域对应管理功能：
  - 花园大门 → 用户管理
  - 花田 → 商品管理
  - 公告板 → 评价管理
  - 气象站 → 推荐配置
  - 账本小屋 → 经营统计
  - 监控塔 → 操作日志
- 数据面板以浮层形式覆盖在场景上
- 统计图表使用花瓣色板配色

------

## 组件设计要求

### 场景系统组件（`src/components/scene/`）

- `GardenScene`：全屏场景容器（管理视差、层级、过渡）

- `SceneLayer`：场景图层组件（接收 `depth` prop，自动计算视差偏移）

- ```
  InteractiveItem
  ```

  ：

  核心组件

   —— 可交互物品包装器

  - Props：`action`（功能标识）、`label`（悬浮标签文字）、`glowColor`（光晕颜色）
  - 内置悬浮动画（放大 + 上浮 + 光晕 + 标签显示）
  - 内置点击动画（脉冲 + 粒子爆开）
  - 内置空闲动画（轻微摇摆，可自定义）
  - 事件：`@activate`（点击触发）

- `SceneTransition`：场景间过渡动画（物品放大展开 / 镜头推进）

- `ParallaxController`：视差控制器（鼠标 + 滚动双重视差）

- `IdleAnimationManager`：空闲动画管理器（协调所有物品的微动画，避免同步）

- `ParticleLayer`：粒子层（花瓣、花粉、萤火虫）

- `SceneCamera`：场景摄像机（控制缩放和平移）

### 花朵 SVG 组件库（`src/components/flowers/`）

9 个 2.5D 风格花朵 SVG 组件（扁平、无描边、渐变填充、多层花瓣）：

`FlowerRose`、`FlowerPeony`、`FlowerSakura`、`FlowerSunflower`、`FlowerLavender`、`FlowerLily`、`FlowerTulip`、`FlowerDaisy`、`FlowerHydrangea`

每个组件支持：

- `size`：尺寸
- `color`：主色
- `bloom`：绽放进度 0-1（GSAP 驱动花瓣展开）
- `sway`：是否启用摇曳动画
- `interactive`：是否启用悬浮/点击交互

### 场景物品 SVG 组件（`src/components/scene-items/`）

- `ItemFlowerStand`：花束展示架（含多朵花）
- `ItemSunflowerField`：向日葵田
- `ItemBasket`：花篮（可显示角标数量）
- `ItemEnvelope`：信封（可打开/关闭）
- `ItemFlorist`：花艺师角色（可挥手）
- `ItemOrderBoard`：订单公告板
- `ItemRegister`：收银台
- `ItemFlowerBed`：花圃
- `ItemGardenHouse`：花店小屋
- `ItemFence`：花园围栏
- `ItemSignpost`：路标牌
- `ItemWateringCan`：浇水壶
- `ItemWheelbarrow`：手推车

### 装饰 SVG 组件（`src/components/decorations/`）

- `DecoButterfly`：蝴蝶（贝塞尔曲线飞行）
- `DecoBee`：蜜蜂（绕圈飞行）
- `DecoLadybug`：瓢虫（爬行）
- `DecoCloud`：云朵（飘移）
- `DecoDewdrop`：露珠（闪烁）
- `DecoPetal`：花瓣（飘落）
- `DecoFirefly`：萤火虫（夜间场景）

### 通用 UI 组件（`src/components/ui/`）

- `GlassPanel`：毛玻璃浮层面板（用于在场景上展示内容）
- `PetalButton`：花瓣形按钮
- `LeafTag`：叶片形标签
- `FlowerRating`：花朵星级
- `StemProgress`：花茎进度条
- `BubbleLabel`：气泡标签（物品悬浮时显示）
- `BloomOverlay`：绽放过渡遮罩

------

## 路由与场景过渡

TypeScript



```
const routes = [
  // 花园场景（消费者端）
  { path: '/', component: GardenHome },
  { path: '/products', component: GardenProducts },
  { path: '/products/:id', component: GardenProductDetail },
  { path: '/cart', component: GardenCart },
  { path: '/checkout', component: GardenCheckout },
  { path: '/payment/:orderId', component: GardenPayment },
  { path: '/orders', component: GardenOrders },
  { path: '/orders/:id', component: GardenOrderDetail },
  { path: '/favorites', component: GardenFavorites },
  { path: '/reviews/my', component: GardenReviews },
  { path: '/profile', component: GardenProfile },
  { path: '/recommendations', component: GardenRecommendations },
  
  // 登录注册（花园门扉场景）
  { path: '/login', component: GardenLogin },
  { path: '/register', component: GardenRegister },
  
  // 店员端（后厨场景）
  { path: '/staff/orders', component: StaffOrders },
  { path: '/staff/orders/:id', component: StaffOrderDetail },
  { path: '/staff/inventory', component: StaffInventory },
  
  // 管理员端（鸟瞰场景）
  { path: '/admin/dashboard', component: AdminDashboard },
  { path: '/admin/users', component: AdminUsers },
  { path: '/admin/products', component: AdminProducts },
  { path: '/admin/reviews', component: AdminReviews },
  { path: '/admin/recommendations', component: AdminRecommendations },
  { path: '/admin/stats', component: AdminStats },
  { path: '/admin/logs', component: AdminLogs },
];
```

**场景过渡动画**（GSAP）：

TypeScript



```
// 从主场景进入商品列表（点击花束展示架）
function transitionToProducts() {
  const tl = gsap.timeline();
  
  // 1. 展示架脉冲放大
  tl.to('.item-flower-stand', { scale: 1.2, duration: 0.2, ease: 'power2.out' });
  
  // 2. 从展示架中心爆开花瓣粒子
  tl.call(() => emitParticles('.item-flower-stand', 'petals', 20));
  
  // 3. 展示架放大铺满屏幕
  tl.to('.item-flower-stand', { 
    scale: 8, opacity: 0, duration: 0.6, ease: 'power2.inOut' 
  });
  
  // 4. 同时其他物品淡出散开
  tl.to('.interactive-item:not(.item-flower-stand)', {
    scale: 0.5, opacity: 0, y: 50, duration: 0.4, stagger: 0.05
  }, '<');
  
  // 5. 场景背景模糊
  tl.to('.garden-scene', { filter: 'blur(20px)', duration: 0.4 }, '<');
  
  // 6. 路由跳转后，新场景从模糊变清晰
  tl.to('.garden-products-scene', { 
    filter: 'blur(0px)', opacity: 1, duration: 0.6 
  });
}
```

------

## Axios 封装

- 请求拦截器：`Authorization: Bearer <token>`
- 响应拦截器：
  - `code === 200`：返回 `data.data`
  - `code !== 200`：场景内弹出花朵风格错误气泡
  - `401`：清除 token，场景过渡到登录
  - `403`：权限提示

API 模块：`api/auth.ts`、`api/products.ts`、`api/cart.ts`、`api/orders.ts`、`api/payments.ts`、`api/reviews.ts`、`api/favorites.ts`、`api/recommendations.ts`、`api/staff.ts`、`api/admin.ts`、`api/dict.ts`、`api/stats.ts`

------

## Pinia Store

- `stores/auth.ts`：token、user、isLoggedIn、角色判断
- `stores/cart.ts`：items、loading、totalCount、totalAmount
- `stores/dict.ts`：options（只加载一次）
- `stores/favorites.ts`：favoriteProductIds、products
- `stores/scene.ts`：当前场景、场景过渡状态、交互物品状态、动画级别
- `stores/garden.ts`：全局花园状态（季节、时间、天气——影响场景外观）

------

## 关键工具函数

- `getProductImage(imageUrl?, category?)`：CSS 渐变 + SVG 花朵占位
- `parseTags(tags?)`：解析逗号分隔标签
- `formatPrice(price)` / `getDiscount(price, originalPrice?)`
- `formatDate(dateStr)` / `formatRelativeTime(dateStr)`
- `getStatusConfig(status)`：状态颜色+图标映射
- `generateBezierPath(start, end, curvature)`：生成贝塞尔曲线（蝴蝶飞行路径）
- `randomInRange(min, max)`：随机数（物品位置/旋转）

------

## 动画规范（GSAP 驱动）

### 物品交互动画

TypeScript



```
// 悬浮进入
function onItemHover(item: string, entering: boolean) {
  const el = `.interactive-item[data-action="${item}"]`;
  gsap.to(`${el} .item-body`, {
    scale: entering ? 1.08 : 1,
    y: entering ? -6 : 0,
    duration: 0.3,
    ease: 'back.out(2)',
  });
  gsap.to(`${el} .item-glow`, {
    opacity: entering ? 0.6 : 0,
    duration: 0.3,
  });
  gsap.to(`${el} .item-label`, {
    opacity: entering ? 1 : 0,
    y: entering ? -10 : 0,
    duration: 0.25,
    delay: entering ? 0.1 : 0,
  });
}

// 点击脉冲
function onItemClick(item: string) {
  const el = `.interactive-item[data-action="${item}"]`;
  gsap.timeline()
    .to(`${el} .item-body`, { scale: 1.2, duration: 0.15, ease: 'power2.out' })
    .to(`${el} .item-body`, { scale: 1, duration: 0.3, ease: 'elastic.out(1, 0.5)' })
    .call(() => emitParticles(el, 'petals', 15));
}
```

### 空闲微动画

TypeScript



```
// 花朵摇曳（每个花朵随机延迟和幅度）
gsap.to('.deco-flower', {
  rotation: '+=3',
  duration: () => gsap.utils.random(2, 4),
  repeat: -1,
  yoyo: true,
  ease: 'sine.inOut',
  stagger: { each: 0.3, from: 'random' },
});

// 蝴蝶飞行（沿 SVG 路径）
gsap.to('.butterfly', {
  motionPath: { path: '#butterflyPath', align: '#butterflyPath' },
  duration: 12,
  repeat: -1,
  ease: 'none',
});

// 向日葵追光（跟随鼠标）
gsap.to('.sunflower-head', {
  rotation: () => {
    const angle = Math.atan2(mouseY - sunflowerY, mouseX - sunflowerX) * 180 / Math.PI;
    return Math.max(-15, Math.min(15, angle));
  },
  duration: 1,
  ease: 'power2.out',
});
```

### 场景过渡

TypeScript



```
// 镜头推进（滚动驱动）
gsap.to('.scene-camera', {
  scale: 1.15,
  scrollTrigger: {
    trigger: '.garden-scene',
    start: 'top top',
    end: 'bottom top',
    scrub: 1,
  },
});

// 场景 morph 过渡
gsap.to('.scene-background', {
  morphSVG: '#nextSceneBackground',
  duration: 1,
  ease: 'power2.inOut',
});
```

------

## 响应式与性能

SCSS



```
$breakpoints: (
  'xl': 1440px,   // 完整场景 + 所有装饰
  'lg': 1024px,   // 简化装饰，减少粒子
  'md': 768px,    // 场景缩放适配，关闭部分动画
  'sm': 576px,    // 简化为卡片式布局（保留场景背景）
);
```

**性能策略**：

- SVG 使用 `will-change: transform` 的图层提升
- 粒子数量根据设备性能动态调整（`stores/scene.ts` 中 `effectLevel`）
- 视口外的物品暂停动画（IntersectionObserver）
- 复杂 SVG 使用 `<use>` 复用
- 移动端关闭鼠标视差，保留滚动视差

------

## 输出要求

请按以下顺序生成完整前端项目代码：

1. **项目配置**：`package.json`（含 gsap、@vueuse/core）、`vite.config.ts`、`tsconfig.json`
2. **全局样式**：`src/styles/` SCSS 变量、重置、场景基础样式、动画关键帧、Element Plus 覆盖
3. **类型定义**：`src/types/` 完整 TypeScript 接口
4. **工具函数**：`src/utils/` 图片占位、格式化、贝塞尔路径、状态映射
5. **API 层**：`src/api/` Axios 封装 + 所有 API 模块
6. **Store 层**：`src/stores/` 所有 Pinia stores（含 scene.ts、garden.ts）
7. **场景系统组件**：`src/components/scene/` 场景容器、图层、可交互物品、过渡、视差
8. **花朵 SVG 组件**：`src/components/flowers/` 9 个 2.5D 花朵
9. **场景物品 SVG 组件**：`src/components/scene-items/` 展示架、花篮、信封、花艺师等
10. **装饰 SVG 组件**：`src/components/decorations/` 蝴蝶、蜜蜂、云朵、花瓣等
11. **通用 UI 组件**：`src/components/ui/` 毛玻璃面板、花瓣按钮、叶片标签等
12. **路由配置**：`src/router/index.ts`
13. **消费者端场景页面**：`src/views/garden/` 主花园、商品花田、详情、购物车、订单、个人中心等
14. **店员端场景页面**：`src/views/staff/` 后厨工作台
15. **管理员端场景页面**：`src/views/admin/` 鸟瞰花园
16. **入口文件**：`App.vue`（含全局场景容器和粒子层）、`main.ts`

**核心要求**：

- 每个文件完整可运行，不用 `// ...省略`
- 所有 API 调用与后端文档完全一致
- **必须实现场景内物品即按钮的交互模式**——这是最核心的创意
- **必须参考 makemepulse 2019 的交互式插画场景风格**
- 所有插画元素用内联 SVG 实现（2.5D 扁平风格，无描边，渐变填充）
- 物品悬浮/点击/空闲三种状态的动画必须完整
- 场景间过渡必须流畅（GSAP 驱动）
- 用户的第一感受应该是「这是一个可以探索的魔法花园」，而不是「这是一个网站」

