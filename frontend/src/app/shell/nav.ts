import {
  Activity,
  BarChart3,
  Bot,
  Boxes,
  ClipboardList,
  Database,
  Flower2,
  Gauge,
  Headset,
  LayoutDashboard,
  MapPinned,
  Megaphone,
  MessageSquareText,
  MessagesSquare,
  PackageSearch,
  Palette,
  ReceiptText,
  ScrollText,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store,
  Tags,
  TicketPercent,
  UserRound,
  UsersRound,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import type { StaffMenuKey, UserRole } from "@/types/api";
import type { WorkbenchKey } from "@/lib/workbench-memory";

export type { WorkbenchKey } from "@/lib/workbench-memory";

export interface NavItem {
  label: string;
  description: string;
  to: string;
  icon: LucideIcon;
  roles?: UserRole[];
  auth?: boolean;
  match?: (pathname: string) => boolean;
  badge?: "cart" | "favorites" | "pending" | "messages" | "service" | "reviews" | "coupons";
  menuKey?: StaffMenuKey;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
  workbench: WorkbenchKey;
  roles?: UserRole[];
  auth?: boolean;
}

export function resolveWorkbench(pathname: string): WorkbenchKey {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/staff")) return "staff";
  return "mall";
}

export interface WorkbenchLink {
  label: string;
  to: string;
  roles: UserRole[];
}

export const workbenches: WorkbenchLink[] = [
  { label: "商城", to: "/", roles: ["CUSTOMER", "STAFF", "ADMIN"] },
  { label: "履约", to: "/staff/orders", roles: ["STAFF", "ADMIN"] },
  { label: "管理", to: "/admin", roles: ["ADMIN"] },
];

export const navGroups: NavGroup[] = [
  {
    label: "花礼",
    workbench: "mall",
    items: [
      {
        label: "花礼首页",
        description: "当季花礼与推荐",
        to: "/",
        icon: Flower2,
      },
      {
        label: "全部花礼",
        description: "搜索、筛选与排序",
        to: "/products",
        icon: ShoppingBag,
        match: (path) => path === "/products",
      },
      {
        label: "智能推荐",
        description: "按当季与偏好推荐",
        to: "/recommendations",
        icon: Sparkles,
      },
      {
        label: "商城 AI 花艺师",
        description: "选花、搭配、养护，一站式花艺解答",
        to: "/ai",
        icon: Bot,
      },
    ],
  },
  {
    label: "我的账户",
    workbench: "mall",
    auth: true,
    items: [
      {
        label: "我的收藏",
        description: "遇到喜欢的花礼",
        to: "/favorites",
        icon: Flower2,
        badge: "favorites",
      },
      {
        label: "购物车",
        description: "待结算的花礼",
        to: "/cart",
        icon: ShoppingBag,
        badge: "cart",
      },
      {
        label: "我的订单",
        description: "支付、履约与售后",
        to: "/orders",
        icon: ReceiptText,
        match: (path) => path === "/orders" || /^\/orders\/\d+/.test(path) || path === "/checkout",
      },
      {
        label: "我的消息",
        description: "客服回复与咨询记录",
        to: "/messages",
        icon: Headset,
        badge: "messages",
      },
      {
        label: "收货地址",
        description: "常用地址与地图选点",
        to: "/addresses",
        icon: MapPinned,
      },
      {
        label: "我的优惠券",
        description: "领取与使用优惠券",
        to: "/coupons",
        icon: TicketPercent,
        badge: "coupons",
        roles: ["CUSTOMER", "STAFF", "ADMIN"],
      },
      {
        label: "我的评价",
        description: "留下的花礼评价",
        to: "/reviews",
        icon: MessageSquareText,
        badge: "reviews",
      },
      {
        label: "个人中心",
        description: "资料与登录密码",
        to: "/profile",
        icon: UserRound,
      },
    ],
  },
  {
    label: "订单与库存",
    workbench: "staff",
    roles: ["STAFF", "ADMIN"],
    items: [
      {
        label: "履约工作台",
        description: "接单、备花与配送",
        to: "/staff/orders",
        icon: ClipboardList,
        badge: "pending",
        match: (path) => path.startsWith("/staff/orders"),
        menuKey: "staff.orders",
      },
      {
        label: "库存管理",
        description: "库存流水与调整",
        to: "/staff/inventory",
        icon: Boxes,
        menuKey: "staff.inventory",
      },
    ],
  },
  {
    label: "门店工具",
    workbench: "staff",
    roles: ["STAFF", "ADMIN"],
    items: [
      {
        label: "花材与包装",
        description: "维护门店共用的花材库与包装色系",
        to: "/staff/catalog",
        icon: Palette,
        menuKey: "staff.catalog",
      },
      {
        label: "我的门店",
        description: "查看绑定门店、地址与配送范围",
        to: "/staff/store",
        icon: Store,
        menuKey: "staff.store",
      },
    ],
  },
  {
    label: "商品与指标",
    workbench: "staff",
    roles: ["STAFF", "ADMIN"],
    items: [
      {
        label: "商品维护",
        description: "上下架、编辑与库存",
        to: "/staff/products",
        icon: PackageSearch,
        menuKey: "staff.products",
      },
      {
        label: "标签维护",
        description: "品类、场景与花语标签",
        to: "/staff/tags",
        icon: Tags,
        menuKey: "staff.tags",
      },
      {
        label: "指标配置",
        description: "价格带与库存分档",
        to: "/staff/metrics",
        icon: SlidersHorizontal,
        menuKey: "staff.metrics",
      },
    ],
  },
  {
    label: "客户经营",
    workbench: "staff",
    roles: ["STAFF", "ADMIN"],
    items: [
      {
        label: "客户洞察",
        description: "在线、浏览、收藏与评价",
        to: "/staff/insights",
        icon: Activity,
        menuKey: "staff.insights",
      },
      {
        label: "优惠券发放",
        description: "每日、节日与新客优惠券",
        to: "/staff/coupons",
        icon: TicketPercent,
        menuKey: "staff.coupons",
      },
    ],
  },
  {
    label: "客服与助手",
    workbench: "staff",
    roles: ["STAFF", "ADMIN"],
    items: [
      {
        label: "客服接待",
        description: "客户商品与订单咨询",
        to: "/staff/service",
        icon: Headset,
        badge: "service",
        match: (path) => path.startsWith("/staff/service"),
        menuKey: "staff.service",
      },
      {
        label: "AI 履约助手",
        description: "养护、打包与配送处理",
        to: "/staff/ai",
        icon: Bot,
        menuKey: "staff.ai",
      },
    ],
  },
  {
    label: "经营概览",
    workbench: "admin",
    roles: ["ADMIN"],
    items: [
      {
        label: "经营总览",
        description: "销售额与关键指标",
        to: "/admin",
        icon: LayoutDashboard,
        match: (path) => path === "/admin",
      },
      {
        label: "订单总览",
        description: "订单结构与员工完成量",
        to: "/admin/orders",
        icon: BarChart3,
        match: (path) => path.startsWith("/admin/orders"),
      },
    ],
  },
  {
    label: "商品与内容",
    workbench: "admin",
    roles: ["ADMIN"],
    items: [
      {
        label: "商品管理",
        description: "上架、编辑与库存",
        to: "/admin/products",
        icon: PackageSearch,
      },
      {
        label: "商品配置",
        description: "花材、包装与营业时间",
        to: "/admin/catalog",
        icon: Flower2,
      },
      {
        label: "内容样式库",
        description: "手记样式与贺卡文案",
        to: "/admin/style-gallery",
        icon: Palette,
      },
      {
        label: "公告栏",
        description: "首页公告内容与开关",
        to: "/admin/announcement",
        icon: Megaphone,
      },
      {
        label: "标签管理",
        description: "场景、节日与花语",
        to: "/admin/tags",
        icon: Tags,
      },
      {
        label: "指标配置",
        description: "价格带与库存分档",
        to: "/admin/metrics",
        icon: SlidersHorizontal,
      },
      {
        label: "门店管理",
        description: "门店位置与配送半径",
        to: "/admin/stores",
        icon: Store,
      },
      {
        label: "优惠券管理",
        description: "门槛、折扣与适用范围",
        to: "/admin/coupons",
        icon: TicketPercent,
      },
    ],
  },
  {
    label: "用户与评价",
    workbench: "admin",
    roles: ["ADMIN"],
    items: [
      {
        label: "用户管理",
        description: "账号、角色与状态",
        to: "/admin/users",
        icon: UsersRound,
      },
      {
        label: "评价管理",
        description: "显示、隐藏与回复",
        to: "/admin/reviews",
        icon: MessagesSquare,
      },
      {
        label: "用户反馈",
        description: "查看与处理用户意见",
        to: "/admin/feedback",
        icon: MessageSquareText,
      },
    ],
  },
  {
    label: "智能运营",
    workbench: "admin",
    roles: ["ADMIN"],
    items: [
      {
        label: "推荐运营",
        description: "权重、日志与效果",
        to: "/admin/recommendations",
        icon: WandSparkles,
      },
      {
        label: "商家 AI 助手",
        description: "文案、标签与调参建议",
        to: "/admin/merchant-ai",
        icon: Sparkles,
      },
      {
        label: "AI 运营看板",
        description: "健康、QPS、延迟与成本",
        to: "/admin/ai",
        icon: Gauge,
      },
    ],
  },
  {
    label: "系统",
    workbench: "admin",
    roles: ["ADMIN"],
    items: [
      {
        label: "店员菜单权限",
        description: "配置店员可见菜单与操作范围",
        to: "/admin/staff-menus",
        icon: ShieldCheck,
      },
      {
        label: "操作日志",
        description: "关键操作追溯",
        to: "/admin/logs",
        icon: ScrollText,
      },
      {
        label: "数据库维护",
        description: "日志归档与自动清理",
        to: "/admin/maintenance",
        icon: Database,
      },
    ],
  },
  {
    label: "偏好",
    workbench: "mall",
    auth: true,
    items: [
      {
        label: "外观与偏好",
        description: "主题、色板与密度",
        to: "/settings",
        icon: Settings2,
      },
    ],
  },
];

const navItemWorkbenches = new Map<string, WorkbenchKey>(
  navGroups.flatMap((group) =>
    group.items.map((item): [string, WorkbenchKey] => [item.to, group.workbench]),
  ),
);

export function resolveWorkbenchMemoryPath(
  pathname: string,
): { workbench: WorkbenchKey; path: string } | null {
  const workbench = navItemWorkbenches.get(pathname);
  if (workbench) return { workbench, path: pathname };
  if (/^\/products\/\d+$/.test(pathname)) {
    return { workbench: "mall", path: "/products" };
  }
  if (/^\/orders\/\d+$/.test(pathname)) {
    return { workbench: "mall", path: "/orders" };
  }
  if (/^\/staff\/orders\/\d+$/.test(pathname)) {
    return { workbench: "staff", path: "/staff/orders" };
  }
  if (/^\/admin\/orders\/\d+$/.test(pathname)) {
    return { workbench: "admin", path: "/admin/orders" };
  }
  return null;
}

export function canSeeRole(role: UserRole | undefined, roles?: UserRole[]): boolean {
  if (!roles) return true;
  if (!role) return false;
  if (role === "ADMIN" && roles.includes("STAFF")) return true;
  return roles.includes(role);
}

export interface RouteMeta {
  title: string;
  description: string;
  icon: LucideIcon;
}

const staticMeta: Record<string, RouteMeta> = {
  "/": { title: "花礼首页", description: "清透的花艺工作室，挑一束当季花礼", icon: Flower2 },
  "/products": { title: "全部花礼", description: "按场景、节日与价格找到合适的花", icon: ShoppingBag },
  "/recommendations": { title: "智能推荐", description: "基于当季、热度与你的偏好", icon: Sparkles },
  "/ai": { title: "商城 AI 花艺师", description: "选花、搭配、养护，一站式花艺解答", icon: Bot },
  "/favorites": { title: "我的收藏", description: "把喜欢的花礼留在这里", icon: Flower2 },
  "/cart": { title: "购物车", description: "核对花礼与数量后去结算", icon: ShoppingBag },
  "/checkout": { title: "结算", description: "填写收货信息并完成模拟支付", icon: ReceiptText },
  "/orders": { title: "我的订单", description: "查看支付、履约与售后进度", icon: ReceiptText },
  "/messages": {
    title: "我的消息",
    description: "查看客服回复与商品、订单咨询记录",
    icon: Headset,
  },
  "/addresses": { title: "收货地址", description: "管理常用地址与地图配送点", icon: MapPinned },
  "/coupons": { title: "我的优惠券", description: "领取、使用与查看优惠券", icon: TicketPercent },
  "/reviews": { title: "我的评价", description: "你留下的每一束花的故事", icon: MessageSquareText },
  "/profile": { title: "个人中心", description: "管理资料与登录密码", icon: UserRound },
  "/settings": { title: "外观与偏好", description: "主题、色板与界面密度", icon: Settings2 },
  "/staff/orders": { title: "履约工作台", description: "接单、备花、配送与售后处理", icon: ClipboardList },
  "/staff/inventory": { title: "库存管理", description: "查看流水并调整在售花礼库存", icon: Boxes },
  "/staff/catalog": {
    title: "花材与包装",
    description: "维护门店共用的花材库与包装色系",
    icon: Palette,
  },
  "/staff/store": {
    title: "我的门店",
    description: "查看绑定门店、地址与配送范围",
    icon: Store,
  },
  "/staff/products": {
    title: "商品维护",
    description: "上下架、编辑商品与调整库存",
    icon: PackageSearch,
  },
  "/staff/tags": {
    title: "标签维护",
    description: "维护品类、场景、节日与花语标签及首页展示",
    icon: Tags,
  },
  "/staff/metrics": {
    title: "指标配置",
    description: "调整价格带与库存分档阈值",
    icon: SlidersHorizontal,
  },
  "/staff/service": {
    title: "客服接待",
    description: "共享接待客户商品与订单咨询",
    icon: Headset,
  },
  "/staff/ai": {
    title: "AI 履约助手",
    description: "花材养护、制作配送与异常处理",
    icon: Bot,
  },
  "/staff/insights": {
    title: "客户洞察",
    description: "在线时长、商品浏览、收藏、购物车与评价",
    icon: Activity,
  },
  "/staff/coupons": {
    title: "优惠券发放",
    description: "每日、节日、新客与定向优惠券",
    icon: TicketPercent,
  },
  "/admin": { title: "经营总览", description: "销售额、订单与花礼经营状况", icon: LayoutDashboard },
  "/admin/orders": {
    title: "订单总览",
    description: "订单结构、待处理量与员工完成统计",
    icon: BarChart3,
  },
  "/admin/products": { title: "商品管理", description: "维护花礼信息、状态与库存", icon: PackageSearch },
  "/admin/catalog": {
    title: "商品配置",
    description: "维护花材库、包装色系与营业时间",
    icon: Flower2,
  },
  "/admin/style-gallery": {
    title: "内容样式库",
    description: "查看花艺师手记 20 种样式与贺卡 30 条文案",
    icon: Palette,
  },
  "/admin/announcement": {
    title: "公告栏管理",
    description: "编辑首页公告内容与展示开关",
    icon: Megaphone,
  },
  "/admin/tags": { title: "标签管理", description: "维护品类、场景、节日与花语标签及首页展示", icon: Tags },
  "/admin/metrics": { title: "指标配置", description: "调整价格带与库存分档阈值", icon: SlidersHorizontal },
  "/admin/users": { title: "用户管理", description: "账号、角色与启用状态", icon: UsersRound },
  "/admin/stores": { title: "门店管理", description: "门店位置、营业状态与配送半径", icon: Store },
  "/admin/coupons": { title: "优惠券管理", description: "优惠门槛、折扣金额与适用商品", icon: TicketPercent },
  "/admin/reviews": { title: "评价管理", description: "可见性、回复与评分影响", icon: MessagesSquare },
  "/admin/feedback": { title: "用户反馈", description: "查看与处理用户提交的意见", icon: MessageSquareText },
  "/admin/recommendations": { title: "推荐运营", description: "权重配置、日志与效果评估", icon: WandSparkles },
  "/admin/merchant-ai": {
    title: "商家 AI 助手",
    description: "生成文案、标签与推荐权重草稿并回写",
    icon: Sparkles,
  },
  "/admin/ai": {
    title: "AI 运营看板",
    description: "服务健康、QPS、延迟、Token 与成本",
    icon: Gauge,
  },
  "/admin/staff-menus": {
    title: "店员菜单权限",
    description: "按店员配置可见菜单与操作范围",
    icon: ShieldCheck,
  },
  "/admin/logs": { title: "操作日志", description: "关键操作与异常追溯", icon: ScrollText },
  "/admin/maintenance": {
    title: "数据库维护",
    description: "保留策略、归档清理与归档文件下载",
    icon: Database,
  },
};

export function normalizePageTabPath(pathname: string): string {
  if (!pathname || !pathname.startsWith("/")) return "/";
  const normalized = pathname.replace(/\/+$/, "");
  return normalized || "/";
}

export function isPageTabPath(pathname: string): boolean {
  const path = normalizePageTabPath(pathname);
  if (path === "/forbidden" || path === "/login" || path === "/register") return false;
  if (staticMeta[path]) return true;
  return (
    /^\/products\/\d+$/.test(path) ||
    /^\/orders\/\d+$/.test(path) ||
    /^\/staff\/orders\/\d+$/.test(path) ||
    /^\/admin\/orders\/\d+$/.test(path)
  );
}

export function getPageTabTitle(pathname: string): string {
  return getRouteMeta(normalizePageTabPath(pathname)).title;
}

const productDetailMeta: RouteMeta = {
  title: "商品详情",
  description: "花材信息、公开评价与相似推荐",
  icon: Flower2,
};
const orderDetailMeta: RouteMeta = {
  title: "订单详情",
  description: "支付、履约轨迹与售后",
  icon: ReceiptText,
};
const staffOrderDetailMeta: RouteMeta = {
  title: "履约订单详情",
  description: "推进节点、取消与售后处理",
  icon: ClipboardList,
};
const adminOrderDetailMeta: RouteMeta = {
  title: "订单详情",
  description: "订单信息、履约轨迹与售后处理",
  icon: ClipboardList,
};
const fallbackRouteMeta: RouteMeta = {
  title: "花屿",
  description: "清透的花艺经营台",
  icon: Flower2,
};

export function getRouteMeta(pathname: string): RouteMeta {
  if (staticMeta[pathname]) return staticMeta[pathname];
  if (/^\/products\/\d+$/.test(pathname)) {
    return productDetailMeta;
  }
  if (/^\/orders\/\d+$/.test(pathname)) {
    return orderDetailMeta;
  }
  if (/^\/staff\/orders\/\d+$/.test(pathname)) {
    return staffOrderDetailMeta;
  }
  if (/^\/admin\/orders\/\d+$/.test(pathname)) {
    return adminOrderDetailMeta;
  }
  if (pathname.startsWith("/products")) {
    return staticMeta["/products"];
  }
  if (pathname.startsWith("/orders")) {
    return staticMeta["/orders"];
  }
  if (pathname.startsWith("/staff/orders")) {
    return staticMeta["/staff/orders"];
  }
  if (pathname.startsWith("/staff/catalog")) {
    return staticMeta["/staff/catalog"];
  }
  if (pathname.startsWith("/staff/store")) {
    return staticMeta["/staff/store"];
  }
  if (pathname.startsWith("/staff/products")) {
    return staticMeta["/staff/products"];
  }
  if (pathname.startsWith("/staff/tags")) {
    return staticMeta["/staff/tags"];
  }
  if (pathname.startsWith("/staff/metrics")) {
    return staticMeta["/staff/metrics"];
  }
  if (pathname.startsWith("/admin/products")) {
    return staticMeta["/admin/products"];
  }
  if (pathname.startsWith("/admin/catalog")) {
    return staticMeta["/admin/catalog"];
  }
  if (pathname.startsWith("/admin/style-gallery")) {
    return staticMeta["/admin/style-gallery"];
  }
  if (pathname.startsWith("/admin/tags")) {
    return staticMeta["/admin/tags"];
  }
  if (pathname.startsWith("/admin/metrics")) {
    return staticMeta["/admin/metrics"];
  }
  if (pathname.startsWith("/admin/users")) {
    return staticMeta["/admin/users"];
  }
  if (pathname.startsWith("/admin/stores")) {
    return staticMeta["/admin/stores"];
  }
  if (pathname.startsWith("/admin/reviews")) {
    return staticMeta["/admin/reviews"];
  }
  if (pathname.startsWith("/admin/feedback")) {
    return staticMeta["/admin/feedback"];
  }
  if (pathname.startsWith("/admin/recommendations")) {
    return staticMeta["/admin/recommendations"];
  }
  if (pathname.startsWith("/admin/merchant-ai")) {
    return staticMeta["/admin/merchant-ai"];
  }
  if (pathname.startsWith("/admin/ai")) {
    return staticMeta["/admin/ai"];
  }
  if (pathname.startsWith("/admin/staff-menus")) {
    return staticMeta["/admin/staff-menus"];
  }
  if (pathname.startsWith("/admin/logs")) {
    return staticMeta["/admin/logs"];
  }
  if (pathname.startsWith("/admin/maintenance")) {
    return staticMeta["/admin/maintenance"];
  }
  if (pathname.startsWith("/admin")) {
    return staticMeta["/admin"];
  }
  return fallbackRouteMeta;
}
