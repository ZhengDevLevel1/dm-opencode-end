export type PermissionLevel = "read" | "edit" | "full";
export type GroupId = "products" | "orders" | "customers" | "store";
export type RoleId = "manager" | "florist" | "service" | "courier";
export type Permission = { enabled: boolean; level: PermissionLevel };

export type MenuItem = {
  id: string;
  name: string;
  description: string;
  path: string;
  group: GroupId;
  actions: string[];
  levels: PermissionLevel[];
  defaultLevel: PermissionLevel;
  required?: boolean;
};

export type Employee = {
  id: string;
  name: string;
  username: string;
  store: string;
  role: RoleId;
  avatar: string;
  color: string;
  permissions: Record<string, Permission>;
  updatedAt: number;
};

export type AuditEntry = {
  id: string;
  employee: string;
  action: string;
  detail: string;
  actor: string;
  createdAt: number;
};

export const STORES = [
  { id: "xuhui", name: "徐汇旗舰店", fullName: "花间集 · 徐汇旗舰店" },
  { id: "jingan", name: "静安花园店", fullName: "花间集 · 静安花园店" },
];

export const GROUPS: { id: GroupId; name: string }[] = [
  { id: "products", name: "商品运营" },
  { id: "orders", name: "订单与库存" },
  { id: "customers", name: "客户经营" },
  { id: "store", name: "门店" },
];

export const MENUS: MenuItem[] = [
  {
    id: "products",
    name: "商品管理",
    description: "维护商品信息、上下架与库存",
    path: "/staff/products",
    group: "products",
    actions: ["查看", "新增", "编辑"],
    levels: ["read", "edit"],
    defaultLevel: "edit",
  },
  {
    id: "catalog",
    name: "花材与包装",
    description: "维护花材库与包装色系",
    path: "/staff/catalog",
    group: "products",
    actions: ["查看", "新增", "编辑"],
    levels: ["read", "edit"],
    defaultLevel: "edit",
  },
  {
    id: "tags",
    name: "标签管理",
    description: "维护品类、场景、节日与花语标签",
    path: "/staff/tags",
    group: "products",
    actions: ["查看", "新增", "编辑"],
    levels: ["read", "edit"],
    defaultLevel: "edit",
  },
  {
    id: "metrics",
    name: "指标配置",
    description: "调整价格带与库存分档阈值",
    path: "/staff/metrics",
    group: "products",
    actions: ["查看", "编辑"],
    levels: ["read", "edit"],
    defaultLevel: "edit",
  },
  {
    id: "orders",
    name: "履约工作台",
    description: "接单、备花、配送与售后处理",
    path: "/staff/orders",
    group: "orders",
    actions: ["查看", "操作"],
    levels: ["read", "edit"],
    defaultLevel: "edit",
  },
  {
    id: "inventory",
    name: "库存管理",
    description: "查看库存流水并调整库存",
    path: "/staff/inventory",
    group: "orders",
    actions: ["查看", "调整"],
    levels: ["read", "edit"],
    defaultLevel: "edit",
  },
  {
    id: "service",
    name: "客服接待",
    description: "共享接待客户商品与订单咨询",
    path: "/staff/service",
    group: "customers",
    actions: ["查看", "回复", "解锁"],
    levels: ["read", "edit"],
    defaultLevel: "edit",
  },
  {
    id: "insights",
    name: "客户洞察",
    description: "了解客户浏览、收藏与评价",
    path: "/staff/insights",
    group: "customers",
    actions: ["查看"],
    levels: ["read"],
    defaultLevel: "read",
  },
  {
    id: "coupons",
    name: "优惠券发放",
    description: "管理日常、节日与新客优惠券",
    path: "/staff/coupons",
    group: "customers",
    actions: ["查看", "发放", "删除"],
    levels: ["read", "edit", "full"],
    defaultLevel: "full",
  },
  {
    id: "store",
    name: "我的门店",
    description: "查看绑定门店、地址与配送范围",
    path: "/staff/store",
    group: "store",
    actions: ["查看"],
    levels: ["read"],
    defaultLevel: "read",
    required: true,
  },
  {
    id: "ai",
    name: "AI 履约助手",
    description: "养护建议、打包与配送智能协助",
    path: "/staff/ai",
    group: "store",
    actions: ["查看", "新增", "编辑", "删除"],
    levels: ["full"],
    defaultLevel: "full",
    required: true,
  },
];

export const LEVEL_LABELS: Record<PermissionLevel, string> = {
  read: "只读",
  edit: "可维护",
  full: "全部权限",
};

export const ROLES: {
  id: RoleId;
  name: string;
  description: string;
  color: string;
  menus: string[];
}[] = [
  {
    id: "manager",
    name: "门店店长",
    description: "统筹门店经营，管理商品、订单与客户",
    color: "sage",
    menus: MENUS.map((menu) => menu.id),
  },
  {
    id: "florist",
    name: "花艺师",
    description: "专注花艺创作，协作完成商品与订单履约",
    color: "sand",
    menus: [
      "products",
      "catalog",
      "tags",
      "metrics",
      "orders",
      "inventory",
      "service",
      "store",
      "ai",
    ],
  },
  {
    id: "service",
    name: "客户顾问",
    description: "接待客户咨询，维护客户关系与优惠活动",
    color: "lavender",
    menus: ["orders", "service", "insights", "coupons", "store", "ai"],
  },
  {
    id: "courier",
    name: "配送专员",
    description: "及时处理配送任务，跟进订单服务",
    color: "blue",
    menus: ["orders", "service", "store", "ai"],
  },
];

export function makePermissions(
  role: RoleId = "manager",
): Record<string, Permission> {
  const template = ROLES.find((item) => item.id === role)!;
  return Object.fromEntries(
    MENUS.map((menu) => [
      menu.id,
      {
        enabled: Boolean(menu.required || template.menus.includes(menu.id)),
        level: menu.defaultLevel,
      },
    ]),
  );
}

export function enabledCount(employee: Employee) {
  return MENUS.filter((menu) => employee.permissions[menu.id]?.enabled).length;
}

export function actionsFor(menu: MenuItem, level: PermissionLevel) {
  if (level === "read") return ["查看"];
  if (level === "edit")
    return menu.actions.filter((action) => action !== "删除");
  return menu.actions;
}

export function permissionsEqual(a: Employee, b?: Employee) {
  return Boolean(
    b &&
    MENUS.every(
      (menu) =>
        a.permissions[menu.id].enabled === b.permissions[menu.id].enabled &&
        a.permissions[menu.id].level === b.permissions[menu.id].level,
    ),
  );
}

export function createInitialEmployees(): Employee[] {
  const now = Date.now();
  return [
    {
      id: "staff",
      name: "花艺店员",
      username: "staff",
      store: "xuhui",
      role: "florist",
      avatar: "花",
      color: "sage",
      permissions: makePermissions("manager"),
      updatedAt: now - 8 * 60_000,
    },
    {
      id: "lin",
      name: "林小满",
      username: "linxiaoman",
      store: "xuhui",
      role: "manager",
      avatar: "满",
      color: "sand",
      permissions: makePermissions("manager"),
      updatedAt: now - 60 * 60_000,
    },
    {
      id: "chen",
      name: "陈亦然",
      username: "chenyiran",
      store: "xuhui",
      role: "florist",
      avatar: "然",
      color: "lavender",
      permissions: makePermissions("florist"),
      updatedAt: now - 4 * 60 * 60_000,
    },
    {
      id: "xu",
      name: "许知夏",
      username: "xuzhixia",
      store: "jingan",
      role: "service",
      avatar: "夏",
      color: "rose",
      permissions: makePermissions("service"),
      updatedAt: now - 20 * 60 * 60_000,
    },
    {
      id: "zhou",
      name: "周予安",
      username: "zhouyuan",
      store: "xuhui",
      role: "courier",
      avatar: "安",
      color: "blue",
      permissions: makePermissions("courier"),
      updatedAt: now - 24 * 60 * 60_000,
    },
  ];
}

const STORAGE_KEY = "huajianji-access-v1";

export function loadWorkspace(): {
  employees: Employee[];
  logs: AuditEntry[];
  managerName: string;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const valid =
        Array.isArray(parsed.employees) &&
        parsed.employees.length > 0 &&
        parsed.employees.every(
          (employee: Employee) =>
            employee &&
            typeof employee.id === "string" &&
            typeof employee.name === "string" &&
            employee.name.trim().length > 0 &&
            typeof employee.username === "string" &&
            typeof employee.avatar === "string" &&
            typeof employee.color === "string" &&
            Number.isFinite(employee.updatedAt) &&
            STORES.some((store) => store.id === employee.store) &&
            ROLES.some((role) => role.id === employee.role) &&
            MENUS.every((menu) => {
              const permission = employee.permissions?.[menu.id];
              return (
                permission &&
                typeof permission.enabled === "boolean" &&
                menu.levels.includes(permission.level) &&
                (!menu.required || permission.enabled)
              );
            }),
        );
      if (valid)
        return {
          employees: parsed.employees,
          logs: Array.isArray(parsed.logs)
            ? parsed.logs.filter(
                (entry: AuditEntry) =>
                  entry &&
                  [
                    entry.id,
                    entry.employee,
                    entry.action,
                    entry.detail,
                    entry.actor,
                  ].every((value) => typeof value === "string") &&
                  Number.isFinite(entry.createdAt),
              )
            : [],
          managerName:
            typeof parsed.managerName === "string" && parsed.managerName.trim()
              ? parsed.managerName
              : "林间",
        };
    }
  } catch {
    // A blocked or outdated local store should not prevent the workspace from opening.
  }
  const now = Date.now();
  return {
    employees: createInitialEmployees(),
    managerName: "林间",
    logs: [
      {
        id: "initial-1",
        employee: "花艺店员",
        action: "更新菜单权限",
        detail: "开启了商品运营、订单与库存等 11 项菜单权限",
        actor: "林间",
        createdAt: now - 8 * 60_000,
      },
      {
        id: "initial-2",
        employee: "许知夏",
        action: "应用角色模板",
        detail: "应用「客户顾问」模板，开启 6 项菜单权限",
        actor: "林间",
        createdAt: now - 20 * 60 * 60_000,
      },
      {
        id: "initial-3",
        employee: "周予安",
        action: "添加新店员",
        detail: "添加至徐汇旗舰店，并分配配送专员角色",
        actor: "林间",
        createdAt: now - 24 * 60 * 60_000,
      },
    ],
  };
}

export function persistWorkspace(
  employees: Employee[],
  logs: AuditEntry[],
  managerName: string,
) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ employees, logs, managerName }),
    );
    return true;
  } catch {
    return false;
  }
}

export function formatTime(timestamp: number) {
  const date = new Date(timestamp);
  const now = new Date();
  const today = date.toDateString() === now.toDateString();
  const yesterday =
    date.toDateString() === new Date(now.getTime() - 86_400_000).toDateString();
  const prefix = today
    ? "今天"
    : yesterday
      ? "昨天"
      : `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
  return `${prefix} ${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;
}
