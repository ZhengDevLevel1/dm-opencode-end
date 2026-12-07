/** ---------- 类型定义 ---------- */

export type NoticeCategory = "activity" | "new" | "delivery" | "store" | "holiday";

export interface Notice {
  id: string;
  title: string;
  summary: string;
  category: NoticeCategory;
  pinned: boolean;
  hot?: boolean;
  publishedAt: string; // ISO
  views: number;
  linkedCouponId?: string;
  body: string[];
}

export type CouponType = "cash" | "discount" | "shipping" | "gift";

export interface Coupon {
  id: string;
  name: string;
  sub: string;
  type: CouponType;
  value: number;
  threshold: number;
  scope: string;
  rule: string;
  validDays: number;
  total: number;
  taken: number;
  limitPerUser: number;
  code: string;
  featured?: boolean;
  tag?: string;
}

export interface Flower {
  id: string;
  name: string;
  latin: string;
  price: number;
  tags: string[];
  image: string;
  note: string;
}

/** ---------- 常量 ---------- */

export const CATEGORY_META: Record<
  NoticeCategory,
  { label: string; solid: string; soft: string }
> = {
  activity: { label: "活动", solid: "bg-blush-600", soft: "bg-blush-100 text-blush-700" },
  new: { label: "上新", solid: "bg-moss-600", soft: "bg-moss-500/15 text-moss-600" },
  delivery: {
    label: "配送",
    solid: "bg-gold-500",
    soft: "bg-gold-400/20 text-gold-500",
  },
  store: { label: "门店", solid: "bg-plum-700", soft: "bg-plum-700/10 text-plum-700" },
  holiday: { label: "节日", solid: "bg-blush-400", soft: "bg-blush-100 text-blush-600" },
};

export const COUPON_TYPE_META: Record<
  CouponType,
  { label: string; badge: string }
> = {
  cash: { label: "满减券", badge: "bg-blush-600 text-white" },
  discount: { label: "折扣券", badge: "bg-moss-600 text-white" },
  shipping: { label: "免运券", badge: "bg-gold-500 text-white" },
  gift: { label: "赠品券", badge: "bg-plum-700 text-white" },
};

/** ---------- 工具 ---------- */

const daysAgo = (n: number) =>
  new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

/** 限时开抢倒计时（页面打开时动态生成） */
export const FLASH_END_AT = Date.now() + 5 * 60 * 60 * 1000 + 26 * 60 * 1000;

/** ---------- 公告数据 ---------- */

export const NOTICES: Notice[] = [
  {
    id: "n1",
    title: "五月「玫瑰会员日」：全场满 ¥199 立减 ¥60，会员再加赠一次免费配送",
    summary:
      "活动时间 5 月 20 日 00:00 — 5 月 22 日 24:00，优惠券数量有限，先到先得。",
    category: "activity",
    pinned: true,
    hot: true,
    publishedAt: daysAgo(0.2),
    views: 12864,
    linkedCouponId: "c1",
    body: [
      "亲爱的花友，一年一度的「玫瑰会员日」来啦！本周五至周日，全场鲜切花与花艺礼盒均可叠加会员日优惠券。",
      "① 满 ¥199 立减 ¥60，可与其他店铺券叠加使用（每单限用 1 张）；",
      "② 会员下单自动加赠一次同城免费配送，运费券在结算时自动抵扣；",
      "③ 活动期间下单满 ¥399，随单附赠「永生花小夜灯」一枚，赠完即止。",
      "温馨提示：活动订单高峰期配送时间可能延长 1—2 小时，我们会安排专属花艺师与您电话确认收花时间。感谢每一份耐心与喜欢。",
    ],
  },
  {
    id: "n2",
    title: "新品上架：肯尼亚高原玫瑰「雪山」系列，39 元起尝鲜",
    summary: "花头直径 5cm+，瓶插期 7—10 天，首批限量 300 束。",
    category: "new",
    pinned: false,
    publishedAt: daysAgo(1.1),
    views: 6402,
    body: [
      "「雪山」玫瑰来自肯尼亚奈瓦沙湖畔高原农场，昼夜温差大、花瓣厚实，花头直径普遍超过 5cm。",
      "本期上架：雪山白（19 支 / ¥99）、雪山粉（19 支 / ¥109）、雪山香槟（25 支 / ¥139）。",
      "首批限量 300 束，售完需等下一航班，急单请选择店内现货系列。",
    ],
  },
  {
    id: "n3",
    title: "配送调整：环城高速内「2 小时极送」服务恢复，晚间可约至 21:30",
    summary: "冷运专车全程 4℃ 恒温，支持指定时间送达。",
    category: "delivery",
    pinned: false,
    publishedAt: daysAgo(2.4),
    views: 3911,
    body: [
      "与冷链配送伙伴完成系统升级后，环城高速以内的「2 小时极送」服务于今日恢复。",
      "可预约时段：每日 09:00 — 21:30，支持整点 / 半点指定时间；节假日不加价。",
      "偏远区域仍为「次日达」，遇极端天气会提前短信通知。",
    ],
  },
  {
    id: "n4",
    title: "门店公告：拾花·城南工作室试营业，到店自提享 9 折",
    summary: "地址：城南梧桐里 12 号；营业时间 10:00 — 21:00。",
    category: "store",
    pinned: false,
    publishedAt: daysAgo(3.6),
    views: 2748,
    body: [
      "城南工作室已开放试营业，包含开放式花艺台、干花香氛区与小型摄影角。",
      "到店自提订单可享 9 折优惠（与线上优惠券不叠加），也可现场定制花束。",
      "每周六下午 15:00 有一场免费花艺体验课，限 8 席，可在门店小程序预约。",
    ],
  },
  {
    id: "n5",
    title: "520 预约开启：告白花盒提前 3 天预订享优先排产",
    summary: "手写卡片 + 免费拍照记录，让心意准时抵达。",
    category: "holiday",
    pinned: false,
    hot: true,
    publishedAt: daysAgo(4.2),
    views: 9157,
    body: [
      "520 表白季订单现已开启预约，提前 3 天下单可锁定花材并优先排产。",
      "全单含：手写贺卡（支持长文 300 字内）、收花瞬间拍照记录（可选）、同城冷链配送。",
      "高峰期建议选择 09:00—12:00 或 18:00 后送达时段，成功率更高。",
    ],
  },
  {
    id: "n6",
    title: "养护小课堂：芍药「睡莲期」别急着扔，温水醒花 4 小时",
    summary: "附 3 分钟视频教程，芍药花期能延长 5 天。",
    category: "new",
    pinned: false,
    publishedAt: daysAgo(6.5),
    views: 5123,
    body: [
      "芍药到货时常常是紧闭的「睡莲期」花苞，这是正常的自我保护。",
      "醒花方法：45° 斜剪根部 2cm，去掉多余叶片，深水温水浸泡 4 小时，之后换浅水养护。",
      "避免阳光直射与空调出风口，花期可延长至 5—7 天。",
    ],
  },
  {
    id: "n7",
    title: "系统维护通知：本周三 02:00 — 04:00 暂停在线支付",
    summary: "维护期间可正常浏览与加入购物车，付款稍后重试即可。",
    category: "store",
    pinned: false,
    publishedAt: daysAgo(8),
    views: 1880,
    body: [
      "为提升下单体验，我们将对支付系统进行升级维护。",
      "维护期间商品浏览、购物车、领券功能均正常，仅在线支付暂停。",
      "已生成的订单不受影响，配送照常进行。",
    ],
  },
];

/** ---------- 优惠券数据 ---------- */

export const COUPONS: Coupon[] = [
  {
    id: "c1",
    name: "60",
    sub: "玫瑰会员日 · 大额满减",
    type: "cash",
    value: 60,
    threshold: 199,
    scope: "全场鲜花 / 花艺礼盒可用",
    rule: "每单限用 1 张，可与其他店铺券叠加",
    validDays: 7,
    total: 500,
    taken: 371,
    limitPerUser: 1,
    code: "SHIHUA-ROSE60",
    featured: true,
    tag: "限量 500 张",
  },
  {
    id: "c2",
    name: "25",
    sub: "新人首单立减",
    type: "cash",
    value: 25,
    threshold: 99,
    scope: "注册 30 天内首单可用",
    rule: "不与会员日大额券叠加",
    validDays: 30,
    total: 2000,
    taken: 1246,
    limitPerUser: 1,
    code: "SHIHUA-NEW25",
    tag: "新客专享",
  },
  {
    id: "c3",
    name: "8.5",
    sub: "全品类折扣券",
    type: "discount",
    value: 8.5,
    threshold: 0,
    scope: "全场通用（不含花器）",
    rule: "折扣后金额四舍五入到分",
    validDays: 14,
    total: 800,
    taken: 402,
    limitPerUser: 2,
    code: "SHIHUA-ZK85",
    tag: "可领 2 张",
  },
  {
    id: "c4",
    name: "免运",
    sub: "同城冷链配送费全免",
    type: "shipping",
    value: 18,
    threshold: 0,
    scope: "同城 15km 内订单",
    rule: "与任意满减券叠加，不限制使用次数",
    validDays: 90,
    total: 9999,
    taken: 6120,
    limitPerUser: 3,
    code: "SHIHUA-FREESHIP",
    tag: "长期有效",
  },
  {
    id: "c5",
    name: "39",
    sub: "芍药季专属满减",
    type: "cash",
    value: 39,
    threshold: 159,
    scope: "仅限芍药系列商品",
    rule: "活动结束后 3 天内可退换",
    validDays: 5,
    total: 300,
    taken: 300,
    limitPerUser: 1,
    code: "SHIHUA-PAEON39",
    tag: "已抢光",
  },
  {
    id: "c6",
    name: "赠",
    sub: "随单赠永生花小夜灯",
    type: "gift",
    value: 0,
    threshold: 399,
    scope: "满 ¥399 订单自动随单附赠",
    rule: "赠品数量有限，赠完即止",
    validDays: 10,
    total: 200,
    taken: 88,
    limitPerUser: 1,
    code: "SHIHUA-GIFT01",
    tag: "限量赠品",
  },
];

/** ---------- 花品数据 ---------- */

export const FLOWERS: Flower[] = [
  {
    id: "f1",
    name: "雪山白玫瑰 · 19 支",
    latin: "Rosa 'Snow Mountain'",
    price: 168,
    tags: ["新品", "瓶插 7 天"],
    image:
      "https://images.pexels.com/photos/30820799/pexels-photo-30820799.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=900&w=700",
    note: "肯尼亚高原直采，花瓣厚实如初雪",
  },
  {
    id: "f2",
    name: "粉色芍药花盒",
    latin: "Paeonia lactiflora",
    price: 249,
    tags: ["限量 300", "含手写卡"],
    image:
      "https://images.pexels.com/photos/931155/pexels-photo-931155.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=900&w=700",
    note: "睡莲期发货，醒花后盛大绽放",
  },
  {
    id: "f3",
    name: "桃气混合花束",
    latin: "Blush Mix Bouquet",
    price: 139,
    tags: ["热销", "同城 2h"],
    image:
      "https://images.pexels.com/photos/3933973/pexels-photo-3933973.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=900&w=700",
    note: "玫瑰 + 洋桔梗 + 尤加利叶",
  },
  {
    id: "f4",
    name: "野趣自然风花束",
    latin: "Wild Garden Bunch",
    price: 198,
    tags: ["花艺师定制"],
    image:
      "https://images.pexels.com/photos/31046034/pexels-photo-31046034.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=900&w=700",
    note: "每一束都是独一无二的颜色",
  },
  {
    id: "f5",
    name: "香槟玫瑰 · 25 支",
    latin: "Rosa 'Champagne'",
    price: 229,
    tags: ["520 推荐"],
    image:
      "https://images.pexels.com/photos/12775959/pexels-photo-12775959.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=900&w=700",
    note: "低饱和奶油色，温柔到发光",
  },
  {
    id: "f6",
    name: "牡丹混搭瓶花",
    latin: "Peony Table Vase",
    price: 312,
    tags: ["含玻璃花瓶"],
    image:
      "https://images.pexels.com/photos/32375857/pexels-photo-32375857.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=900&w=700",
    note: "到手即摆，无需再修剪",
  },
];

/** ---------- 图片 ---------- */

export const IMG = {
  hero: "https://images.pexels.com/photos/15358707/pexels-photo-15358707.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  workshop:
    "https://images.pexels.com/photos/5409696/pexels-photo-5409696.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  shopfront:
    "https://images.pexels.com/photos/29251219/pexels-photo-29251219.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
};
