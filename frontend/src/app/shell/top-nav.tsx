import { useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, PanelLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { getWorkbenchRoute } from "@/lib/workbench-memory";
import { preloadRoute } from "@/app/route-loaders";
import { useAuthStore } from "@/stores/auth";
import { useUiStore } from "@/stores/ui";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownItem,
  DropdownLabel,
} from "@/components/ui/dropdown-menu";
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

export function TopNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const setNavLayout = useUiStore((state) => state.setNavLayout);
  const counts = useBadgeCounts();
  const menuVisibility = useStaffMenuVisibility();

  const pathname = location.pathname;
  const workbench = resolveWorkbench(pathname);
  const info = getWorkspaceMeta(workbench);
  const WorkspaceIcon = info.icon;
  const links = useMemo(
    () => workbenches.filter((item) => canSeeRole(user?.role, item.roles)),
    [user?.role],
  );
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
  const storefrontGroup =
    workbench === "mall" ? groups.find((group) => group.label === "花礼") ?? null : null;
  const menuGroups = storefrontGroup
    ? groups.filter((group) => group !== storefrontGroup)
    : groups;

  const targetFor = (key: WorkbenchKey, fallback: string) => {
    const effectiveFallback = key === "staff" ? menuVisibility.landingPath : fallback;
    if (key === workbench) return effectiveFallback;
    const stored = getWorkbenchRoute(key);
    const remembered = stored ? resolveWorkbenchMemoryPath(stored) : null;
    return remembered?.workbench === key ? remembered.path : effectiveFallback;
  };

  const navigateTo = (to: string) => {
    if (to === "/staff/orders" && pathname.startsWith("/staff/orders")) {
      navigate("/staff/orders");
      return;
    }
    navigate(to);
  };

  return (
    <div className="relative z-10 flex h-12 shrink-0 items-center gap-2 border-b border-border/60 bg-background/75 px-2 backdrop-blur-md md:px-4">
      <div
        className={cn(
          "shrink-0 items-center gap-2",
          workbench === "mall" ? "hidden sm:flex" : "hidden xl:flex",
        )}
      >
        <span
          className="flex h-8 w-8 items-center justify-center rounded-xl"
          style={{
            color: "var(--workspace-accent)",
            backgroundColor: "color-mix(in oklab, var(--workspace-accent) 12%, transparent)",
            boxShadow:
              "inset 0 0 0 1px color-mix(in oklab, var(--workspace-accent) 22%, transparent)",
          }}
        >
          <WorkspaceIcon className="h-4 w-4" strokeWidth={1.8} />
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight">{info.brandTitle}</span>
          <span className="text-[9px] text-muted-foreground">
            {info.brandSubtitle} · {info.badge}
          </span>
        </span>
      </div>

      {links.length > 1 ? (
        <div className="flex shrink-0 items-center rounded-lg bg-secondary/70 p-0.5">
          {links.map((link) => {
            const key = resolveWorkbench(link.to);
            const active = workbench === key;
            const target = targetFor(key, link.to);
            return (
              <button
                key={link.to}
                type="button"
                aria-current={active ? "page" : undefined}
                onMouseEnter={() => preloadRoute(target)}
                onFocus={() => preloadRoute(target)}
                onClick={() => navigate(target)}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                  active
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {link.label}
              </button>
            );
          })}
        </div>
      ) : null}

      {links.length > 1 ? (
        <span className="hidden h-5 w-px shrink-0 bg-border/60 sm:block" />
      ) : null}

      <nav
        aria-label="顶部导航"
        className="scrollbar-none flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto"
      >
        {storefrontGroup
          ? storefrontGroup.items.map((item) => {
              const Icon = item.icon;
              const active = item.match ? item.match(pathname) : pathname === item.to;
              const badge = item.badge ? counts[item.badge] : 0;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  onMouseEnter={() => preloadRoute(item.to)}
                  onFocus={() => preloadRoute(item.to)}
                  className={cn(
                    "flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-3.5 w-3.5",
                      active ? "text-[var(--workspace-accent)]" : "text-muted-foreground",
                    )}
                    strokeWidth={1.9}
                  />
                  <span>{item.label}</span>
                  {badge > 0 ? (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary/12 px-1 text-[10px] font-semibold text-primary tabular">
                      {badge > 99 ? "99+" : badge}
                    </span>
                  ) : null}
                </Link>
              );
            })
          : null}

        {menuGroups.map((group) => {
          const groupActive = group.items.some((item) =>
            item.match ? item.match(pathname) : pathname === item.to,
          );
          return (
            <DropdownMenu
              key={group.label}
              align="left"
              triggerLabel={group.label}
              contentClassName="w-72"
              trigger={
                <span
                  className={cn(
                    "flex h-8 shrink-0 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors",
                    groupActive
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                  )}
                >
                  {group.label}
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </span>
              }
            >
              <DropdownLabel>{group.label}</DropdownLabel>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.match
                  ? item.match(pathname)
                  : pathname === item.to;
                const badge = item.badge ? counts[item.badge] : 0;
                return (
                  <DropdownItem
                    key={item.to}
                    onClick={() => navigateTo(item.to)}
                    className={cn("items-start gap-2.5 py-2", active && "bg-accent/70")}
                  >
                    <Icon
                      className={cn(
                        "mt-0.5 h-4 w-4 shrink-0",
                        active ? "text-[var(--workspace-accent)]" : "text-muted-foreground",
                      )}
                      strokeWidth={1.9}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium">{item.label}</span>
                        {badge > 0 ? (
                          <span className="flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-primary/12 px-1 text-[10px] font-semibold text-primary tabular">
                            {badge > 99 ? "99+" : badge}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                        {item.description}
                      </span>
                    </span>
                  </DropdownItem>
                );
              })}
            </DropdownMenu>
          );
        })}
      </nav>

      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="切换为左侧菜单"
        title="切换为左侧菜单"
        className="shrink-0"
        onClick={() => setNavLayout("sidebar")}
      >
        <PanelLeft className="h-4 w-4" />
      </Button>
    </div>
  );
}
