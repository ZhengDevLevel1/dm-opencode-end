import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpenText,
  Boxes,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Eye,
  Flower2,
  Headphones,
  LayoutDashboard,
  Leaf,
  LoaderCircle,
  LockKeyhole,
  Menu,
  MoreHorizontal,
  Package,
  PencilLine,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  Tag,
  Truck,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  GROUPS,
  LEVEL_LABELS,
  MENUS,
  ROLES,
  STORES,
  actionsFor,
  enabledCount,
  formatTime,
  loadWorkspace,
  makePermissions,
  permissionsEqual,
  persistWorkspace,
} from "./data";
import type {
  AuditEntry,
  Employee,
  GroupId,
  MenuItem,
  PermissionLevel,
  RoleId,
} from "./data";

type TabId = "permissions" | "templates" | "activity";
type ModalId =
  "guide" | "add" | "reset" | "profile" | "module" | "preview" | null;
type PopoverId = "store" | "notifications" | "account" | "bulk" | null;

const MENU_ICONS: Record<string, LucideIcon> = {
  products: Package,
  catalog: Flower2,
  tags: Tag,
  metrics: SlidersHorizontal,
  orders: Truck,
  inventory: Boxes,
  service: Headphones,
  insights: UsersRound,
  coupons: Tag,
  store: Store,
  ai: Sparkles,
};
const ROLE_ICONS: Record<RoleId, LucideIcon> = {
  manager: ShieldCheck,
  florist: Flower2,
  service: Headphones,
  courier: Truck,
};

function BrandMark() {
  return (
    <svg
      width="37"
      height="37"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="currentColor" strokeWidth="1.45">
        {[0, 60, 120, 180, 240, 300].map((rotation) => (
          <ellipse
            key={rotation}
            cx="20"
            cy="12.5"
            rx="4.8"
            ry="8"
            transform={`rotate(${rotation} 20 20)`}
          />
        ))}
        <circle cx="20" cy="20" r="3.4" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}

function Avatar({
  employee,
  large = false,
}: {
  employee: Employee;
  large?: boolean;
}) {
  return (
    <span
      className={`avatar avatar-${employee.color} ${large ? "avatar-large" : ""}`}
      aria-hidden="true"
    >
      {employee.avatar}
    </span>
  );
}

function Dialog({
  title,
  description,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return createPortal(
    <motion.div
      className="dialog-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.section
        ref={panel}
        className={`dialog ${wide ? "dialog-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? `${titleId}-description` : undefined}
        tabIndex={-1}
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98 }}
        transition={{ duration: 0.2 }}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
          if (event.key !== "Tab") return;
          const elements = panel.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]',
          );
          if (!elements?.length) return;
          const first = elements[0];
          const last = elements[elements.length - 1];
          if (
            event.shiftKey &&
            (document.activeElement === first ||
              document.activeElement === panel.current)
          ) {
            event.preventDefault();
            last.focus();
          } else if (
            !event.shiftKey &&
            (document.activeElement === last ||
              document.activeElement === panel.current)
          ) {
            event.preventDefault();
            first.focus();
          }
        }}
      >
        <button
          className="icon-button dialog-close"
          aria-label="关闭弹窗"
          onClick={onClose}
        >
          <X size={19} />
        </button>
        <h2 id={titleId}>{title}</h2>
        {description && (
          <p className="dialog-description" id={`${titleId}-description`}>
            {description}
          </p>
        )}
        {children}
      </motion.section>
    </motion.div>,
    document.body,
  );
}

function PermissionRow({
  menu,
  employee,
  onUpdate,
  locked = false,
}: {
  menu: MenuItem;
  employee: Employee;
  locked?: boolean;
  onUpdate: (
    menuId: string,
    patch: { enabled?: boolean; level?: PermissionLevel },
  ) => void;
}) {
  const permission = employee.permissions[menu.id];
  const Icon = MENU_ICONS[menu.id];
  return (
    <div
      className={`permission-row permission-grid ${permission.enabled ? "" : "permission-off"}`}
    >
      <div className="menu-identity">
        <span className={`menu-icon ${menu.id === "ai" ? "menu-icon-ai" : ""}`}>
          <Icon size={17} strokeWidth={1.6} />
        </span>
        <div className="menu-copy">
          <div className="menu-name">
            <span title={menu.path}>{menu.name}</span>
            {menu.required && (
              <span className="required-label">
                <LockKeyhole size={9} />
                必选
              </span>
            )}
          </div>
          <p>{menu.description}</p>
        </div>
      </div>
      <div
        className={`level-select ${!permission.enabled || menu.levels.length === 1 ? "level-select-fixed" : ""}`}
      >
        <select
          aria-label={`${menu.name}权限范围`}
          value={permission.level}
          disabled={locked || !permission.enabled || menu.levels.length === 1}
          onChange={(event) =>
            onUpdate(menu.id, { level: event.target.value as PermissionLevel })
          }
        >
          {menu.levels.map((level) => (
            <option key={level} value={level}>
              {LEVEL_LABELS[level]}
            </option>
          ))}
        </select>
        <ChevronDown size={13} aria-hidden="true" />
      </div>
      <div className="action-list">
        {permission.enabled ? (
          actionsFor(menu, permission.level).map((action) => (
            <span key={action}>{action}</span>
          ))
        ) : (
          <span className="not-enabled">未开启</span>
        )}
      </div>
      <div className="switch-cell">
        <button
          type="button"
          className={`switch ${permission.enabled ? "switch-on" : ""}`}
          role="switch"
          aria-checked={permission.enabled}
          aria-label={`${menu.name}菜单可见`}
          disabled={locked || menu.required}
          title={
            menu.required
              ? "系统必选菜单，始终开启"
              : permission.enabled
                ? "点击关闭此菜单"
                : "点击开启此菜单"
          }
          onClick={() => onUpdate(menu.id, { enabled: !permission.enabled })}
        >
          <motion.span
            animate={{ x: permission.enabled ? 16 : 0 }}
            transition={{ type: "spring", stiffness: 560, damping: 35 }}
          />
        </button>
      </div>
    </div>
  );
}

function AddEmployeeForm({
  onSubmit,
  onCancel,
  existing,
}: {
  onSubmit: (values: {
    name: string;
    username: string;
    store: string;
    role: RoleId;
  }) => void;
  onCancel: () => void;
  existing: Employee[];
}) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [store, setStore] = useState("xuhui");
  const [role, setRole] = useState<RoleId>("florist");
  const [error, setError] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError("请填写店员姓名。");
    if (!/^[a-z][a-z0-9_.-]{2,24}$/i.test(username.trim()))
      return setError("账号需以字母开头，使用 3 至 25 位字母、数字或下划线。");
    if (
      existing.some(
        (employee) =>
          employee.username.toLowerCase() === username.trim().toLowerCase(),
      )
    )
      return setError("此账号已被使用，请换一个账号。");
    onSubmit({ name: name.trim(), username: username.trim(), store, role });
  }
  return (
    <form onSubmit={submit} className="employee-form">
      <label>
        店员姓名
        <input
          autoComplete="off"
          placeholder="例如：林小满"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={12}
          required
        />
      </label>
      <label>
        登录账号
        <span className="input-prefix">
          <span>@</span>
          <input
            autoComplete="off"
            placeholder="例如 linxiaoman"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
        </span>
        <small>用于识别店员的唯一账号，创建后不可修改</small>
      </label>
      <div className="form-two-columns">
        <label>
          所属门店
          <select
            value={store}
            onChange={(event) => setStore(event.target.value)}
          >
            {STORES.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          初始角色
          <select
            value={role}
            onChange={(event) => setRole(event.target.value as RoleId)}
          >
            {ROLES.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="form-note">
        <ShieldCheck size={15} />
        将根据所选角色自动分配初始权限，之后可单独调整。
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button
          className="button button-secondary"
          type="button"
          onClick={onCancel}
        >
          取消
        </button>
        <button className="button button-primary" type="submit">
          <Plus size={15} />
          添加店员
        </button>
      </div>
    </form>
  );
}

export default function App() {
  const [initial] = useState(loadWorkspace);
  const [employees, setEmployees] = useState<Employee[]>(initial.employees);
  const [savedEmployees, setSavedEmployees] = useState<Employee[]>(
    initial.employees,
  );
  const [logs, setLogs] = useState<AuditEntry[]>(initial.logs);
  const [managerName, setManagerName] = useState(initial.managerName);
  const [profileName, setProfileName] = useState(initial.managerName);
  const [selectedId, setSelectedId] = useState(initial.employees[0].id);
  const [activeTab, setActiveTab] = useState<TabId>("permissions");
  const [category, setCategory] = useState<GroupId | "all">("all");
  const [staffSearch, setStaffSearch] = useState("");
  const [storeFilter, setStoreFilter] = useState("all");
  const [menuSearch, setMenuSearch] = useState("");
  const [showMenuSearch, setShowMenuSearch] = useState(false);
  const [modal, setModal] = useState<ModalId>(null);
  const [popover, setPopover] = useState<PopoverId>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [notificationsRead, setNotificationsRead] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    kind: "success" | "info";
  } | null>(null);
  const [previewRole, setPreviewRole] = useState<RoleId>("manager");
  const [moduleGroup, setModuleGroup] = useState<GroupId | "all">("all");
  const [logFilter, setLogFilter] = useState("all");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const menuSearchInput = useRef<HTMLInputElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const employee =
    employees.find((item) => item.id === selectedId) ?? employees[0];
  const savedEmployee = savedEmployees.find((item) => item.id === employee.id);
  const dirty = !permissionsEqual(employee, savedEmployee);
  const anyDirty = employees.some(
    (item) =>
      !permissionsEqual(
        item,
        savedEmployees.find((saved) => saved.id === item.id),
      ),
  );
  const count = enabledCount(employee);
  const store = STORES.find((item) => item.id === employee.store)!;
  const role = ROLES.find((item) => item.id === employee.role)!;
  const visibleEmployees = employees.filter((item) => {
    const storeName =
      STORES.find((candidate) => candidate.id === item.store)?.fullName ?? "";
    const query = staffSearch.trim().toLowerCase();
    return (
      (storeFilter === "all" || item.store === storeFilter) &&
      `${item.name} ${item.username} ${storeName}`.toLowerCase().includes(query)
    );
  });
  const filteredMenus = MENUS.filter(
    (menu) =>
      (category === "all" || menu.group === category) &&
      `${menu.name} ${menu.description} ${menu.path}`
        .toLowerCase()
        .includes(menuSearch.toLowerCase().trim()),
  );

  const notify = useCallback(
    (message: string, kind: "success" | "info" = "success") => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({ message, kind });
      toastTimer.current = setTimeout(() => setToast(null), 3600);
    },
    [],
  );

  const save = useCallback(async () => {
    if (savingRef.current) return;
    if (!dirty) return notify("当前配置已是最新，无需重复保存。", "info");
    savingRef.current = true;
    setSaving(true);
    const snapshot: Employee = { ...employee, updatedAt: Date.now() };
    const changedCount = MENUS.filter(
      (menu) =>
        !savedEmployee ||
        snapshot.permissions[menu.id].enabled !==
          savedEmployee.permissions[menu.id].enabled ||
        snapshot.permissions[menu.id].level !==
          savedEmployee.permissions[menu.id].level,
    ).length;
    await new Promise((resolve) => setTimeout(resolve, 550));
    const nextSaved = savedEmployees.map((item) =>
      item.id === snapshot.id ? snapshot : item,
    );
    const entry: AuditEntry = {
      id: crypto.randomUUID(),
      employee: snapshot.name,
      action: "更新菜单权限",
      detail: `调整了 ${changedCount} 项菜单配置，当前已开启 ${enabledCount(snapshot)} 项菜单`,
      actor: managerName,
      createdAt: Date.now(),
    };
    const nextLogs = [entry, ...logs];
    if (persistWorkspace(nextSaved, nextLogs, managerName)) {
      setSavedEmployees(nextSaved);
      setEmployees((current) =>
        current.map((item) =>
          item.id === snapshot.id
            ? { ...item, updatedAt: snapshot.updatedAt }
            : item,
        ),
      );
      setLogs(nextLogs);
      notify(`${snapshot.name}的权限配置已保存`);
    } else notify("浏览器存储空间不可用，请检查隐私或存储设置后重试。", "info");
    setSaving(false);
    savingRef.current = false;
  }, [
    dirty,
    employee,
    savedEmployee,
    savedEmployees,
    managerName,
    logs,
    notify,
  ]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save();
      }
      if (event.key === "Escape") {
        setPopover(null);
        setMobileOpen(false);
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (anyDirty) event.preventDefault();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target as HTMLElement).closest("[data-popover]"))
        setPopover(null);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [save, anyDirty]);

  useEffect(() => {
    scrollArea.current?.scrollTo({ top: 0 });
  }, [category, selectedId, menuSearch]);
  useEffect(() => {
    if (showMenuSearch) menuSearchInput.current?.focus();
  }, [showMenuSearch]);
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const sidebar = document.getElementById("main-sidebar");
    const focusFrame = requestAnimationFrame(() => {
      sidebar?.querySelector<HTMLElement>(".sidebar-close")?.focus();
    });
    const closeOnDesktop = () => {
      if (window.innerWidth >= 960) setMobileOpen(false);
    };
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const elements =
        sidebar?.querySelectorAll<HTMLElement>("button, a[href]");
      if (!elements?.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", trapFocus);
    window.addEventListener("resize", closeOnDesktop);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.body.style.overflow = overflow;
      previous?.focus();
      window.removeEventListener("keydown", trapFocus);
      window.removeEventListener("resize", closeOnDesktop);
    };
  }, [mobileOpen]);

  function updatePermission(
    menuId: string,
    patch: { enabled?: boolean; level?: PermissionLevel },
  ) {
    if (saving) return;
    setEmployees((current) =>
      current.map((item) =>
        item.id === selectedId
          ? {
              ...item,
              permissions: {
                ...item.permissions,
                [menuId]: { ...item.permissions[menuId], ...patch },
              },
            }
          : item,
      ),
    );
  }

  function bulkUpdate(mode: "on" | "off" | "read") {
    if (saving) return;
    setEmployees((current) =>
      current.map((item) =>
        item.id === selectedId
          ? {
              ...item,
              permissions: Object.fromEntries(
                MENUS.map((menu) => {
                  const permission = item.permissions[menu.id];
                  if (
                    menu.required ||
                    !filteredMenus.some((filtered) => filtered.id === menu.id)
                  )
                    return [menu.id, permission];
                  return [
                    menu.id,
                    mode === "read"
                      ? {
                          ...permission,
                          level: menu.levels.includes("read")
                            ? "read"
                            : permission.level,
                        }
                      : { ...permission, enabled: mode === "on" },
                  ];
                }),
              ),
            }
          : item,
      ),
    );
    setPopover(null);
    notify(
      mode === "read"
        ? "当前分组已设为只读，保存后生效。"
        : mode === "on"
          ? "当前分组的菜单已全部开启，保存后生效。"
          : "当前分组已关闭，系统必选菜单保持开启。",
      "info",
    );
  }

  function applyTemplate(roleId: RoleId) {
    if (saving) return;
    setEmployees((current) =>
      current.map((item) =>
        item.id === selectedId
          ? { ...item, permissions: makePermissions(roleId) }
          : item,
      ),
    );
    setActiveTab("permissions");
    setCategory("all");
    setMenuSearch("");
    setModal(null);
    notify(
      `已应用「${ROLES.find((item) => item.id === roleId)!.name}」模板，保存后生效。`,
      "info",
    );
  }

  function resetChanges() {
    if (savingRef.current) return;
    if (savedEmployee)
      setEmployees((current) =>
        current.map((item) =>
          item.id === selectedId
            ? {
                ...item,
                permissions: structuredClone(savedEmployee.permissions),
              }
            : item,
        ),
      );
    setModal(null);
    notify("已恢复至上次保存的权限配置。");
  }

  function addEmployee(values: {
    name: string;
    username: string;
    store: string;
    role: RoleId;
  }) {
    if (savingRef.current) return notify("请等待当前配置保存完成。", "info");
    const newEmployee: Employee = {
      ...values,
      id: crypto.randomUUID(),
      avatar: values.name.slice(-1),
      color: ROLES.find((item) => item.id === values.role)!.color,
      permissions: makePermissions(values.role),
      updatedAt: Date.now(),
    };
    const entry: AuditEntry = {
      id: crypto.randomUUID(),
      employee: values.name,
      action: "添加新店员",
      detail: `添加至${STORES.find((item) => item.id === values.store)!.name}，并分配${ROLES.find((item) => item.id === values.role)!.name}角色`,
      actor: managerName,
      createdAt: Date.now(),
    };
    const nextSaved = [...savedEmployees, newEmployee];
    const nextLogs = [entry, ...logs];
    if (!persistWorkspace(nextSaved, nextLogs, managerName))
      return notify("无法保存新店员，请检查浏览器存储设置。", "info");
    setEmployees((current) => [...current, newEmployee]);
    setSavedEmployees(nextSaved);
    setLogs(nextLogs);
    setSelectedId(newEmployee.id);
    setStoreFilter("all");
    setStaffSearch("");
    setCategory("all");
    setActiveTab("permissions");
    setModal(null);
    notify(`已添加店员${values.name}，并分配初始权限。`);
  }

  function openModule(group: GroupId | "all") {
    setModuleGroup(group);
    setModal("module");
    setMobileOpen(false);
  }

  function changeStore(value: string) {
    setStoreFilter(value);
    setStaffSearch("");
    if (value !== "all" && employee.store !== value) {
      const first = employees.find((item) => item.store === value);
      if (first) setSelectedId(first.id);
    }
    setPopover(null);
  }

  function exportLogs() {
    const rows = logs.filter(
      (entry) => logFilter === "all" || entry.employee === employee.name,
    );
    const escape = (value: string) =>
      `"${(/^[=+\-@\t\r]/.test(value) ? "'" + value : value).replace(/"/g, '""')}"`;
    const csv =
      "\uFEFF" +
      [
        ["操作时间", "操作人", "店员", "操作类型", "详情"],
        ...rows.map((entry) => [
          new Date(entry.createdAt).toLocaleString("zh-CN"),
          entry.actor,
          entry.employee,
          entry.action,
          entry.detail,
        ]),
      ]
        .map((row) => row.map(escape).join(","))
        .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `huajianji-permission-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      anchor.remove();
    }, 1000);
    notify("操作记录已导出。");
  }

  const tabs: { id: TabId; label: string }[] = [
    { id: "permissions", label: "店员权限" },
    { id: "templates", label: "角色模板" },
    { id: "activity", label: "操作记录" },
  ];
  const previewTemplate = ROLES.find((item) => item.id === previewRole)!;

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              className="mobile-sidebar-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
          )}
        </AnimatePresence>
        <aside
          className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}
          id="main-sidebar"
        >
          <button
            className="sidebar-close icon-button"
            aria-label="关闭导航"
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
          <a
            className="brand"
            href="#"
            aria-label="花间集管理空间"
            onClick={(event) => {
              event.preventDefault();
              setActiveTab("permissions");
              setCategory("all");
              setMobileOpen(false);
            }}
          >
            <span className="brand-symbol">
              <BrandMark />
            </span>
            <span className="brand-wordmark">
              <strong>花间集</strong>
              <span>HUAJIANJI</span>
            </span>
          </a>
          <div className="workspace-label">
            <span>门店管理空间</span>
            <span className="workspace-dot" />
          </div>
          <nav className="main-nav" aria-label="主导航">
            <button className="nav-item" onClick={() => openModule("all")}>
              <LayoutDashboard />
              <span>工作台</span>
            </button>
            <span className="nav-section-label">经营管理</span>
            <button className="nav-item" onClick={() => openModule("products")}>
              <Package />
              <span>商品管理</span>
              <ChevronRight className="nav-arrow" />
            </button>
            <button className="nav-item" onClick={() => openModule("orders")}>
              <Truck />
              <span>订单与库存</span>
              <ChevronRight className="nav-arrow" />
            </button>
            <button
              className="nav-item"
              onClick={() => openModule("customers")}
            >
              <UsersRound />
              <span>客户管理</span>
              <ChevronRight className="nav-arrow" />
            </button>
            <button className="nav-item" onClick={() => openModule("store")}>
              <Store />
              <span>门店管理</span>
              <ChevronRight className="nav-arrow" />
            </button>
            <span className="nav-section-label nav-section-settings">
              组织与设置
            </span>
            <button
              className="nav-item nav-parent-active"
              onClick={() => setSettingsOpen(!settingsOpen)}
              aria-expanded={settingsOpen}
            >
              <Settings2 />
              <span>系统设置</span>
              <ChevronDown
                className={`nav-arrow ${settingsOpen ? "" : "nav-arrow-closed"}`}
              />
            </button>
            <AnimatePresence initial={false}>
              {settingsOpen && (
                <motion.div
                  className="nav-children"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                >
                  <button
                    className="nav-child"
                    onClick={() => openModule("store")}
                  >
                    门店信息
                  </button>
                  <button
                    className="nav-child nav-child-active"
                    aria-current="page"
                    onClick={() => {
                      setActiveTab("permissions");
                      setMobileOpen(false);
                    }}
                  >
                    <span className="active-nav-dot" />
                    店员菜单权限
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-botanical" aria-hidden="true">
              <svg viewBox="0 0 180 100" fill="none">
                <path
                  d="M105 99C89 79 73 57 76 21M91 79C114 79 133 63 135 43C111 44 97 59 91 79ZM80 56C59 58 42 44 39 26C61 27 75 39 80 56ZM76 33C90 24 96 13 92 2C77 10 73 21 76 33Z"
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
                <path
                  d="M91 79L120 57M80 56L51 36M76 33L87 12"
                  stroke="currentColor"
                  strokeWidth=".8"
                />
              </svg>
            </div>
            <p className="sidebar-motto">让经营，像花开一样从容。</p>
            <button
              className="sidebar-help"
              onClick={() => {
                setModal("guide");
                setMobileOpen(false);
              }}
            >
              <CircleHelp size={17} />
              <span>帮助与支持</span>
              <ArrowUpRight size={14} />
            </button>
            <div className="sidebar-version">
              <span>花间集管理后台</span>
              <span>v2.4.0</span>
            </div>
          </div>
        </aside>

        <div className="workspace">
          <header className="topbar">
            <div className="topbar-left">
              <button
                className="icon-button mobile-menu-button"
                aria-label="打开导航"
                aria-expanded={mobileOpen}
                aria-controls="main-sidebar"
                onClick={() => setMobileOpen(true)}
              >
                <Menu size={21} />
              </button>
              <div className="breadcrumb">
                <span>系统设置</span>
                <ChevronRight size={13} />
                <span>店员与权限</span>
              </div>
            </div>
            <div className="topbar-actions">
              <div className="popover-container store-picker" data-popover>
                <button
                  className="topbar-store"
                  onClick={() =>
                    setPopover(popover === "store" ? null : "store")
                  }
                  aria-expanded={popover === "store"}
                >
                  <Store size={16} />
                  <span>
                    花间集 ·{" "}
                    {storeFilter === "all"
                      ? "管理空间"
                      : STORES.find((item) => item.id === storeFilter)!.name}
                  </span>
                  <ChevronDown size={13} />
                </button>
                <AnimatePresence>
                  {popover === "store" && (
                    <motion.div
                      className="popover store-popover"
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                    >
                      <p className="popover-label">切换门店视角</p>
                      {[{ id: "all", name: "全部门店" }, ...STORES].map(
                        (item) => (
                          <button
                            className={`popover-option ${storeFilter === item.id ? "popover-option-selected" : ""}`}
                            key={item.id}
                            onClick={() => changeStore(item.id)}
                          >
                            <Store size={15} />
                            <span>{item.name}</span>
                            {storeFilter === item.id && <Check size={15} />}
                          </button>
                        ),
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <span className="topbar-divider" />
              <div className="popover-container" data-popover>
                <button
                  className="icon-button notification-button"
                  aria-label="通知"
                  onClick={() =>
                    setPopover(
                      popover === "notifications" ? null : "notifications",
                    )
                  }
                >
                  <Bell size={19} />
                  {!notificationsRead && <span className="notification-dot" />}
                </button>
                <AnimatePresence>
                  {popover === "notifications" && (
                    <motion.div
                      className="popover notification-popover"
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                    >
                      <div className="notification-heading">
                        <strong>消息通知</strong>
                        <button onClick={() => setNotificationsRead(true)}>
                          <CheckCheck size={14} />
                          全部已读
                        </button>
                      </div>
                      <button
                        className={`notification-item ${notificationsRead ? "" : "notification-unread"}`}
                        onClick={() => {
                          setNotificationsRead(true);
                          setActiveTab("activity");
                          setPopover(null);
                        }}
                      >
                        <span className="notification-icon">
                          <ShieldCheck size={17} />
                        </span>
                        <span>
                          <strong>权限配置已保存</strong>
                          <p>店员的最新权限已保存，可前往操作记录查看。</p>
                          <small>
                            {formatTime(logs[0]?.createdAt ?? Date.now())}
                          </small>
                        </span>
                      </button>
                      <div className="notification-item">
                        <span className="notification-icon">
                          <Leaf size={17} />
                        </span>
                        <span>
                          <strong>欢迎来到花间集</strong>
                          <p>从细致的权限管理开始，让门店协作更安心。</p>
                          <small>系统消息</small>
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <div className="popover-container" data-popover>
                <button
                  className="account-button"
                  onClick={() =>
                    setPopover(popover === "account" ? null : "account")
                  }
                  aria-label="账户菜单"
                >
                  <span className="account-avatar">
                    {managerName.slice(-1)}
                  </span>
                  <ChevronDown size={12} />
                </button>
                <AnimatePresence>
                  {popover === "account" && (
                    <motion.div
                      className="popover account-popover"
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                    >
                      <div className="account-summary">
                        <strong>{managerName}</strong>
                        <span>超级管理员 · 全部门店</span>
                      </div>
                      <button
                        className="popover-option"
                        onClick={() => {
                          setProfileName(managerName);
                          setModal("profile");
                          setPopover(null);
                        }}
                      >
                        <UserRound size={15} />
                        <span>个人设置</span>
                        <ChevronRight size={14} />
                      </button>
                      <button
                        className="popover-option"
                        onClick={() => {
                          setModal("guide");
                          setPopover(null);
                        }}
                      >
                        <CircleHelp size={15} />
                        <span>权限使用帮助</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </header>

          <main className="main-content">
            <motion.div
              className="page-heading"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div>
                <div className="page-eyebrow">TEAM & ACCESS</div>
                <h1>店员菜单权限</h1>
                <p>为每位店员配置可见菜单与操作范围，让门店协作井然有序。</p>
              </div>
              <div className="page-actions">
                <button
                  className="button button-secondary reset-button"
                  aria-label="重置"
                  disabled={saving}
                  onClick={() =>
                    dirty
                      ? setModal("reset")
                      : notify("当前没有需要重置的修改。", "info")
                  }
                >
                  <RotateCcw size={15} />
                  <span>重置</span>
                </button>
                <button
                  className="button button-primary save-button"
                  onClick={() => void save()}
                  disabled={saving}
                >
                  {saving ? (
                    <LoaderCircle className="spin" size={15} />
                  ) : (
                    <Save size={15} />
                  )}
                  <span>{saving ? "保存中" : "保存配置"}</span>
                </button>
              </div>
            </motion.div>

            <div className="page-tabs-row">
              <div
                className="page-tabs"
                role="tablist"
                aria-label="权限管理页面"
                onKeyDown={(event) => {
                  const index = tabs.findIndex((tab) => tab.id === activeTab);
                  let next = index;
                  if (event.key === "ArrowRight")
                    next = (index + 1) % tabs.length;
                  else if (event.key === "ArrowLeft")
                    next = (index - 1 + tabs.length) % tabs.length;
                  else if (event.key === "Home") next = 0;
                  else if (event.key === "End") next = tabs.length - 1;
                  else return;
                  event.preventDefault();
                  setActiveTab(tabs[next].id);
                  document.getElementById(`tab-${tabs[next].id}`)?.focus();
                }}
              >
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    id={`tab-${tab.id}`}
                    role="tab"
                    tabIndex={activeTab === tab.id ? 0 : -1}
                    aria-controls={`panel-${tab.id}`}
                    aria-selected={activeTab === tab.id}
                    className={`page-tab ${activeTab === tab.id ? "page-tab-active" : ""}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.label}
                    {tab.id === "permissions" && (
                      <span className="tab-count">{employees.length}</span>
                    )}
                    {activeTab === tab.id && (
                      <motion.span
                        className="tab-underline"
                        layoutId="page-tab-underline"
                        transition={{
                          type: "spring",
                          stiffness: 450,
                          damping: 36,
                        }}
                      />
                    )}
                  </button>
                ))}
              </div>
              <button className="guide-link" onClick={() => setModal("guide")}>
                <BookOpenText size={14} />
                <span>权限配置指南</span>
                <ArrowUpRight size={12} />
              </button>
            </div>

            <motion.div
              className="permissions-layout"
              initial={{ opacity: 0, y: 13 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.09 }}
            >
              <section className="employee-panel surface" aria-label="店员列表">
                <div className="employee-panel-heading">
                  <h2>
                    店员列表<span>{employees.length}</span>
                  </h2>
                  <button
                    className="icon-button add-employee-button"
                    aria-label="添加店员"
                    disabled={saving}
                    onClick={() => setModal("add")}
                  >
                    <Plus size={18} />
                  </button>
                </div>
                <div className="employee-search">
                  <Search size={15} />
                  <input
                    aria-label="搜索店员"
                    placeholder="搜索店员、昵称或门店"
                    value={staffSearch}
                    onChange={(event) => setStaffSearch(event.target.value)}
                  />
                  {staffSearch && (
                    <button
                      aria-label="清空店员搜索"
                      onClick={() => setStaffSearch("")}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <div className="employee-filter">
                  <Store size={12} />
                  <select
                    aria-label="按门店筛选店员"
                    value={storeFilter}
                    onChange={(event) => changeStore(event.target.value)}
                  >
                    <option value="all">全部门店</option>
                    {STORES.map((item) => (
                      <option value={item.id} key={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={12} />
                  <span>{visibleEmployees.length} 位店员</span>
                </div>
                <div className="employee-list">
                  {visibleEmployees.map((item) => {
                    const itemDirty = !permissionsEqual(
                      item,
                      savedEmployees.find((saved) => saved.id === item.id),
                    );
                    return (
                      <button
                        key={item.id}
                        className={`employee-item ${selectedId === item.id ? "employee-item-selected" : ""}`}
                        onClick={() => setSelectedId(item.id)}
                        aria-pressed={selectedId === item.id}
                      >
                        {selectedId === item.id && (
                          <motion.span
                            className="employee-selection"
                            layoutId="employee-selection"
                            transition={{
                              type: "spring",
                              stiffness: 400,
                              damping: 36,
                            }}
                          />
                        )}
                        <Avatar employee={item} />
                        <span className="employee-item-copy">
                          <span className="employee-name">
                            <span title={item.name}>{item.name}</span>
                            {itemDirty && (
                              <span
                                className="unsaved-dot"
                                title="有未保存的修改"
                              />
                            )}
                          </span>
                          <span className="employee-store">
                            {
                              STORES.find(
                                (candidate) => candidate.id === item.store,
                              )!.name
                            }
                          </span>
                        </span>
                        <span className="employee-item-meta">
                          <span>
                            {
                              ROLES.find(
                                (candidate) => candidate.id === item.role,
                              )!.name
                            }
                          </span>
                          <span>
                            {enabledCount(item)}
                            <span className="count-slash">
                              {" "}
                              / {MENUS.length}
                            </span>
                          </span>
                        </span>
                      </button>
                    );
                  })}
                  {visibleEmployees.length === 0 && (
                    <div className="empty-employees">
                      <UsersRound size={26} strokeWidth={1.4} />
                      <p>没有找到这位店员</p>
                      <span>试试其他姓名或门店</span>
                      <button
                        onClick={() => {
                          setStaffSearch("");
                          setStoreFilter("all");
                        }}
                      >
                        清空筛选
                      </button>
                    </div>
                  )}
                </div>
                <div className="employee-panel-tip">
                  <span className="tip-symbol">
                    <ShieldCheck size={21} strokeWidth={1.5} />
                  </span>
                  <h3>细致授权，安心协作</h3>
                  <p>
                    只授予工作所需的权限，
                    <br />
                    让每位伙伴都能专注所长。
                  </p>
                  <button onClick={() => setModal("guide")}>
                    了解权限规则
                    <ArrowRight size={13} />
                  </button>
                </div>
              </section>

              <section
                className="permissions-panel surface"
                id={`panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`tab-${activeTab}`}
              >
                <div className="selected-employee-header">
                  <div className="selected-employee-info">
                    <Avatar employee={employee} large />
                    <div>
                      <div className="selected-employee-name">
                        <h2 title={employee.name}>{employee.name}</h2>
                        <span title={`@${employee.username}`}>
                          @{employee.username}
                        </span>
                      </div>
                      <div className="selected-employee-description">
                        <Store size={12} />
                        <span>{store.fullName}</span>
                        <span className="description-divider" />
                        <span>{role.name}</span>
                      </div>
                    </div>
                  </div>
                  <div
                    className={`sync-state ${dirty ? "sync-state-dirty" : ""}`}
                  >
                    {dirty ? (
                      <span className="unsaved-dot" />
                    ) : (
                      <CheckCircle2 size={13} />
                    )}
                    <span>{dirty ? "有未保存的修改" : "配置已保存"}</span>
                  </div>
                </div>

                {activeTab === "permissions" && (
                  <>
                    <div className="menu-toolbar">
                      <div
                        className={`category-tabs ${showMenuSearch ? "category-tabs-searching" : ""}`}
                        aria-label="菜单分类"
                      >
                        {[{ id: "all", name: "全部菜单" }, ...GROUPS].map(
                          (group) => (
                            <button
                              key={group.id}
                              className={
                                category === group.id ? "category-active" : ""
                              }
                              onClick={() =>
                                setCategory(group.id as GroupId | "all")
                              }
                            >
                              {group.name}
                              {group.id === "all" && (
                                <span>{MENUS.length}</span>
                              )}
                            </button>
                          ),
                        )}
                      </div>
                      <div className="menu-tools">
                        {showMenuSearch ? (
                          <div className="menu-search-input">
                            <Search size={13} />
                            <input
                              ref={menuSearchInput}
                              placeholder="搜索菜单"
                              aria-label="搜索菜单"
                              value={menuSearch}
                              onChange={(event) =>
                                setMenuSearch(event.target.value)
                              }
                            />
                            <button
                              aria-label="关闭菜单搜索"
                              onClick={() => {
                                setMenuSearch("");
                                setShowMenuSearch(false);
                              }}
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <button
                            className="icon-button"
                            aria-label="搜索菜单"
                            title="搜索菜单"
                            onClick={() => setShowMenuSearch(true)}
                          >
                            <Search size={16} />
                          </button>
                        )}
                        <div
                          className="popover-container bulk-container"
                          data-popover
                        >
                          <button
                            className="icon-button"
                            aria-label="批量设置权限"
                            title="批量设置权限"
                            disabled={
                              saving ||
                              !filteredMenus.some((menu) => !menu.required)
                            }
                            onClick={() =>
                              setPopover(popover === "bulk" ? null : "bulk")
                            }
                          >
                            <MoreHorizontal size={19} />
                          </button>
                          <AnimatePresence>
                            {popover === "bulk" && (
                              <motion.div
                                className="popover bulk-popover"
                                initial={{ opacity: 0, y: -5 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                              >
                                <p className="popover-label">
                                  批量设置当前分组
                                </p>
                                <button
                                  className="popover-option"
                                  onClick={() => bulkUpdate("on")}
                                >
                                  <CheckCircle2 size={15} />
                                  <span>全部开启</span>
                                </button>
                                <button
                                  className="popover-option"
                                  onClick={() => bulkUpdate("read")}
                                >
                                  <Eye size={15} />
                                  <span>全部设为只读</span>
                                </button>
                                <div className="popover-separator" />
                                <button
                                  className="popover-option"
                                  onClick={() => bulkUpdate("off")}
                                >
                                  <X size={15} />
                                  <span>关闭可选菜单</span>
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    </div>
                    <div className="table-column-heading permission-grid">
                      <span>
                        菜单名称
                        <span className="enabled-summary">
                          已开启 {count} / {MENUS.length}
                        </span>
                      </span>
                      <span>权限范围</span>
                      <span className="actions-heading">可用操作</span>
                      <span className="switch-heading">可见</span>
                    </div>
                    <div className="permission-scroll" ref={scrollArea}>
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                          key={`${category}-${employee.id}-${menuSearch}`}
                          className="permission-groups"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.14 }}
                        >
                          {GROUPS.map((group) => {
                            const menus = filteredMenus.filter(
                              (menu) => menu.group === group.id,
                            );
                            if (!menus.length) return null;
                            return (
                              <div className="permission-group" key={group.id}>
                                <div className="group-label">
                                  <span>{group.name}</span>
                                  <span>{menus.length}</span>
                                </div>
                                {menus.map((menu) => (
                                  <PermissionRow
                                    key={menu.id}
                                    menu={menu}
                                    employee={employee}
                                    onUpdate={updatePermission}
                                    locked={saving}
                                  />
                                ))}
                              </div>
                            );
                          })}
                          {!filteredMenus.length && (
                            <div className="empty-menus">
                              <Search size={28} strokeWidth={1.4} />
                              <h3>没有找到相关菜单</h3>
                              <p>换个关键词试试，或查看全部菜单。</p>
                              <button
                                className="text-link"
                                onClick={() => {
                                  setMenuSearch("");
                                  setCategory("all");
                                }}
                              >
                                查看全部菜单
                                <ArrowRight size={13} />
                              </button>
                            </div>
                          )}
                        </motion.div>
                      </AnimatePresence>
                    </div>
                    <div className="permission-panel-footer">
                      <div>
                        <LockKeyhole size={13} />
                        <span>
                          门店与 AI 助手为系统必选菜单，始终保持开启。
                        </span>
                      </div>
                      <button
                        onClick={() => setModal("guide")}
                        aria-label="了解必选菜单规则"
                      >
                        <CircleHelp size={14} />
                      </button>
                    </div>
                  </>
                )}

                {activeTab === "templates" && (
                  <div className="templates-content">
                    <div className="section-intro">
                      <span className="section-intro-eyebrow">
                        A GOOD PLACE TO START
                      </span>
                      <h3>从角色出发，让授权更简单</h3>
                      <p>
                        为{employee.name}选择一个起点，之后依然可以自由调整。
                      </p>
                    </div>
                    <div className="template-list">
                      {ROLES.map((template) => {
                        const Icon = ROLE_ICONS[template.id];
                        return (
                          <div className="template-row" key={template.id}>
                            <span
                              className={`template-icon avatar-${template.color}`}
                            >
                              <Icon size={22} strokeWidth={1.5} />
                            </span>
                            <div className="template-copy">
                              <h4>
                                {template.name}
                                <span>{template.menus.length} 项菜单</span>
                              </h4>
                              <p>{template.description}</p>
                              <button
                                className="template-preview"
                                onClick={() => {
                                  setPreviewRole(template.id);
                                  setModal("preview");
                                }}
                              >
                                查看权限明细
                                <ArrowUpRight size={11} />
                              </button>
                            </div>
                            <button
                              className="button button-secondary template-apply"
                              disabled={saving}
                              onClick={() => applyTemplate(template.id)}
                            >
                              应用模板
                              <ArrowRight size={13} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    <div className="template-bottom-note">
                      <ShieldCheck size={15} />
                      <span>
                        模板仅调整菜单权限，不会更改店员身份或所属门店。
                      </span>
                    </div>
                  </div>
                )}

                {activeTab === "activity" && (
                  <div className="activity-content">
                    <div className="activity-toolbar">
                      <div>
                        <h3>每一次调整，都有迹可循</h3>
                        <p>查看门店伙伴的权限变更记录</p>
                      </div>
                      <button
                        className="button button-secondary"
                        onClick={exportLogs}
                      >
                        <ArrowDownToLine size={14} />
                        导出记录
                      </button>
                    </div>
                    <div className="activity-filter">
                      <button
                        className={
                          logFilter === "all" ? "activity-filter-active" : ""
                        }
                        onClick={() => setLogFilter("all")}
                      >
                        全部店员
                      </button>
                      <button
                        className={
                          logFilter === "current"
                            ? "activity-filter-active"
                            : ""
                        }
                        onClick={() => setLogFilter("current")}
                      >
                        仅看{employee.name}
                      </button>
                      <span>
                        {
                          logs.filter(
                            (entry) =>
                              logFilter === "all" ||
                              entry.employee === employee.name,
                          ).length
                        }{" "}
                        条记录
                      </span>
                    </div>
                    <div className="activity-list">
                      {logs
                        .filter(
                          (entry) =>
                            logFilter === "all" ||
                            entry.employee === employee.name,
                        )
                        .map((entry) => (
                          <div className="activity-entry" key={entry.id}>
                            <span className="activity-entry-icon">
                              {entry.action === "添加新店员" ? (
                                <UserRound size={16} />
                              ) : (
                                <ShieldCheck size={16} />
                              )}
                            </span>
                            <div className="activity-entry-copy">
                              <div>
                                <strong>{entry.actor}</strong>
                                <span>{entry.action}</span>
                                <span className="activity-target">
                                  {entry.employee}
                                </span>
                              </div>
                              <p>{entry.detail}</p>
                              <time
                                dateTime={new Date(
                                  entry.createdAt,
                                ).toISOString()}
                              >
                                {formatTime(entry.createdAt)}
                              </time>
                            </div>
                            <CheckCircle2
                              size={15}
                              className="activity-success"
                            />
                          </div>
                        ))}
                      {logs.filter(
                        (entry) =>
                          logFilter === "all" ||
                          entry.employee === employee.name,
                      ).length === 0 && (
                        <div className="empty-menus">
                          <Clock3 size={28} />
                          <h3>暂无操作记录</h3>
                          <p>保存权限调整后，记录会显示在这里。</p>
                        </div>
                      )}
                    </div>
                    <div className="template-bottom-note">
                      <LockKeyhole size={13} />
                      <span>操作记录仅保存在当前浏览器，可导出留档。</span>
                    </div>
                  </div>
                )}
              </section>
            </motion.div>
            <footer className="workspace-footer">
              <span>
                <ShieldCheck size={12} />
                所有修改仅对当前店员生效，保存后将保存在此浏览器。
              </span>
              <span className="last-saved">
                <Clock3 size={12} />
                最近保存于 {formatTime(employee.updatedAt)}
              </span>
            </footer>
          </main>
        </div>
      </div>

      <AnimatePresence>
        {modal === "guide" && (
          <Dialog
            key="guide"
            title="让权限，恰到好处"
            description="按需分配，安心协作。花间集帮你把每一份权限安排妥当。"
            onClose={() => setModal(null)}
          >
            <div className="guide-levels">
              <div>
                <span className="guide-level-icon">
                  <Eye size={19} />
                </span>
                <section>
                  <h3>
                    只读<span>查看，不做更改</span>
                  </h3>
                  <p>可以浏览页面与相关信息，不能新增、编辑或删除内容。</p>
                </section>
              </div>
              <div>
                <span className="guide-level-icon">
                  <PencilLine size={19} />
                </span>
                <section>
                  <h3>
                    可维护<span>满足日常协作</span>
                  </h3>
                  <p>
                    可以查看、新增与编辑，并按页面能力处理订单、调整库存或回复客户；不包含删除。
                  </p>
                </section>
              </div>
              <div>
                <span className="guide-level-icon">
                  <ShieldCheck size={19} />
                </span>
                <section>
                  <h3>
                    全部权限<span>完整操作范围</span>
                  </h3>
                  <p>
                    拥有页面支持的全部操作，包含删除等敏感操作，请谨慎分配。
                  </p>
                </section>
              </div>
            </div>
            <div className="guide-required">
              <LockKeyhole size={17} />
              <p>
                <strong>关于系统必选菜单</strong>
                <span>
                  「我的门店」与「AI
                  履约助手」用于提供基础门店信息与智能协作，系统会始终开启，无法手动关闭。
                </span>
              </p>
            </div>
            <p className="guide-storage-note">
              当前为本地演示工作区，配置保存在此浏览器，不会连接真实门店或同步到其他设备。
            </p>
            <div className="dialog-actions">
              <button
                className="button button-primary"
                onClick={() => setModal(null)}
              >
                了解了
                <Check size={15} />
              </button>
            </div>
          </Dialog>
        )}
        {modal === "add" && (
          <Dialog
            key="add"
            title="欢迎一位新伙伴"
            description="添加店员，并为他分配合适的初始权限。"
            onClose={() => setModal(null)}
          >
            <AddEmployeeForm
              onSubmit={addEmployee}
              onCancel={() => setModal(null)}
              existing={employees}
            />
          </Dialog>
        )}
        {modal === "reset" && (
          <Dialog
            key="reset"
            title="重置未保存的修改？"
            description={`将恢复「${employee.name}」上一次保存的权限配置，当前未保存的更改会被丢弃。其他店员不会受到影响。`}
            onClose={() => setModal(null)}
          >
            <div className="reset-summary">
              <RotateCcw size={20} />
              <span>
                恢复至{" "}
                {formatTime(savedEmployee?.updatedAt ?? employee.updatedAt)}{" "}
                的配置
              </span>
            </div>
            <div className="dialog-actions">
              <button
                className="button button-secondary"
                onClick={() => setModal(null)}
              >
                继续编辑
              </button>
              <button className="button button-primary" onClick={resetChanges}>
                确认重置
              </button>
            </div>
          </Dialog>
        )}
        {modal === "profile" && (
          <Dialog
            key="profile"
            title="个人设置"
            description="更新当前管理账号的显示名称。"
            onClose={() => setModal(null)}
          >
            <form
              className="employee-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (savingRef.current)
                  return notify("请等待当前配置保存完成。", "info");
                if (!profileName.trim()) return;
                const name = profileName.trim();
                if (!persistWorkspace(savedEmployees, logs, name))
                  return notify("无法保存，请检查浏览器存储设置。", "info");
                setManagerName(name);
                setModal(null);
                notify("个人设置已更新。");
              }}
            >
              <label>
                显示名称
                <input
                  value={profileName}
                  onChange={(event) => setProfileName(event.target.value)}
                  required
                  maxLength={12}
                />
              </label>
              <label>
                账号角色
                <input value="超级管理员" disabled />
                <small>拥有全部门店的配置管理权限</small>
              </label>
              <div className="dialog-actions">
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => setModal(null)}
                >
                  取消
                </button>
                <button className="button button-primary" type="submit">
                  保存设置
                </button>
              </div>
            </form>
          </Dialog>
        )}
        {modal === "preview" && (
          <Dialog
            key="preview"
            title={`${previewTemplate.name} · 权限明细`}
            description={`该模板默认开启 ${previewTemplate.menus.length} 项菜单。应用后可根据实际工作继续调整。`}
            onClose={() => setModal(null)}
          >
            <div className="preview-menu-list">
              {MENUS.map((menu) => (
                <div
                  key={menu.id}
                  className={
                    previewTemplate.menus.includes(menu.id)
                      ? ""
                      : "preview-disabled"
                  }
                >
                  <span>
                    {previewTemplate.menus.includes(menu.id) ? (
                      <CheckCircle2 size={15} />
                    ) : (
                      <span className="preview-empty-circle" />
                    )}
                    {menu.name}
                    {menu.required && <LockKeyhole size={11} />}
                  </span>
                  <span>
                    {previewTemplate.menus.includes(menu.id)
                      ? LEVEL_LABELS[menu.defaultLevel]
                      : "未开启"}
                  </span>
                </div>
              ))}
            </div>
            <div className="dialog-actions">
              <button
                className="button button-secondary"
                onClick={() => setModal(null)}
              >
                返回
              </button>
              <button
                className="button button-primary"
                disabled={saving}
                onClick={() => applyTemplate(previewTemplate.id)}
              >
                为{employee.name}应用
                <ArrowRight size={14} />
              </button>
            </div>
          </Dialog>
        )}
        {modal === "module" && (
          <Dialog
            key="module"
            title={`${moduleGroup === "all" ? "工作空间" : GROUPS.find((group) => group.id === moduleGroup)!.name} · 访问预览`}
            description={`以下是「${employee.name}」在当前模块的菜单访问范围。`}
            onClose={() => setModal(null)}
          >
            <div className="preview-menu-list module-preview-list">
              {MENUS.filter(
                (menu) => moduleGroup === "all" || menu.group === moduleGroup,
              ).map((menu) => {
                const Icon = MENU_ICONS[menu.id];
                return (
                  <div
                    key={menu.id}
                    className={
                      employee.permissions[menu.id].enabled
                        ? ""
                        : "preview-disabled"
                    }
                  >
                    <span>
                      <Icon size={16} />
                      {menu.name}
                    </span>
                    <span>
                      {employee.permissions[menu.id].enabled
                        ? LEVEL_LABELS[employee.permissions[menu.id].level]
                        : "未开启"}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="dialog-actions">
              <button
                className="button button-secondary"
                onClick={() => setModal(null)}
              >
                关闭
              </button>
              <button
                className="button button-primary"
                onClick={() => {
                  setCategory(moduleGroup);
                  setActiveTab("permissions");
                  setMenuSearch("");
                  setModal(null);
                }}
              >
                配置此模块权限
                <ArrowRight size={14} />
              </button>
            </div>
          </Dialog>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            className={`toast toast-${toast.kind}`}
            key={toast.message}
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2 }}
          >
            <CheckCircle2 size={17} />
            <span>{toast.message}</span>
            <button onClick={() => setToast(null)} aria-label="关闭提示">
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
