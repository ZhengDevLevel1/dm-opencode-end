import { useEffect, useId, useMemo, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import {
  ChevronDown,
  ChevronsRight,
  Lock,
  LockOpen,
  PanelTop,
  Pin,
  PinOff,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { DURATION, EASE_OUT_SOFT, SPRING_LAYOUT } from "@/lib/motion";
import { getWorkbenchRoute } from "@/lib/workbench-memory";
import { preloadRoute } from "@/app/route-loaders";
import { useAuthStore } from "@/stores/auth";
import { useThemeStore } from "@/stores/theme";
import { useUiStore } from "@/stores/ui";
import { useBadgeCounts } from "./use-badge-counts";
import { useStaffMenuVisibility } from "@/hooks/use-staff-menu";
import {
  canSeeRole,
  navGroups,
  resolveWorkbench,
  resolveWorkbenchMemoryPath,
  workbenches,
  type WorkbenchKey,
} from "./nav";
import { getWorkspaceMeta } from "./workspace";
import { Button } from "@/components/ui/button";

const COLLAPSED_GROUPS_STORAGE_KEY = "flower.sidebar.collapsed-groups";
const SIDEBAR_WIDTH_MS = 340;

function loadCollapsedGroups(): string[] {
  try {
    const raw = localStorage.getItem(COLLAPSED_GROUPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}

function Brand({ expanded, workspace }: { expanded: boolean; workspace: WorkbenchKey }) {
  const info = getWorkspaceMeta(workspace);
  const Icon = info.icon;
  return (
    <div className="flex h-16 shrink-0 items-center px-2">
      <span className="grid w-12 shrink-0 place-items-center">
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl"
          style={{
            color: "var(--workspace-accent)",
            backgroundColor: "color-mix(in oklab, var(--workspace-accent) 12%, transparent)",
            boxShadow:
              "inset 0 0 0 1px color-mix(in oklab, var(--workspace-accent) 22%, transparent)",
          }}
        >
          <Icon className="h-5 w-5" strokeWidth={1.8} />
        </span>
      </span>
      <div
        className={cn(
          "min-w-0 transition-opacity duration-300",
          expanded ? "opacity-100" : "opacity-0",
        )}
      >
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold tracking-tight">{info.brandTitle}</span>
          <span
            className="rounded-full px-1.5 py-0.5 text-[9px] font-medium tracking-wide"
            style={{
              color: "var(--workspace-accent)",
              backgroundColor: "color-mix(in oklab, var(--workspace-accent) 10%, transparent)",
            }}
          >
            {info.badge}
          </span>
        </div>
        <p className="truncate text-[11px] text-muted-foreground">
          {info.brandSubtitle} · {info.brandEnglish}
        </p>
      </div>
    </div>
  );
}

function WorkbenchSwitch({ expanded }: { expanded: boolean }) {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const location = useLocation();
  const switchId = useId();
  const menuVisibility = useStaffMenuVisibility();
  const links = useMemo(
    () => workbenches.filter((item) => canSeeRole(user?.role, item.roles)),
    [user?.role],
  );
  if (!user || links.length <= 1) return null;

  const current = resolveWorkbench(location.pathname);
  const currentLabel = links.find((link) => resolveWorkbench(link.to) === current)?.label ?? "";
  const next = links[(links.findIndex((link) => resolveWorkbench(link.to) === current) + 1) % links.length];
  const targetFor = (key: WorkbenchKey, fallback: string) => {
    const effectiveFallback = key === "staff" ? menuVisibility.landingPath : fallback;
    if (key === current) return effectiveFallback;
    const stored = getWorkbenchRoute(key);
    const remembered = stored ? resolveWorkbenchMemoryPath(stored) : null;
    return remembered?.workbench === key ? remembered.path : effectiveFallback;
  };
  const nextKey = next ? resolveWorkbench(next.to) : null;
  const nextTarget = next && nextKey ? targetFor(nextKey, next.to) : "/";

  return (
    <div className="px-2 pb-3">
      <div className="relative h-9">
        <div
          className={cn(
            "absolute inset-0 flex items-center transition-opacity duration-300",
            expanded ? "pointer-events-none opacity-0" : "opacity-100",
          )}
          aria-hidden={expanded}
        >
          <button
            type="button"
            onClick={() => navigate(nextTarget)}
            tabIndex={expanded ? -1 : undefined}
            className="flex h-9 w-12 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent/40"
            aria-label={next ? `当前${currentLabel}，切换到${next.label}` : "切换工作台"}
            title={next ? `当前${currentLabel} · 点击切换到${next.label}` : "切换工作台"}
          >
            <ChevronsRight className="h-4 w-4 shrink-0" />
          </button>
        </div>
        <div
          className={cn(
            "absolute inset-0 flex items-center transition-opacity duration-300",
            expanded ? "opacity-100" : "pointer-events-none opacity-0",
          )}
          aria-hidden={!expanded}
        >
          <LayoutGroup id={`workbench-switch-${switchId}`}>
            <div className="flex w-full rounded-lg bg-sidebar-accent/60 p-0.5">
              {links.map((link) => {
                const key = resolveWorkbench(link.to);
                const active = current === key;
                const target = targetFor(key, link.to);
                return (
                  <button
                    key={link.to}
                    type="button"
                    tabIndex={expanded ? undefined : -1}
                    onMouseEnter={() => preloadRoute(target)}
                    onFocus={() => preloadRoute(target)}
                    onClick={() => navigate(target)}
                    className={cn(
                      "relative flex-1 cursor-pointer rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors",
                      active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId={`workbench-switch-pill-${switchId}`}
                        className="absolute inset-0 rounded-md bg-card shadow-sm"
                        transition={SPRING_LAYOUT}
                      />
                    ) : null}
                    <span className="relative z-10">{link.label}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </div>
      </div>
    </div>
  );
}

function SidebarContent({
  expanded,
  mobile,
  collapsedGroups,
  onToggleGroup,
  onNavigate,
  onUnlock,
}: {
  expanded: boolean;
  mobile?: boolean;
  collapsedGroups: string[];
  onToggleGroup: (label: string) => void;
  onNavigate?: () => void;
  onUnlock?: () => void;
}) {
  const user = useAuthStore((state) => state.user);
  const counts = useBadgeCounts();
  const menuVisibility = useStaffMenuVisibility();
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotionSetting = useThemeStore((state) => state.reduceMotion);
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = Boolean(reduceMotionSetting || prefersReducedMotion);
  const workbench = resolveWorkbench(location.pathname);

  const groups = useMemo(
    () =>
      navGroups
        .filter((group) => {
          if (group.workbench !== workbench) return false;
          if (group.roles && !canSeeRole(user?.role, group.roles)) return false;
          if (group.auth && !user) return false;
          return true;
        })
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => menuVisibility.canSee(item.menuKey)),
        }))
        .filter((group) => group.items.length > 0),
    [menuVisibility, user, workbench],
  );
  const layoutKey = `sidebar-${mobile ? "mobile" : "desktop"}-${workbench}`;

  return (
    <div className="workspace-sidebar flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between">
        <Brand expanded={expanded} workspace={workbench} />
        {mobile ? (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="关闭菜单"
            onClick={onNavigate}
            className="mr-2"
          >
            <X className="h-4 w-4" />
          </Button>
        ) : null}
      </div>
      <WorkbenchSwitch expanded={expanded} />

      <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-4" aria-label="主导航">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={workbench}
            initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                        : { duration: DURATION.base, ease: EASE_OUT_SOFT }
            }
          >
            <LayoutGroup id={layoutKey}>
              {groups.map((group) => {
                const groupCollapsed = expanded && collapsedGroups.includes(group.label);
                return (
                <div key={group.label} className="mb-4 last:mb-0">
              <div className="relative mb-2 h-4">
                {expanded ? (
                  <button
                    type="button"
                    onClick={() => onToggleGroup(group.label)}
                    aria-expanded={!groupCollapsed}
                    className="absolute inset-0 flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2 text-[10px] font-medium tracking-[0.16em] text-muted-foreground uppercase transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    <span className="truncate">{group.label}</span>
                    <ChevronDown
                      className={cn(
                        "h-3 w-3 shrink-0 transition-transform duration-300",
                        groupCollapsed && "-rotate-90",
                      )}
                    />
                  </button>
                ) : (
                  <>
                    <p className="absolute inset-0 flex items-center px-2 text-[10px] font-medium tracking-[0.16em] text-muted-foreground uppercase opacity-0">
                      {group.label}
                    </p>
                    <div className="absolute top-1/2 left-2 h-px w-10 -translate-y-1/2 bg-sidebar-border" />
                  </>
                )}
              </div>
              <AnimatePresence initial={false}>
                {groupCollapsed ? null : (
                  <motion.div
                    key="items"
                    initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                : { duration: DURATION.base, ease: EASE_OUT_SOFT }
                    }
                    className="overflow-hidden"
                  >
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.match
                    ? item.match(location.pathname)
                    : location.pathname === item.to;
                  const badge = item.badge ? counts[item.badge] : 0;
                  const link = (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/"}
                      title={expanded ? undefined : `${item.label} · ${item.description}`}
                      onMouseEnter={() => preloadRoute(item.to)}
                      onFocus={() => preloadRoute(item.to)}
                      onClick={() => {
                        if (mobile) onNavigate?.();
                        if (
                          item.to === "/staff/orders" &&
                          location.pathname.startsWith("/staff/orders")
                        ) {
                          navigate("/staff/orders");
                        }
                      }}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "group relative flex w-full items-center rounded-lg py-2 text-left outline-none transition-colors duration-300 focus-visible:ring-[3px] focus-visible:ring-ring/40",
                        isActive
                          ? "text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/40 hover:text-foreground",
                      )}
                    >
                      {isActive ? (
                        <>
                          <motion.span
                            aria-hidden
                            layoutId={`${layoutKey}-active-pill`}
                            transition={SPRING_LAYOUT}
                            className={cn(
                              "absolute top-0 bottom-0 rounded-lg bg-sidebar-accent",
                              expanded ? "inset-x-0" : "left-0.5 w-11",
                            )}
                          />
                          {expanded ? (
                            <motion.span
                              aria-hidden
                              layoutId={`${layoutKey}-active-bar`}
                              transition={SPRING_LAYOUT}
                              className="absolute top-1/2 left-0 z-10 h-5 w-0.5 -translate-y-1/2 rounded-full bg-[var(--workspace-accent)]"
                            />
                          ) : null}
                        </>
                      ) : null}
                      <span className="relative z-10 grid w-12 shrink-0 place-items-center">
                        <Icon
                          className={cn(
                            "h-[18px] w-[18px] transition-colors duration-300",
                            isActive ? "text-[var(--workspace-accent)]" : "",
                          )}
                          strokeWidth={1.9}
                        />
                        {!expanded && badge > 0 ? (
                          <span className="absolute -top-1.5 right-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary-solid px-0.5 text-[9px] font-semibold text-primary-solid-foreground tabular">
                            {badge > 99 ? "99+" : badge}
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={cn(
                          "relative z-10 flex min-w-0 flex-1 flex-col items-start overflow-hidden pr-3 transition-opacity duration-300",
                          expanded ? "opacity-100" : "opacity-0",
                        )}
                      >
                        <span className="flex w-full items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium">{item.label}</span>
                          {badge > 0 ? (
                            <span className="flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary/12 px-1 text-[10px] font-semibold text-primary tabular">
                              {badge > 99 ? "99+" : badge}
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block w-full truncate text-[11px] text-muted-foreground">
                          {item.description}
                        </span>
                      </span>
                    </NavLink>
                  );
                  return link;
                })}
              </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
                );
              })}
            </LayoutGroup>
          </motion.div>
        </AnimatePresence>
      </nav>
      <SidebarFooter
        expanded={expanded}
        onUnlock={onUnlock}
        mobile={mobile}
        workspace={workbench}
      />
    </div>
  );
}

function SidebarFooter({
  expanded,
  onUnlock,
  mobile,
  workspace,
}: {
  expanded: boolean;
  onUnlock?: () => void;
  mobile?: boolean;
  workspace: WorkbenchKey;
}) {
  const pinned = useUiStore((state) => state.sidebarPinned);
  const locked = useUiStore((state) => state.sidebarLocked);
  const setPinned = useUiStore((state) => state.setSidebarPinned);
  const setLocked = useUiStore((state) => state.setSidebarLocked);
  const setNavLayout = useUiStore((state) => state.setNavLayout);
  const info = getWorkspaceMeta(workspace);
  return (
    <div data-sidebar-footer className="shrink-0 border-t border-sidebar-border px-3 py-2.5">
      <div className="relative flex h-9 items-center">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={locked ? "取消固定收起侧栏" : "固定收起侧栏"}
          aria-pressed={locked}
          title={locked ? "取消固定收起侧栏" : "固定收起侧栏（悬停不展开）"}
          onClick={() => {
            if (locked) onUnlock?.();
            setLocked(!locked);
          }}
          className={cn("absolute left-0 z-10", locked && "text-primary")}
        >
          {locked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
        </Button>
        <div
          aria-hidden={!expanded}
          className={cn(
            "flex min-w-0 flex-1 items-center justify-between pl-10 transition-opacity duration-300",
            expanded ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        >
          <div className="min-w-0">
            <p className="truncate text-[10px] leading-tight tracking-wider text-muted-foreground uppercase">
              {info.brandEnglish} · {info.description}
            </p>
            <p className="mt-0.5 text-[10px] leading-tight text-muted-foreground">© 2026 花屿</p>
          </div>
          <div className="flex shrink-0 items-center">
            {mobile ? null : (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="切换为顶部菜单"
                title="切换为顶部菜单"
                tabIndex={expanded ? undefined : -1}
                onClick={() => setNavLayout("top")}
              >
                <PanelTop className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={pinned ? "取消固定侧栏" : "固定侧栏"}
              aria-pressed={pinned}
              title={pinned ? "取消固定侧栏" : "固定侧栏"}
              tabIndex={expanded ? undefined : -1}
              onClick={() => setPinned(!pinned)}
              className={cn("shrink-0", pinned && "text-primary")}
            >
              {pinned ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  const pinned = useUiStore((state) => state.sidebarPinned);
  const locked = useUiStore((state) => state.sidebarLocked);
  const navLayout = useUiStore((state) => state.navLayout);
  const mobileOpen = useUiStore((state) => state.mobileNavOpen);
  const setMobileOpen = useUiStore((state) => state.setMobileNavOpen);
  const reduceMotionSetting = useThemeStore((state) => state.reduceMotion);
  const prefersReducedMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>(loadCollapsedGroups);
  const reduceMotion = Boolean(reduceMotionSetting || prefersReducedMotion);
  const collapsed = !pinned && (locked || (!hovered && !focusWithin));
  const [contentExpanded, setContentExpanded] = useState(!collapsed);

  useEffect(() => {
    localStorage.setItem(COLLAPSED_GROUPS_STORAGE_KEY, JSON.stringify(collapsedGroups));
  }, [collapsedGroups]);

  const toggleGroup = (label: string) => {
    setCollapsedGroups((current) =>
      current.includes(label)
        ? current.filter((item) => item !== label)
        : [...current, label],
    );
  };

  useEffect(() => {
    if (reduceMotion) {
      setContentExpanded(!collapsed);
      return;
    }
    if (!collapsed) {
      const timer = window.setTimeout(() => setContentExpanded(true), SIDEBAR_WIDTH_MS);
      return () => window.clearTimeout(timer);
    }
    setContentExpanded(false);
  }, [collapsed, reduceMotion]);

  return (
    <>
      {navLayout === "sidebar" ? (
        <motion.aside
        aria-label="侧栏"
        initial={false}
        animate={{ width: collapsed ? 64 : 248 }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : {
                duration: SIDEBAR_WIDTH_MS / 1000,
                ease: EASE_OUT_SOFT,
              }
        }
        onMouseOver={(event) => {
          if (!(event.target as Element).closest("[data-sidebar-footer]")) {
            setHovered(true);
          }
        }}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={(event) => {
          const target = event.target as Element;
          if (target.matches(":focus-visible") && !target.closest("[data-sidebar-footer]")) {
            setFocusWithin(true);
          }
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setFocusWithin(false);
          }
        }}
        className="relative z-30 hidden h-full shrink-0 overflow-hidden border-r border-sidebar-border md:block"
      >
        <div className="h-full w-[248px]">
          <SidebarContent
            expanded={contentExpanded}
            collapsedGroups={collapsedGroups}
            onToggleGroup={toggleGroup}
            onUnlock={() => {
              setHovered(false);
              setFocusWithin(false);
            }}
          />
        </div>
      </motion.aside>
      ) : null}

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fade-in absolute inset-0 bg-foreground/25 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <aside className="slide-in-left relative h-full w-[264px] border-r border-sidebar-border shadow-2xl">
            <SidebarContent
              expanded
              mobile
              collapsedGroups={collapsedGroups}
              onToggleGroup={toggleGroup}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      ) : null}
    </>
  );
}
