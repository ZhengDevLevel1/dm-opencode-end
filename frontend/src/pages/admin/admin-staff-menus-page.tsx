import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  Check,
  CheckCircle2,
  CircleHelp,
  ClipboardList,
  Clock3,
  Download,
  Eye,
  Flower2,
  Headset,
  Info,
  Leaf,
  LineChart,
  LoaderCircle,
  LockKeyhole,
  MoreHorizontal,
  Package,
  PencilLine,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  Tags,
  Ticket,
  Trash2,
  Truck,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { adminService } from "@/lib/services";
import { queryKeys } from "@/lib/query-keys";
import { download, getErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { DURATION, EASE_OUT_SOFT, SPRING_LAYOUT } from "@/lib/motion";
import { PAGE_SIZE_OPTIONS } from "@/lib/page-size-options";
import { toast } from "@/stores/toast";
import type {
  OperationLog,
  StaffMenuAction,
  StaffMenuActivityQuery,
  StaffMenuConfigItem,
  StaffMenuKey,
  StaffMenuScope,
  StaffMenuTemplateIcon,
  StaffMenuTemplateSaveRequest,
  StaffMenuTemplateTone,
  StaffMenuTemplateVO,
  StaffMenuUserVO,
  StaffMenuVO,
} from "@/types/api";
import { Button } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/custom-select";
import { UserAvatar } from "@/components/domain/user-avatar";
import {
  Dialog,
} from "@/components/ui/dialog";
import {
  DropdownItem,
  DropdownLabel,
  DropdownMenu,
  DropdownSeparator,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import "@/pages/admin/admin-staff-menus-page.css";

const scopeOptions: Array<{ value: StaffMenuScope; label: string }> = [
  { value: "READ_ONLY", label: "只读" },
  { value: "MAINTAIN", label: "可维护" },
  { value: "FULL", label: "全部权限" },
];

const scopeRank: Record<StaffMenuScope, number> = {
  READ_ONLY: 0,
  MAINTAIN: 1,
  FULL: 2,
};

const scopeActions: Record<StaffMenuScope, StaffMenuAction[]> = {
  READ_ONLY: ["VIEW"],
  MAINTAIN: ["VIEW", "CREATE", "UPDATE", "EXECUTE"],
  FULL: ["VIEW", "CREATE", "UPDATE", "DELETE", "EXECUTE"],
};

const actionLabels: Record<StaffMenuAction, string> = {
  VIEW: "查看",
  CREATE: "新增",
  UPDATE: "编辑",
  DELETE: "删除",
  EXECUTE: "操作",
};

const menuActionLabels: Partial<
  Record<StaffMenuKey, Partial<Record<StaffMenuAction, string>>>
> = {
  "staff.orders": { CREATE: "操作" },
  "staff.inventory": { CREATE: "调整" },
  "staff.service": { CREATE: "回复", EXECUTE: "解锁" },
  "staff.coupons": { CREATE: "发放" },
  "staff.ai": {
    CREATE: "新建对话",
    UPDATE: "重命名/置顶",
    DELETE: "删除对话",
    EXECUTE: "AI 问答",
  },
};

const menuIcons: Record<StaffMenuKey, LucideIcon> = {
  "staff.products": Package,
  "staff.catalog": Leaf,
  "staff.tags": Tags,
  "staff.metrics": SlidersHorizontal,
  "staff.orders": ClipboardList,
  "staff.inventory": Truck,
  "staff.service": Headset,
  "staff.insights": LineChart,
  "staff.coupons": Ticket,
  "staff.store": Store,
  "staff.ai": Sparkles,
};

interface TemplateDraft {
  name: string;
  description: string;
  icon: StaffMenuTemplateIcon;
  tone: StaffMenuTemplateTone;
  menus: StaffMenuConfigItem[];
}

const templateIconMap: Record<StaffMenuTemplateIcon, LucideIcon> = {
  shield: ShieldCheck,
  flower: Flower2,
  headset: Headset,
  truck: Truck,
  package: Package,
  leaf: Leaf,
  tags: Tags,
  sliders: SlidersHorizontal,
  clipboard: ClipboardList,
  chart: LineChart,
  ticket: Ticket,
  sparkles: Sparkles,
  store: Store,
  users: UsersRound,
};

const templateIconOptions: Array<{ value: StaffMenuTemplateIcon; label: string }> = [
  { value: "shield", label: "盾牌 · 管理" },
  { value: "flower", label: "花朵 · 花艺" },
  { value: "headset", label: "耳麦 · 客服" },
  { value: "truck", label: "货车 · 配送" },
  { value: "package", label: "包裹 · 商品" },
  { value: "leaf", label: "叶片 · 花材" },
  { value: "tags", label: "标签 · 分类" },
  { value: "sliders", label: "滑块 · 指标" },
  { value: "clipboard", label: "清单 · 订单" },
  { value: "chart", label: "图表 · 数据" },
  { value: "ticket", label: "票券 · 优惠" },
  { value: "sparkles", label: "星光 · AI" },
  { value: "store", label: "门店 · 门店" },
  { value: "users", label: "团队 · 客户" },
];

const templateToneOptions: Array<{ value: StaffMenuTemplateTone; label: string }> = [
  { value: "sage", label: "鼠尾草绿" },
  { value: "sand", label: "暖沙米色" },
  { value: "lavender", label: "薰衣草蓝" },
  { value: "rose", label: "雾粉玫瑰" },
  { value: "blue", label: "雾霾蓝" },
];

const templateToneClasses: Record<StaffMenuTemplateTone, string> = {
  sage: "smn-avatar-sage",
  sand: "smn-avatar-sand",
  lavender: "smn-avatar-lavender",
  rose: "smn-avatar-rose",
  blue: "smn-avatar-blue",
};

type TabKey = "permissions" | "templates" | "activity";
type ActivityFilter = "all" | "selected";
type PendingChange = { userId: number };
type TemplateEditorState = { mode: "create"; id?: number } | { mode: "edit"; id: number };

function scopeOptionsFor(maxScope: StaffMenuScope) {
  return scopeOptions.filter(
    (option) => scopeRank[option.value] <= scopeRank[maxScope],
  );
}

function clampScope(scope: StaffMenuScope, maxScope: StaffMenuScope): StaffMenuScope {
  return scopeRank[scope] > scopeRank[maxScope] ? maxScope : scope;
}

function actionLabelsFor(menu: StaffMenuVO, scope: StaffMenuScope): string[] {
  const available = new Set(menu.availableActions);
  const labels = scopeActions[scope]
    .filter((action) => available.has(action))
    .map((action) => menuActionLabels[menu.key]?.[action] ?? actionLabels[action]);
  return Array.from(new Set(labels));
}

function configOf(menus: StaffMenuVO[]): StaffMenuConfigItem[] {
  return menus.map((menu) => ({
    key: menu.key,
    enabled: menu.enabled,
    scope: menu.scope,
  }));
}

function roleConfigFor(
  template: StaffMenuTemplateVO,
  menus: StaffMenuVO[],
): StaffMenuConfigItem[] {
  const stored = new Map(template.menus.map((item) => [item.key, item] as const));
  return menus.map((menu) => {
    const saved = stored.get(menu.key);
    const enabled = menu.required || Boolean(saved?.enabled);
    return {
      key: menu.key,
      enabled,
      scope: enabled
        ? clampScope(saved?.scope ?? menu.defaultScope, menu.maxScope)
        : menu.defaultScope,
    };
  });
}

function matchesTemplate(
  template: StaffMenuTemplateVO,
  menus: StaffMenuVO[],
  configMap: Map<StaffMenuKey, StaffMenuConfigItem>,
) {
  const stored = new Map(template.menus.map((item) => [item.key, item] as const));
  return menus.every((menu) => {
    const config = configMap.get(menu.key);
    const saved = stored.get(menu.key);
    const expectedEnabled = menu.required || Boolean(saved?.enabled);
    if (!config || config.enabled !== expectedEnabled) return false;
    if (!expectedEnabled) return true;
    return (
      config.scope ===
      clampScope(saved?.scope ?? menu.defaultScope, menu.maxScope)
    );
  });
}

function roleFor(
  templates: StaffMenuTemplateVO[],
  menus: StaffMenuVO[],
  configMap: Map<StaffMenuKey, StaffMenuConfigItem>,
) {
  return templates.find((template) => matchesTemplate(template, menus, configMap));
}

function enabledCountOf(template: StaffMenuTemplateVO) {
  return template.menus.filter((item) => item.enabled).length;
}

function parseDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function formatMoment(value?: string | null) {
  const date = parseDate(value);
  if (!date) return "尚未保存";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayDiff = Math.round((today.getTime() - target.getTime()) / 86400000);
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (dayDiff === 0) return `今天 ${time}`;
  if (dayDiff === 1) return `昨天 ${time}`;
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 ${time}`;
}

function formatFullMoment(value?: string | null) {
  const date = parseDate(value);
  if (!date) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatActivityMoment(value?: string | null) {
  const date = parseDate(value);
  if (!date) return "时间未知";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayDiff = Math.round((today.getTime() - target.getTime()) / 86400000);
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (dayDiff === 0) return `今天 ${time}`;
  if (dayDiff === 1) return `昨天 ${time}`;
  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1}月${date.getDate()}日 ${time}`;
  }
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${time}`;
}

function targetUserIdOf(log: OperationLog) {
  const matched = log.requestUri.match(/\/staff-menus\/(\d+)/);
  return matched ? Number(matched[1]) : null;
}

interface StaffMenuLogDetail {
  kind?: string;
  targetUserId?: number;
  targetName?: string;
  summary?: string;
  total?: number;
  enabled?: number;
  readOnly?: number;
  maintain?: number;
  full?: number;
  changes?: Array<{ label?: string; from?: string; to?: string }>;
}

function parseStaffMenuDetail(log: OperationLog): StaffMenuLogDetail | null {
  if (!log.requestParams) return null;
  try {
    const parsed = JSON.parse(log.requestParams) as StaffMenuLogDetail;
    return parsed && parsed.kind === "STAFF_MENU_CONFIG" ? parsed : null;
  } catch {
    return null;
  }
}

function StaffAvatar({
  name,
  avatarUrl,
  large = false,
}: {
  name?: string | null;
  avatarUrl?: string | null;
  large?: boolean;
}) {
  return (
    <UserAvatar
      name={name}
      src={avatarUrl}
      size="sm"
      className={cn("smn-avatar", large && "smn-avatar-large")}
    />
  );
}

export function AdminStaffMenusPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const menuSearchRef = useRef<HTMLInputElement>(null);

  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [draft, setDraft] = useState<StaffMenuConfigItem[]>([]);
  const [keyword, setKeyword] = useState("");
  const [storeFilter, setStoreFilter] = useState("all");
  const [activeTab, setActiveTab] = useState<TabKey>("permissions");
  const [menuGroup, setMenuGroup] = useState("all");
  const [menuKeyword, setMenuKeyword] = useState("");
  const [showMenuSearch, setShowMenuSearch] = useState(false);
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("all");
  const [activityPage, setActivityPage] = useState(1);
  const [activityPageSize, setActivityPageSize] = useState(10);
  const [activityExporting, setActivityExporting] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<StaffMenuTemplateVO | null>(null);
  const [pendingChange, setPendingChange] = useState<PendingChange | null>(null);
  const [templateEditor, setTemplateEditor] = useState<TemplateEditorState | null>(null);
  const [templateForm, setTemplateForm] = useState<TemplateDraft | null>(null);
  const [deleteTemplate, setDeleteTemplate] = useState<StaffMenuTemplateVO | null>(null);

  const query = useQuery({
    queryKey: queryKeys.adminStaffMenus,
    queryFn: adminService.staffMenus,
  });

  const templatesQuery = useQuery({
    queryKey: queryKeys.adminStaffMenuTemplates,
    queryFn: adminService.staffMenuTemplates,
    staleTime: 60000,
  });

  const templates = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data]);

  const staff = useMemo(() => query.data ?? [], [query.data]);
  const staffById = useMemo(
    () => new Map(staff.map((item) => [item.userId, item] as const)),
    [staff],
  );

  const filteredStaff = useMemo(() => {
    const search = keyword.trim().toLowerCase();
    return staff.filter((item) => {
      if (storeFilter !== "all" && (item.storeName ?? "") !== storeFilter) {
        return false;
      }
      if (!search) return true;
      return (
        item.username.toLowerCase().includes(search) ||
        (item.nickname ?? "").toLowerCase().includes(search) ||
        (item.storeName ?? "").toLowerCase().includes(search)
      );
    });
  }, [keyword, staff, storeFilter]);

  const storeOptions = useMemo(() => {
    const names = Array.from(
      new Set(
        staff
          .map((item) => item.storeName)
          .filter((name): name is string => Boolean(name)),
      ),
    );
    return [
      { value: "all", label: "全部门店" },
      ...names.map((name) => ({ value: name, label: name })),
    ];
  }, [staff]);

  useEffect(() => {
    if (staff.length === 0) {
      setSelectedUserId(null);
      return;
    }
    setSelectedUserId((current) =>
      current && staff.some((item) => item.userId === current)
        ? current
        : staff[0].userId,
    );
  }, [staff]);

  const selectedUser = useMemo(
    () => staff.find((item) => item.userId === selectedUserId) ?? null,
    [selectedUserId, staff],
  );

  useEffect(() => {
    setDraft(selectedUser ? configOf(selectedUser.menus) : []);
    setMenuGroup("all");
    setMenuKeyword("");
    setShowMenuSearch(false);
  }, [selectedUser]);

  useEffect(() => {
    if (showMenuSearch) {
      const timer = window.setTimeout(() => menuSearchRef.current?.focus(), 30);
      return () => window.clearTimeout(timer);
    }
    setMenuKeyword("");
  }, [showMenuSearch]);

  const dirty = useMemo(() => {
    if (!selectedUser) return false;
    const current = new Map(draft.map((item) => [item.key, item]));
    return selectedUser.menus.some((menu) => {
      const next = current.get(menu.key);
      return !next || next.enabled !== menu.enabled || next.scope !== menu.scope;
    });
  }, [draft, selectedUser]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!selectedUser) throw new Error("请选择店员");
      return adminService.saveStaffMenu(selectedUser.userId, { menus: draft });
    },
    onSuccess: (saved) => {
      toast.success("菜单权限已保存", saved.nickname || saved.username);
      setDraft(configOf(saved.menus));
      queryClient.setQueryData<StaffMenuUserVO[]>(
        queryKeys.adminStaffMenus,
        (current) =>
          current?.map((item) => (item.userId === saved.userId ? saved : item)) ??
          current,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.staffMenus });
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminStaffMenus });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.adminStaffMenuActivityRoot,
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminLogsRoot });
    },
    onError: (error) => toast.error("保存菜单权限失败", getErrorMessage(error)),
  });

  const templateMutation = useMutation({
    mutationFn: (payload: { id?: number; body: StaffMenuTemplateSaveRequest }) =>
      payload.id
        ? adminService.updateStaffMenuTemplate(payload.id, payload.body)
        : adminService.createStaffMenuTemplate(payload.body),
    onSuccess: (saved, payload) => {
      toast.success(
        payload.id ? "角色模板已更新" : "角色模板已创建",
        saved.name,
      );
      setTemplateEditor(null);
      setTemplateForm(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.adminStaffMenuTemplates,
      });
    },
    onError: (error) => toast.error("保存角色模板失败", getErrorMessage(error)),
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: (template: StaffMenuTemplateVO) =>
      adminService.deleteStaffMenuTemplate(template.id),
    onSuccess: (_, template) => {
      toast.success("角色模板已删除", template.name);
      if (previewTemplate?.id === template.id) setPreviewTemplate(null);
      if (templateEditor?.mode === "edit" && templateEditor.id === template.id) {
        setTemplateEditor(null);
        setTemplateForm(null);
      }
      setDeleteTemplate(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.adminStaffMenuTemplates,
      });
    },
    onError: (error) => toast.error("删除角色模板失败", getErrorMessage(error)),
  });

  useEffect(() => {
    setActivityPage(1);
  }, [selectedUserId, activityFilter]);

  const activityParams = useMemo<StaffMenuActivityQuery>(() => {
    const query: StaffMenuActivityQuery = {
      page: activityPage,
      size: activityPageSize,
    };
    if (activityFilter === "selected" && selectedUserId) {
      query.targetUserId = selectedUserId;
    }
    return query;
  }, [activityFilter, activityPage, activityPageSize, selectedUserId]);

  const logQuery = useQuery({
    queryKey: queryKeys.adminStaffMenuActivity(activityParams),
    queryFn: () => adminService.staffMenuActivity(activityParams),
    enabled: activeTab === "activity",
    staleTime: 15000,
    placeholderData: (previous) => previous,
  });

  const draftMap = useMemo(
    () => new Map<StaffMenuKey, StaffMenuConfigItem>(
      draft.map((item) => [item.key, item] as const),
    ),
    [draft],
  );
  const menusByKey = useMemo(
    () =>
      new Map<StaffMenuKey, StaffMenuVO>(
        (selectedUser?.menus ?? []).map((menu) => [menu.key, menu] as const),
      ),
    [selectedUser],
  );

  const groups = useMemo(() => {
    const result: Array<{ label: string; menus: StaffMenuVO[] }> = [];
    selectedUser?.menus.forEach((menu) => {
      const group = result.find((item) => item.label === menu.group);
      if (group) group.menus.push(menu);
      else result.push({ label: menu.group, menus: [menu] });
    });
    return result;
  }, [selectedUser]);

  const visibleGroups = useMemo(() => {
    const search = menuKeyword.trim().toLowerCase();
    return groups
      .filter((group) => menuGroup === "all" || group.label === menuGroup)
      .map((group) => ({
        ...group,
        menus: group.menus.filter((menu) => {
          if (!search) return true;
          return (
            menu.label.toLowerCase().includes(search) ||
            menu.description.toLowerCase().includes(search)
          );
        }),
      }))
      .filter((group) => group.menus.length > 0);
  }, [groups, menuGroup, menuKeyword]);

  const totalMenus = selectedUser?.menus.length ?? 0;
  const enabledMenus = draft.filter((item) => item.enabled).length;
  const visibleMenus = visibleGroups.flatMap((group) => group.menus);
  const activeRole = selectedUser ? roleFor(templates, selectedUser.menus, draftMap) : null;

  const roleLabelFor = (item: StaffMenuUserVO) => {
    if (item.userId === selectedUserId) {
      return activeRole?.name ?? "自定义权限";
    }
    const configs = configOf(item.menus);
    const map = new Map<StaffMenuKey, StaffMenuConfigItem>(
      configs.map((config) => [config.key, config] as const),
    );
    return roleFor(templates, item.menus, map)?.name ?? "自定义权限";
  };

  const enabledCountFor = (item: StaffMenuUserVO) =>
    item.userId === selectedUserId
      ? enabledMenus
      : item.menus.filter((menu) => menu.enabled).length;

  const activityLogs = logQuery.data?.records ?? [];
  const activityTotal = logQuery.data?.total ?? 0;
  const activityPages = logQuery.data?.pages ?? 1;

  const previewConfig = useMemo(() => {
    if (!previewTemplate || !selectedUser) return [];
    return roleConfigFor(previewTemplate, selectedUser.menus);
  }, [previewTemplate, selectedUser]);

  const previewGroups = useMemo(() => {
    const result: Array<{ label: string; items: Array<{ menu: StaffMenuVO; config: StaffMenuConfigItem }> }> = [];
    selectedUser?.menus.forEach((menu) => {
      const config = previewConfig.find((item) => item.key === menu.key);
      if (!config) return;
      const group = result.find((item) => item.label === menu.group);
      if (group) group.items.push({ menu, config });
      else result.push({ label: menu.group, items: [{ menu, config }] });
    });
    return result;
  }, [previewConfig, selectedUser]);

  const updateDraft = (
    key: StaffMenuKey,
    patch: Partial<StaffMenuConfigItem>,
  ) => {
    setDraft((current) =>
      current.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  };

  const handleToggleMenu = (menu: StaffMenuVO, enabled: boolean) => {
    if (menu.required) return;
    updateDraft(menu.key, { enabled });
  };

  const handleScopeChange = (menu: StaffMenuVO, scope: StaffMenuScope) => {
    updateDraft(menu.key, {
      scope: clampScope(scope, menu.maxScope),
    });
  };

  const bulkUpdate = (mode: "on" | "readonly" | "off") => {
    if (visibleMenus.length === 0) return;
    const targetKeys = new Set(visibleMenus.map((menu) => menu.key));
    setDraft((current) =>
      current.map((item) => {
        const menu = menusByKey.get(item.key);
        if (!menu || !targetKeys.has(item.key)) return item;
        if (mode === "readonly") {
          return {
            ...item,
            enabled: true,
            scope: clampScope("READ_ONLY", menu.maxScope),
          };
        }
        if (mode === "off") {
          return { ...item, enabled: menu.required ? true : false };
        }
        return { ...item, enabled: true };
      }),
    );
  };

  const applyTemplate = (template: StaffMenuTemplateVO) => {
    if (!selectedUser) return;
    setDraft(roleConfigFor(template, selectedUser.menus));
    toast.success(
      `已应用「${template.name}」模板`,
      "点击保存配置后对店员生效",
    );
  };

  const openCreateTemplate = () => {
    if (!selectedUser) return;
    setTemplateEditor({ mode: "create" });
    setTemplateForm({
      name: "",
      description: "",
      icon: "shield",
      tone: "sage",
      menus: configOf(selectedUser.menus),
    });
  };

  const openEditTemplate = (template: StaffMenuTemplateVO) => {
    if (!selectedUser) return;
    setTemplateEditor({ mode: "edit", id: template.id });
    setTemplateForm({
      name: template.name,
      description: template.description,
      icon: template.icon,
      tone: template.tone,
      menus: roleConfigFor(template, selectedUser.menus),
    });
  };

  const closeTemplateEditor = () => {
    setTemplateEditor(null);
    setTemplateForm(null);
  };

  const updateTemplateMenu = (
    key: StaffMenuKey,
    patch: Partial<StaffMenuConfigItem>,
  ) => {
    setTemplateForm((current) =>
      current
        ? {
            ...current,
            menus: current.menus.map((item) =>
              item.key === key ? { ...item, ...patch } : item,
            ),
          }
        : current,
    );
  };

  const toggleTemplateMenu = (menu: StaffMenuVO, enabled: boolean) => {
    if (menu.required) return;
    updateTemplateMenu(menu.key, { enabled });
  };

  const changeTemplateScope = (menu: StaffMenuVO, scope: StaffMenuScope) => {
    updateTemplateMenu(menu.key, { scope: clampScope(scope, menu.maxScope) });
  };

  const submitTemplate = () => {
    if (!templateEditor || !templateForm) return;
    const name = templateForm.name.trim();
    if (!name) {
      toast.info("请先填写模板名称");
      return;
    }
    templateMutation.mutate({
      id: templateEditor.mode === "edit" ? templateEditor.id : undefined,
      body: {
        name,
        description: templateForm.description.trim(),
        icon: templateForm.icon,
        tone: templateForm.tone,
        menus: templateForm.menus,
      },
    });
  };

  const editorEnabledCount =
    templateForm?.menus.filter((item) => item.enabled).length ?? 0;

  const resetDraft = () => {
    if (!selectedUser) return;
    if (!dirty) {
      toast.info("当前没有需要重置的修改");
      return;
    }
    setDraft(configOf(selectedUser.menus));
    setResetOpen(false);
    toast.info("已恢复至上次保存的权限配置");
  };

  const selectStaff = (userId: number) => {
    if (userId === selectedUserId) return;
    if (dirty) {
      setPendingChange({ userId });
      return;
    }
    setSelectedUserId(userId);
  };

  const confirmPendingChange = () => {
    if (!pendingChange) return;
    setSelectedUserId(pendingChange.userId);
    setPendingChange(null);
  };

  const clearFilters = () => {
    setKeyword("");
    setStoreFilter("all");
  };

  const exportActivity = async () => {
    if (activityExporting || activityTotal === 0) return;
    setActivityExporting(true);
    try {
      const query =
        activityFilter === "selected" && selectedUserId
          ? { targetUserId: selectedUserId }
          : undefined;
      await download("/admin/staff-menus/activity/export", { query });
      toast.success("操作记录已导出", `${activityTotal} 条记录`);
    } catch (error) {
      toast.error("导出失败", getErrorMessage(error));
    } finally {
      setActivityExporting(false);
    }
  };

  const selectedDisplayName = selectedUser
    ? selectedUser.nickname || selectedUser.username
    : "当前店员";
  const PreviewTemplateIcon = previewTemplate
    ? templateIconMap[previewTemplate.icon]
    : null;

  return (
    <div className="smn-root">
      <div className="smn-page-heading">
        <div>
          <div className="smn-page-eyebrow">TEAM & ACCESS</div>
          <h1>店员菜单权限</h1>
          <p>为每位店员配置可见菜单与操作范围，让门店协作井然有序。</p>
        </div>
        <div className="smn-page-actions">
          <button
            type="button"
            className="smn-button smn-button-secondary smn-reset-button"
            aria-label="重置"
            disabled={!selectedUser || saveMutation.isPending}
            onClick={() => {
              if (!dirty) {
                toast.info("当前没有需要重置的修改");
                return;
              }
              setResetOpen(true);
            }}
          >
            <RotateCcw size={15} />
            <span>重置</span>
          </button>
          <button
            type="button"
            className="smn-button smn-button-primary smn-save-button"
            disabled={!selectedUser || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending ? (
              <LoaderCircle className="smn-spin" size={15} />
            ) : (
              <Save size={15} />
            )}
            <span>{saveMutation.isPending ? "保存中" : "保存配置"}</span>
          </button>
        </div>
      </div>

      <div className="smn-page-tabs-row">
        <div
          className="smn-page-tabs"
          role="tablist"
          aria-label="权限管理页面"
        >
          {[
            { key: "permissions" as const, label: "店员权限" },
            { key: "templates" as const, label: "角色模板" },
            { key: "activity" as const, label: "操作记录" },
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={cn("smn-page-tab", active && "smn-page-tab-active")}
              >
                {tab.label}
                {tab.key === "permissions" ? (
                  <span className="smn-tab-count">{staff.length}</span>
                ) : null}
                {active ? (
                  <motion.span
                    className="smn-tab-underline"
                    layoutId="staff-access-tab-underline"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : SPRING_LAYOUT
                    }
                  />
                ) : null}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="smn-guide-link"
          onClick={() => setGuideOpen(true)}
        >
          <BookOpenText size={14} />
          <span>权限配置指南</span>
          <ArrowUpRight size={12} />
        </button>
      </div>

      {query.isLoading ? (
        <div className="smn-layout">
          <Skeleton className="h-[620px] w-full rounded-xl" />
          <Skeleton className="h-[620px] w-full rounded-xl" />
        </div>
      ) : query.isError ? (
        <div className="smn-surface">
          <ErrorState
            title="店员列表没送到"
            description={getErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : staff.length === 0 ? (
        <div className="smn-surface">
          <EmptyState
            icon={UsersRound}
            title="还没有店员账号"
            description="先在用户管理中创建店员账号，再回到这里配置工作台菜单权限。"
            action={
              <Button size="sm" onClick={() => navigate("/admin/users")}>
                <Plus className="h-3.5 w-3.5" />
                前往用户管理
              </Button>
            }
            bare
          />
        </div>
      ) : (
        <>
        <div className="smn-layout">
          <aside className="smn-surface smn-employee-panel" aria-label="店员列表">
            <div className="smn-employee-panel-heading">
              <h2>
                店员列表
                <span>{staff.length}</span>
              </h2>
              <button
                type="button"
                className="smn-add-employee-button"
                aria-label="前往用户管理添加店员"
                title="前往用户管理"
                onClick={() => navigate("/admin/users")}
              >
                <Plus size={15} />
              </button>
            </div>

            <label className="smn-employee-search">
              <Search size={13} />
              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="搜索店员、昵称或门店"
                aria-label="搜索店员、昵称或门店"
              />
              {keyword ? (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => setKeyword("")}
                >
                  <X size={12} />
                </button>
              ) : null}
            </label>

            <div className="smn-employee-filter">
              <Store size={12} />
              <div>
                <CustomSelect
                  value={storeFilter}
                  onChange={setStoreFilter}
                  options={storeOptions}
                  aria-label="按门店筛选"
                  className="smn-store-select"
                />
              </div>
              <span>{filteredStaff.length} 位店员</span>
            </div>

            <div className="smn-employee-list">
              {filteredStaff.length === 0 ? (
                <div className="smn-empty-employees">
                  <UsersRound size={20} />
                  <p>没有找到店员</p>
                  <span>换一个关键词或门店试试</span>
                  <button type="button" onClick={clearFilters}>
                    清除筛选
                  </button>
                </div>
              ) : (
                filteredStaff.map((item) => {
                  const active = item.userId === selectedUserId;
                  const enabledCount = enabledCountFor(item);
                  const roleLabel = roleLabelFor(item);
                  return (
                    <button
                      key={item.userId}
                      type="button"
                      onClick={() => selectStaff(item.userId)}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "smn-employee-item",
                        active && "smn-employee-item-selected",
                      )}
                    >
                      {active ? (
                        <motion.span
                          layoutId="staff-menu-active-card"
                          className="smn-employee-selection"
                          transition={
                            reduceMotion
                              ? { duration: 0 }
                              : SPRING_LAYOUT
                          }
                        />
                      ) : null}
                      <StaffAvatar
                        name={item.nickname || item.username}
                        avatarUrl={item.avatarUrl}
                      />
                      <span className="smn-employee-item-copy">
                        <span className="smn-employee-name">
                          <span>{item.nickname || item.username}</span>
                          {active && dirty ? (
                            <span
                              className="smn-unsaved-dot"
                              title="有未保存修改"
                            />
                          ) : null}
                        </span>
                        <span className="smn-employee-store">
                          {item.storeName || "未绑定门店"}
                        </span>
                      </span>
                      <span className="smn-employee-item-meta">
                        <span>{roleLabel}</span>
                        <span>
                          {enabledCount}
                          <span className="smn-count-slash">
                            {" "}/ {item.menus.length}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="smn-employee-panel-tip">
              <ShieldCheck className="smn-tip-symbol" />
              <h3>细致授权，安心协作</h3>
              <p>
                只授予工作所需的权限，
                <br />
                让每位伙伴都能专注所长。
              </p>
              <button type="button" onClick={() => setGuideOpen(true)}>
                了解权限规则
                <ArrowRight size={13} />
              </button>
            </div>
          </aside>

          <section
            className="smn-surface smn-permissions-panel"
            aria-label="权限配置"
          >
            {!selectedUser ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-14 w-2/3" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <>
                <header className="smn-selected-employee-header">
                  <div className="smn-selected-employee-info">
                    <StaffAvatar
                      name={selectedUser.nickname || selectedUser.username}
                      avatarUrl={selectedUser.avatarUrl}
                      large
                    />
                    <div>
                      <div className="smn-selected-employee-name">
                        <h2 title={selectedDisplayName}>
                          {selectedDisplayName}
                        </h2>
                        <span title={`@${selectedUser.username}`}>
                          @{selectedUser.username}
                        </span>
                      </div>
                      <div className="smn-selected-employee-description">
                        <Store size={12} />
                        <span>{selectedUser.storeName || "未绑定门店"}</span>
                        <span className="smn-description-divider" />
                        <span>{activeRole?.name ?? "自定义权限"}</span>
                      </div>
                    </div>
                  </div>
                  <div
                    className={cn(
                      "smn-sync-state",
                      dirty && "smn-sync-state-dirty",
                    )}
                    title={`最近保存 ${formatMoment(selectedUser.updatedAt)}`}
                  >
                    {dirty ? (
                      <span className="smn-unsaved-dot" />
                    ) : (
                      <CheckCircle2 size={13} />
                    )}
                    <span>
                      {dirty ? "有未保存的修改" : "配置已保存"}
                    </span>
                  </div>
                </header>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeTab}
                    initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -3 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { duration: DURATION.base, ease: EASE_OUT_SOFT }
                    }
                    className="flex min-h-0 flex-1 flex-col"
                  >
                    {activeTab === "permissions" ? (
                      <>
                        <div className="smn-menu-toolbar">
                          <div
                            className="smn-category-tabs"
                            role="tablist"
                            aria-label="菜单分组"
                          >
                            {[
                              { key: "all", label: "全部菜单", count: totalMenus },
                              ...groups.map((group) => ({
                                key: group.label,
                                label: group.label,
                                count: group.menus.length,
                              })),
                            ].map((group) => {
                              const active = menuGroup === group.key;
                              return (
                                <button
                                  key={group.key}
                                  type="button"
                                  role="tab"
                                  aria-selected={active}
                                  onClick={() => setMenuGroup(group.key)}
                                  className={cn(
                                    "smn-category-tab",
                                    active && "smn-category-active",
                                  )}
                                >
                                  {group.label}
                                  <span>{group.count}</span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="smn-menu-tools">
                            {showMenuSearch ? (
                              <motion.div
                                key="menu-search"
                                initial={
                                  reduceMotion
                                    ? false
                                    : { opacity: 0, x: 6 }
                                }
                                animate={{ opacity: 1, x: 0 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { duration: DURATION.base, ease: EASE_OUT_SOFT }
                    }
                              >
                                <div className="smn-menu-search-input">
                                  <Search size={13} />
                                  <input
                                    ref={menuSearchRef}
                                    value={menuKeyword}
                                    onChange={(event) =>
                                      setMenuKeyword(event.target.value)
                                    }
                                    placeholder="搜索菜单"
                                    aria-label="搜索菜单"
                                  />
                                  <button
                                    type="button"
                                    aria-label="关闭菜单搜索"
                                    onClick={() => {
                                      setMenuKeyword("");
                                      setShowMenuSearch(false);
                                    }}
                                  >
                                    <X size={13} />
                                  </button>
                                </div>
                              </motion.div>
                            ) : (
                              <button
                                type="button"
                                className="smn-icon-button"
                                aria-label="搜索菜单"
                                title="搜索菜单"
                                onClick={() => setShowMenuSearch(true)}
                              >
                                <Search size={16} />
                              </button>
                            )}

                            <DropdownMenu
                              triggerLabel="批量设置菜单"
                              contentClassName="w-52"
                              trigger={
                                <span
                                  className="smn-icon-button"
                                  aria-hidden
                                >
                                  <MoreHorizontal size={19} />
                                </span>
                              }
                            >
                              <DropdownLabel>批量设置当前列表</DropdownLabel>
                              <DropdownItem
                                onClick={() => bulkUpdate("on")}
                                disabled={visibleMenus.length === 0}
                              >
                                <Check className="h-3.5 w-3.5" />
                                全部开启
                              </DropdownItem>
                              <DropdownItem
                                onClick={() => bulkUpdate("readonly")}
                                disabled={visibleMenus.length === 0}
                              >
                                <Eye className="h-3.5 w-3.5" />
                                全部设为只读
                              </DropdownItem>
                              <DropdownSeparator />
                              <DropdownItem
                                onClick={() => bulkUpdate("off")}
                                disabled={visibleMenus.length === 0}
                              >
                                <X className="h-3.5 w-3.5" />
                                关闭可选菜单
                              </DropdownItem>
                            </DropdownMenu>
                          </div>
                        </div>

                        <div className="smn-permission-grid smn-table-column-heading">
                          <span>
                            菜单名称
                            <span className="smn-enabled-summary">
                              已开启 {enabledMenus} / {totalMenus}
                            </span>
                          </span>
                          <span>权限范围</span>
                          <span className="smn-actions-heading">可用操作</span>
                          <span className="smn-switch-heading">可见</span>
                        </div>

                        <div className="smn-permission-scroll">
                          {visibleMenus.length === 0 ? (
                            <div className="smn-empty-menus">
                              <Search size={22} />
                              <h3>没有匹配的菜单</h3>
                              <p>试试调整关键词，或切换到其他菜单分组。</p>
                              <button
                                type="button"
                                className="smn-text-link"
                                onClick={() => {
                                  setMenuKeyword("");
                                  setMenuGroup("all");
                                }}
                              >
                                查看全部菜单
                                <ArrowRight size={11} />
                              </button>
                            </div>
                          ) : (
                            visibleGroups.map((group) => (
                              <div
                                key={group.label}
                                className="smn-permission-group"
                              >
                                <div className="smn-group-label">
                                  <span>{group.label}</span>
                                  <span>{group.menus.length}</span>
                                </div>
                                {group.menus.map((menu) => {
                                  const config = draftMap.get(menu.key) ?? {
                                    key: menu.key,
                                    enabled: menu.enabled,
                                    scope: menu.scope,
                                  };
                                  const Icon = menuIcons[menu.key];
                                  const labels = actionLabelsFor(
                                    menu,
                                    config.scope,
                                  );
                                  return (
                                    <div
                                      key={menu.key}
                                      className={cn(
                                        "smn-permission-grid smn-permission-row",
                                        !config.enabled &&
                                          "smn-permission-off",
                                      )}
                                    >
                                      <div className="smn-menu-identity">
                                        <span
                                          className={cn(
                                            "smn-menu-icon",
                                            menu.key === "staff.ai" &&
                                              "smn-menu-icon-ai",
                                          )}
                                        >
                                          <Icon
                                            size={17}
                                            strokeWidth={1.6}
                                          />
                                        </span>
                                        <div className="smn-menu-copy">
                                          <div className="smn-menu-name">
                                            <span title={menu.path}>
                                              {menu.label}
                                            </span>
                                            {menu.required ? (
                                              <span className="smn-required-label">
                                                <LockKeyhole size={9} />
                                                必选
                                              </span>
                                            ) : null}
                                          </div>
                                          <p>{menu.description}</p>
                                        </div>
                                      </div>

                                      <div
                                        className={cn(
                                          "smn-level-select",
                                          (!config.enabled ||
                                            menu.required) &&
                                            "smn-level-select-fixed",
                                        )}
                                      >
                                        <CustomSelect
                                          value={config.scope}
                                          onChange={(value) =>
                                            handleScopeChange(
                                              menu,
                                              value as StaffMenuScope,
                                            )
                                          }
                                          options={scopeOptionsFor(
                                            menu.maxScope,
                                          )}
                                          disabled={
                                            !config.enabled || menu.required
                                          }
                                          aria-label={`${menu.label}权限范围`}
                                          className="smn-level-trigger"
                                        />
                                      </div>

                                      <div
                                        className="smn-action-list"
                                        title={labels.join("、")}
                                      >
                                        {config.enabled ? (
                                          labels.length > 0 ? (
                                            labels.map((label) => (
                                              <span key={label}>{label}</span>
                                            ))
                                          ) : (
                                            <span>暂无操作</span>
                                          )
                                        ) : (
                                          <span className="smn-not-enabled">
                                            未开启
                                          </span>
                                        )}
                                      </div>

                                      <div className="smn-switch-cell">
                                        <button
                                          type="button"
                                          role="switch"
                                          aria-checked={config.enabled}
                                          aria-label={`${menu.label}菜单可见`}
                                          disabled={menu.required}
                                          title={
                                            menu.required
                                              ? "系统必选菜单，始终开启"
                                              : config.enabled
                                                ? "点击关闭此菜单"
                                                : "点击开启此菜单"
                                          }
                                          onClick={() =>
                                            handleToggleMenu(
                                              menu,
                                              !config.enabled,
                                            )
                                          }
                                          className={cn(
                                            "smn-switch",
                                            config.enabled &&
                                              "smn-switch-on",
                                          )}
                                        >
                                          <motion.span
                                            animate={{
                                              x: config.enabled ? 16 : 0,
                                            }}
                                            transition={
                                              reduceMotion
                                                ? { duration: 0 }
                                                : SPRING_LAYOUT
                                            }
                                          />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ))
                          )}
                        </div>

                        <footer className="smn-permission-panel-footer">
                          <div>
                            <LockKeyhole size={13} />
                            <span>
                              门店与 AI 助手为系统必选菜单，始终保持开启。
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setGuideOpen(true)}
                            aria-label="了解必选菜单规则"
                            title={
                              dirty
                                ? "有未保存的修改"
                                : `最近保存 ${formatMoment(
                                    selectedUser.updatedAt,
                                  )}`
                            }
                          >
                            <CircleHelp size={14} />
                          </button>
                        </footer>
                      </>
                    ) : null}

                    {activeTab === "templates" ? (
                      <div className="smn-templates-content">
                        <div className="smn-section-intro smn-section-intro-with-action">
                          <div>
                            <p className="smn-section-intro-eyebrow">
                              A GOOD PLACE TO START
                            </p>
                            <h3>从角色出发，让授权更简单</h3>
                            <p>
                              为{selectedDisplayName}
                              选择一个起点，之后依然可以自由调整。
                            </p>
                          </div>
                          <button
                            type="button"
                            className="smn-button smn-button-secondary smn-template-create"
                            onClick={openCreateTemplate}
                            disabled={!selectedUser}
                          >
                            <Plus size={14} />
                            新建模板
                          </button>
                        </div>

                        {templatesQuery.isLoading ? (
                          <div className="smn-template-skeletons">
                            {[0, 1, 2].map((row) => (
                              <div key={row} className="smn-template-skeleton">
                                <Skeleton className="h-[42px] w-[42px] rounded-[10px]" />
                                <div className="flex-1 space-y-2">
                                  <Skeleton className="h-3.5 w-32" />
                                  <Skeleton className="h-3 w-3/4" />
                                </div>
                                <Skeleton className="h-8 w-20 rounded-md" />
                              </div>
                            ))}
                          </div>
                        ) : templatesQuery.isError ? (
                          <div className="py-6">
                            <ErrorState
                              compact
                              title="角色模板没送到"
                              description={getErrorMessage(templatesQuery.error)}
                              onRetry={() => void templatesQuery.refetch()}
                            />
                          </div>
                        ) : templates.length === 0 ? (
                          <div className="smn-empty-menus">
                            <Sparkles size={26} strokeWidth={1.4} />
                            <h3>还没有角色模板</h3>
                            <p>从当前店员的配置开始，创建你的第一个模板。</p>
                            <button
                              type="button"
                              className="smn-text-link"
                              onClick={openCreateTemplate}
                            >
                              新建模板
                              <ArrowRight size={11} />
                            </button>
                          </div>
                        ) : (
                          templates.map((template) => {
                            const TemplateIcon =
                              templateIconMap[template.icon] ?? ShieldCheck;
                            return (
                              <div
                                key={template.id}
                                className="smn-template-row"
                              >
                                <span
                                  className={cn(
                                    "smn-template-icon",
                                    templateToneClasses[template.tone] ??
                                      "smn-avatar-sage",
                                  )}
                                >
                                  <TemplateIcon
                                    size={22}
                                    strokeWidth={1.5}
                                  />
                                </span>
                                <div className="smn-template-copy">
                                  <h4>
                                    {template.name}
                                    <span>
                                      {enabledCountOf(template)} 项菜单
                                    </span>
                                  </h4>
                                  <p>{template.description || "暂无说明"}</p>
                                  <button
                                    type="button"
                                    className="smn-template-preview"
                                    onClick={() =>
                                      setPreviewTemplate(template)
                                    }
                                  >
                                    查看权限明细
                                    <ArrowUpRight size={11} />
                                  </button>
                                </div>
                                <div className="smn-template-actions">
                                  <button
                                    type="button"
                                    className="smn-button smn-button-secondary smn-template-apply"
                                    onClick={() => applyTemplate(template)}
                                  >
                                    应用模板
                                    <ArrowRight size={13} />
                                  </button>
                                  <DropdownMenu
                                    triggerLabel="模板操作"
                                    contentClassName="w-36"
                                    trigger={
                                      <span
                                        className="smn-template-more"
                                        aria-hidden
                                      >
                                        <MoreHorizontal size={17} />
                                      </span>
                                    }
                                  >
                                    <DropdownItem
                                      onClick={() => openEditTemplate(template)}
                                    >
                                      <PencilLine className="h-3.5 w-3.5" />
                                      编辑模板
                                    </DropdownItem>
                                    <DropdownSeparator />
                                    <DropdownItem
                                      onClick={() => setDeleteTemplate(template)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      删除模板
                                    </DropdownItem>
                                  </DropdownMenu>
                                </div>
                              </div>
                            );
                          })
                        )}

                        <div className="smn-template-bottom-note">
                          <ShieldCheck size={15} />
                          <span>
                            模板仅调整菜单权限，不会更改店员身份或所属门店。
                          </span>
                        </div>
                      </div>
                    ) : null}

                    {activeTab === "activity" ? (
                      <div className="smn-activity-content">
                        <div className="smn-activity-toolbar">
                          <div>
                            <h3>每一次调整，都有迹可循</h3>
                            <p>查看门店伙伴的权限变更记录</p>
                          </div>
                          <button
                            type="button"
                            className="smn-button smn-button-secondary"
                            disabled={activityTotal === 0 || activityExporting}
                            onClick={() => void exportActivity()}
                          >
                            {activityExporting ? (
                              <LoaderCircle
                                size={14}
                                className="animate-spin"
                              />
                            ) : (
                              <Download size={14} />
                            )}
                            {activityExporting ? "导出中…" : "导出记录"}
                          </button>
                        </div>

                        <div
                          className="smn-activity-filter"
                          role="group"
                          aria-label="筛选操作记录"
                        >
                          <button
                            type="button"
                            aria-pressed={activityFilter === "all"}
                            onClick={() => {
                              setActivityFilter("all");
                              setActivityPage(1);
                            }}
                            className={cn(
                              activityFilter === "all" &&
                                "smn-activity-filter-active",
                            )}
                          >
                            全部店员
                          </button>
                          <button
                            type="button"
                            aria-pressed={activityFilter === "selected"}
                            onClick={() => {
                              setActivityFilter("selected");
                              setActivityPage(1);
                            }}
                            className={cn(
                              activityFilter === "selected" &&
                                "smn-activity-filter-active",
                            )}
                          >
                            仅看{selectedDisplayName}
                          </button>
                          <span>{activityTotal} 条记录</span>
                        </div>

                        <div className="smn-activity-list">
                          {logQuery.isLoading ? (
                            <div className="space-y-3 py-5">
                              <Skeleton className="h-16 w-full" />
                              <Skeleton className="h-16 w-full" />
                              <Skeleton className="h-16 w-full" />
                            </div>
                          ) : logQuery.isError ? (
                            <div className="py-5">
                              <ErrorState
                                compact
                                title="操作记录没送到"
                                description={getErrorMessage(logQuery.error)}
                                onRetry={() => void logQuery.refetch()}
                              />
                            </div>
                          ) : activityLogs.length === 0 ? (
                            <div className="smn-empty-menus">
                              <Clock3 size={28} strokeWidth={1.4} />
                              <h3>暂无操作记录</h3>
                              <p>保存权限调整后，记录会显示在这里。</p>
                            </div>
                          ) : (
                            activityLogs.map((log) => {
                              const targetId = targetUserIdOf(log);
                              const detail = parseStaffMenuDetail(log);
                              const target = targetId
                                ? staffById.get(targetId)
                                : null;
                              const targetName = target
                                ? target.nickname || target.username
                                : detail?.targetName ||
                                  (targetId
                                    ? `店员 #${targetId}`
                                    : "未知店员");
                              return (
                                <div
                                  key={log.id}
                                  className="smn-activity-entry"
                                >
                                  <span
                                    className={cn(
                                      "smn-activity-entry-icon",
                                      log.success !== 1 &&
                                        "smn-activity-failure",
                                    )}
                                  >
                                    <ShieldCheck size={16} />
                                  </span>
                                  <div className="smn-activity-entry-copy">
                                    <div>
                                      <strong>{log.username}</strong>
                                      <span>保存了</span>
                                      <span className="smn-activity-target">
                                        {targetName}
                                      </span>
                                      <span>的菜单权限</span>
                                    </div>
                                    <p>
                                      {log.success === 1
                                        ? detail?.summary || "配置已生效"
                                        : log.errorMessage || "保存失败"}
                                    </p>
                                    {log.success === 1 && detail ? (
                                      <>
                                        <div className="smn-activity-stats">
                                          <span>
                                            启用{" "}
                                            <strong>
                                              {detail.enabled ?? 0}
                                            </strong>
                                            /{detail.total ?? 0}
                                          </span>
                                          <span>
                                            只读 {detail.readOnly ?? 0}
                                          </span>
                                          <span>
                                            可维护 {detail.maintain ?? 0}
                                          </span>
                                          <span>
                                            全部 {detail.full ?? 0}
                                          </span>
                                        </div>
                                        {(detail.changes?.length ?? 0) > 0 ? (
                                          <div className="smn-activity-changes">
                                            {detail.changes?.map(
                                              (change, index) => (
                                                <span
                                                  key={`${change.label}-${index}`}
                                                >
                                                  {change.label}
                                                  <em>{change.from}</em>
                                                  <ArrowRight size={9} />
                                                  <strong>
                                                    {change.to}
                                                  </strong>
                                                </span>
                                              ),
                                            )}
                                          </div>
                                        ) : null}
                                      </>
                                    ) : null}
                                    <div className="smn-activity-meta">
                                      <span>{log.requestMethod}</span>
                                      <span>{log.durationMs} ms</span>
                                      <span className="font-mono">
                                        {log.ip}
                                      </span>
                                    </div>
                                    <time
                                      title={formatFullMoment(
                                        log.createdAt,
                                      )}
                                    >
                                      {formatActivityMoment(log.createdAt)}
                                    </time>
                                  </div>
                                  {log.success === 1 ? (
                                    <CheckCircle2
                                      className="smn-activity-success"
                                      size={14}
                                    />
                                  ) : (
                                    <X
                                      className="smn-activity-failure"
                                      size={14}
                                    />
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>

                        <Pagination
                          className="smn-activity-pagination"
                          page={activityPage}
                          pages={activityPages}
                          total={activityTotal}
                          pageSize={activityPageSize}
                          pageSizeOptions={PAGE_SIZE_OPTIONS.standard}
                          onPageChange={setActivityPage}
                          onPageSizeChange={(next) => {
                            setActivityPageSize(next);
                            setActivityPage(1);
                          }}
                        />

                        <div className="smn-template-bottom-note">
                          <LockKeyhole size={13} />
                          <span>操作记录由系统统一保存，可导出留档。</span>
                        </div>
                      </div>
                    ) : null}
                  </motion.div>
                </AnimatePresence>
              </>
            )}
          </section>
        </div>
        <div className="smn-workspace-footer">
          <span>
            <ShieldCheck size={12} />
            所有修改仅对当前店员生效，保存后将记录在操作日志中
          </span>
          <span>
            <Clock3 size={12} />
            最近保存于{" "}
            {selectedUser ? formatMoment(selectedUser.updatedAt) : "尚未保存"}
          </span>
        </div>
        </>
      )}

      <Dialog
        open={guideOpen}
        onOpenChange={setGuideOpen}
        title="让权限，恰到好处"
        description="按需分配，安心协作。花间集帮你把每一份权限安排妥当。"
        size="lg"
        className="smn-guide-dialog"
        headerClassName="smn-guide-dialog-header"
        contentClassName="smn-guide-dialog-content"
        footerClassName="smn-guide-dialog-footer"
        footer={
          <button
            type="button"
            className="smn-guide-done"
            onClick={() => setGuideOpen(false)}
          >
            了解了
            <Check size={15} strokeWidth={2.2} />
          </button>
        }
      >
        <div className="smn-guide-list">
          {[
            {
              icon: Eye,
              title: "只读",
              tag: "查看，不做更改",
              description:
                "可以浏览页面与相关信息，不能新增、编辑或删除内容。",
            },
            {
              icon: PencilLine,
              title: "可维护",
              tag: "满足日常协作",
              description:
                "可以查看、新增与编辑，并按页面能力处理订单、调整库存或回复客户；不包含删除。",
            },
            {
              icon: ShieldCheck,
              title: "全部权限",
              tag: "完整操作范围",
              description:
                "拥有页面支持的全部操作，包含删除等敏感操作，请谨慎分配。",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="smn-guide-row">
                <span className="smn-guide-row-icon">
                  <Icon size={19} />
                </span>
                <div>
                  <div className="smn-guide-row-head">
                    <h3>{item.title}</h3>
                    <span>{item.tag}</span>
                  </div>
                  <p>{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="smn-guide-required">
          <LockKeyhole size={17} />
          <p>
            <strong>关于系统必选菜单</strong>
            <span>
              「我的门店」与「AI 履约助手」用于提供基础门店信息与智能协作，系统会始终开启，无法手动关闭。
            </span>
          </p>
        </div>

        <p className="smn-guide-outro">
          配置保存后立即对店员生效，并写入系统操作日志。
        </p>
      </Dialog>

      <Dialog
        open={previewTemplate !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewTemplate(null);
        }}
        title={previewTemplate ? `${previewTemplate.name} · 权限明细` : "角色模板"}
        description={
          previewTemplate
            ? `启用 ${enabledCountOf(previewTemplate)} 项菜单，应用后仅修改当前草稿。`
            : undefined
        }
        icon={
          previewTemplate ? (
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl",
                templateToneClasses[previewTemplate.tone] ?? "smn-avatar-sage",
              )}
            >
              {PreviewTemplateIcon ? (
                <PreviewTemplateIcon className="h-[18px] w-[18px]" />
              ) : null}
            </span>
          ) : undefined
        }
        size="lg"
        footer={
          previewTemplate ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewTemplate(null)}
              >
                关闭
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  applyTemplate(previewTemplate);
                  setPreviewTemplate(null);
                }}
              >
                应用这个模板
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : null
        }
      >
        {previewTemplate ? (
          <div className="space-y-4">
            <p className="text-xs leading-5 text-muted-foreground">
              {previewTemplate.description || "暂无说明"}
            </p>
            <div className="space-y-3">
              {previewGroups.map((group) => (
                <div key={group.label}>
                  <p className="mb-1.5 text-[10px] font-medium text-muted-foreground">
                    {group.label}
                  </p>
                  <div className="overflow-hidden rounded-xl border border-border/60">
                    {group.items.map(({ menu, config }) => {
                      const Icon = menuIcons[menu.key];
                      return (
                        <div
                          key={menu.key}
                          className={cn(
                            "flex items-center gap-3 border-b border-border/50 px-3.5 py-2.5 last:border-b-0",
                            !config.enabled && "bg-muted/15",
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-7 w-7 items-center justify-center rounded-lg",
                              config.enabled
                                ? "bg-muted text-foreground"
                                : "bg-muted/50 text-muted-foreground",
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={cn(
                                "text-[11px] font-medium",
                                !config.enabled && "text-muted-foreground",
                              )}
                            >
                              {menu.label}
                            </p>
                            <p className="truncate text-[9px] text-muted-foreground">
                              {menu.description}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[9px] font-medium",
                              config.enabled
                                ? "bg-primary/10 text-primary"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {config.enabled
                              ? scopeOptions.find(
                                  (option) => option.value === config.scope,
                                )?.label
                              : "未包含"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={templateEditor !== null}
        onOpenChange={(open) => {
          if (!open) closeTemplateEditor();
        }}
        title={
          templateEditor?.mode === "edit" ? "编辑角色模板" : "新建角色模板"
        }
        description={
          templateEditor?.mode === "edit"
            ? "调整模板的菜单与操作范围，已应用该模板的店员不会被改动。"
            : "从当前店员的配置开始，保存后可在模板列表中随时应用。"
        }
        icon={
          templateForm ? (
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl",
                templateToneClasses[templateForm.tone] ?? "smn-avatar-sage",
              )}
            >
              {(() => {
                const EditorIcon = templateIconMap[templateForm.icon];
                return <EditorIcon className="h-[18px] w-[18px]" />;
              })()}
            </span>
          ) : undefined
        }
        size="xl"
        className="smn-template-editor-dialog"
        footer={
          templateForm ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={closeTemplateEditor}
              >
                取消
              </Button>
              <Button
                type="button"
                size="sm"
                loading={templateMutation.isPending}
                disabled={!templateForm.name.trim()}
                onClick={submitTemplate}
              >
                保存模板
              </Button>
            </>
          ) : null
        }
      >
        {templateForm ? (
          <div className="smn-template-form">
            <div className="smn-template-form-grid">
              <label className="smn-template-field">
                <span>
                  模板名称
                  <em>{templateForm.name.length}/30</em>
                </span>
                <input
                  value={templateForm.name}
                  maxLength={30}
                  placeholder="例如：晚班花艺师"
                  onChange={(event) =>
                    setTemplateForm((current) =>
                      current
                        ? { ...current, name: event.target.value }
                        : current,
                    )
                  }
                />
              </label>
              <div className="smn-template-field">
                <span>图标</span>
                <CustomSelect
                  value={templateForm.icon}
                  onChange={(value) =>
                    setTemplateForm((current) =>
                      current
                        ? {
                            ...current,
                            icon: value as StaffMenuTemplateIcon,
                          }
                        : current,
                    )
                  }
                  options={templateIconOptions}
                  aria-label="模板图标"
                />
              </div>
              <div className="smn-template-field">
                <span>色调</span>
                <CustomSelect
                  value={templateForm.tone}
                  onChange={(value) =>
                    setTemplateForm((current) =>
                      current
                        ? {
                            ...current,
                            tone: value as StaffMenuTemplateTone,
                          }
                        : current,
                    )
                  }
                  options={templateToneOptions}
                  aria-label="模板色调"
                />
              </div>
            </div>

            <label className="smn-template-field smn-template-field-wide">
              <span>
                模板说明
                <em>{templateForm.description.length}/200</em>
              </span>
              <textarea
                value={templateForm.description}
                maxLength={200}
                rows={2}
                placeholder="简单说明这个模板适合哪些伙伴"
                onChange={(event) =>
                  setTemplateForm((current) =>
                    current
                      ? { ...current, description: event.target.value }
                      : current,
                  )
                }
              />
            </label>

            <div className="smn-template-editor-menus">
              <div className="smn-template-editor-heading">
                <span>菜单权限</span>
                <span>
                  已开启 {editorEnabledCount} / {templateForm.menus.length}
                </span>
              </div>
              {groups.map((group) => (
                <div key={group.label} className="smn-template-editor-group">
                  <p>{group.label}</p>
                  {group.menus.map((menu) => {
                    const config = templateForm.menus.find(
                      (item) => item.key === menu.key,
                    );
                    if (!config) return null;
                    const Icon = menuIcons[menu.key];
                    return (
                      <div
                        key={menu.key}
                        className={cn(
                          "smn-template-editor-row",
                          !config.enabled && "smn-template-editor-row-off",
                        )}
                      >
                        <span className="smn-template-editor-icon">
                          <Icon size={15} strokeWidth={1.6} />
                        </span>
                        <div className="smn-template-editor-copy">
                          <strong>{menu.label}</strong>
                          {menu.required ? (
                            <em>
                              <LockKeyhole size={9} />
                              必选
                            </em>
                          ) : null}
                        </div>
                        <div className="smn-template-editor-scope">
                          <CustomSelect
                            value={config.scope}
                            onChange={(value) =>
                              changeTemplateScope(
                                menu,
                                value as StaffMenuScope,
                              )
                            }
                            options={scopeOptionsFor(menu.maxScope)}
                            disabled={!config.enabled || menu.required}
                            aria-label={`${menu.label}权限范围`}
                            className="smn-template-editor-scope-trigger"
                          />
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={config.enabled}
                          aria-label={`${menu.label}菜单可见`}
                          disabled={menu.required}
                          onClick={() =>
                            toggleTemplateMenu(menu, !config.enabled)
                          }
                          className={cn(
                            "smn-switch",
                            config.enabled && "smn-switch-on",
                          )}
                        >
                          <motion.span
                            animate={{ x: config.enabled ? 16 : 0 }}
                            transition={
                              reduceMotion
                                ? { duration: 0 }
                                : SPRING_LAYOUT
                            }
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={deleteTemplate !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTemplate(null);
        }}
        title={
          deleteTemplate ? `删除「${deleteTemplate.name}」？` : "删除角色模板？"
        }
        description="删除后无法恢复。已经应用该模板的店员权限不会被修改。"
        icon={
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-500/10 text-red-600 dark:text-red-300">
            <Trash2 className="h-[18px] w-[18px]" />
          </span>
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteTemplate(null)}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={deleteTemplateMutation.isPending}
              onClick={() =>
                deleteTemplate && deleteTemplateMutation.mutate(deleteTemplate)
              }
            >
              删除模板
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-muted/30 px-3.5 py-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="text-[11px] leading-5 text-muted-foreground">
            删除只影响模板列表，不会改变任何店员的现有菜单权限。
          </p>
        </div>
      </Dialog>

      <Dialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="重置未保存的修改？"
        description={
          selectedUser
            ? `将恢复「${selectedDisplayName}」上一次保存的权限配置，当前未保存的更改会被丢弃。其他店员不会受到影响。`
            : undefined
        }
        icon={
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300">
            <RotateCcw className="h-[18px] w-[18px]" />
          </span>
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setResetOpen(false)}
            >
              继续编辑
            </Button>
            <Button type="button" size="sm" onClick={resetDraft}>
              确认重置
            </Button>
          </>
        }
      >
        {selectedUser ? (
          <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
            <RotateCcw size={20} className="shrink-0" />
            <span>
              恢复至 {formatMoment(selectedUser.updatedAt)} 的配置
            </span>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={pendingChange !== null}
        onOpenChange={(open) => {
          if (!open) setPendingChange(null);
        }}
        title="切换店员？"
        description="当前店员还有未保存的权限调整，切换后这些修改会丢失。"
        icon={
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300">
            <UsersRound className="h-[18px] w-[18px]" />
          </span>
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPendingChange(null)}
            >
              继续编辑
            </Button>
            <Button type="button" size="sm" onClick={confirmPendingChange}>
              放弃并切换
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-muted/30 px-3.5 py-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="text-[11px] leading-5 text-muted-foreground">
            建议先保存当前配置，再切换到其他店员。
          </p>
        </div>
      </Dialog>
    </div>
  );
}
