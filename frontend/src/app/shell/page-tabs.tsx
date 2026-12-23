import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useReducedMotion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import type Sortable from "sortablejs";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  RefreshCw,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { defaultLandingFor } from "@/lib/permissions";
import { useHorizontalWheelScroll } from "@/hooks/use-horizontal-wheel-scroll";
import { useStaffMenuVisibility } from "@/hooks/use-staff-menu";
import { useAuthStore } from "@/stores/auth";
import { usePageTabsStore, type PageTab } from "@/stores/page-tabs";
import { useThemeStore } from "@/stores/theme";
import { toast } from "@/stores/toast";
import { Button } from "@/components/ui/button";
import type { UserRole } from "@/types/api";
import {
  getPageTabTitle,
  getRouteMeta,
  isPageTabPath,
  normalizePageTabPath,
} from "./nav";

const PRIVATE_PAGE_TAB_PREFIXES = [
  "/favorites",
  "/cart",
  "/checkout",
  "/orders",
  "/messages",
  "/addresses",
  "/reviews",
  "/profile",
  "/settings",
];

function canAccessPageTab(
  pathname: string,
  role: UserRole | undefined,
  canSeePath: (pathname: string) => boolean,
): boolean {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return role === "ADMIN";
  }
  if (pathname === "/staff" || pathname.startsWith("/staff/")) {
    return (role === "STAFF" || role === "ADMIN") && canSeePath(pathname);
  }
  if (
    PRIVATE_PAGE_TAB_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return Boolean(role);
  }
  return true;
}

function revealPageTab(strip: HTMLDivElement | null, tab: HTMLElement | null) {
  if (!strip || !tab) return;
  const stripRect = strip.getBoundingClientRect();
  const tabRect = tab.getBoundingClientRect();
  const inset = 4;
  if (tabRect.left < stripRect.left + inset) {
    strip.scrollLeft += tabRect.left - stripRect.left - inset;
  } else if (tabRect.right > stripRect.right - inset) {
    strip.scrollLeft += tabRect.right - stripRect.right + inset;
  }
}

function revealActivePageTab(strip: HTMLDivElement | null) {
  if (!strip) return;
  revealPageTab(
    strip,
    strip.querySelector<HTMLElement>('[data-page-tab-active="true"]'),
  );
}

function revealPageTabByPath(strip: HTMLDivElement | null, path: string) {
  if (!strip) return;
  const tab = Array.from(
    strip.querySelectorAll<HTMLElement>("[data-page-tab]"),
  ).find((item) => item.dataset.pageTab === path);
  revealPageTab(strip, tab ?? null);
}

function pageTabTitle(tab: PageTab): string {
  return tab.title?.trim() || getPageTabTitle(tab.path);
}

interface TabMenuState {
  path: string;
  x: number;
  y: number;
  align: "left" | "right";
}

function TabMenuItem({
  icon: Icon,
  children,
  onClick,
  disabled,
}: {
  icon: LucideIcon;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-accent hover:text-accent-foreground",
        disabled && "pointer-events-none cursor-not-allowed opacity-40",
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}

export function PageTabs() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const menuVisibility = useStaffMenuVisibility();
  const reduceMotionSetting = useThemeStore((state) => state.reduceMotion);
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = Boolean(reduceMotionSetting || prefersReducedMotion);
  const tabs = usePageTabsStore((state) => state.tabs);
  const ensureTab = usePageTabsStore((state) => state.ensureTab);
  const removeTabs = usePageTabsStore((state) => state.removeTabs);
  const reorderTabs = usePageTabsStore((state) => state.reorderTabs);
  const clearTabs = usePageTabsStore((state) => state.clear);
  const [menu, setMenu] = useState<TabMenuState | null>(null);
  const [draggingPath, setDraggingPath] = useState<string | null>(null);
  const [tabScroll, setTabScroll] = useState({
    overflowing: false,
    canLeft: false,
    canRight: false,
  });
  const stripRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const previousUserRef = useRef(user);
  const suppressClickRef = useRef(false);

  const pathname = normalizePageTabPath(location.pathname);
  const href = `${pathname}${location.search}${location.hash}`;

  useLayoutEffect(() => {
    if (!user || !isPageTabPath(pathname)) return;
    ensureTab(pathname, href);
  }, [ensureTab, href, pathname, user]);

  useEffect(() => {
    if (previousUserRef.current && !user) clearTabs();
    previousUserRef.current = user;
  }, [clearTabs, user]);

  const visibleTabs = useMemo(
    () =>
      tabs.filter(
        (tab) =>
          isPageTabPath(tab.path) &&
          canAccessPageTab(tab.path, user?.role, menuVisibility.canSeePath),
      ),
    [tabs, user?.role, menuVisibility.canSeePath],
  );

  const fallbackLanding =
    user?.role === "STAFF" ? menuVisibility.landingPath : defaultLandingFor(user?.role);
  const activeIndex = visibleTabs.findIndex((tab) => tab.path === pathname);
  const activeTab = activeIndex >= 0 ? visibleTabs[activeIndex] : undefined;
  const visibleTabsRef = useRef<PageTab[]>([]);
  const reorderTabsRef = useRef(reorderTabs);
  visibleTabsRef.current = visibleTabs;
  reorderTabsRef.current = reorderTabs;
  const tabsKey = visibleTabs.map((tab) => tab.path).join("\n");

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip || visibleTabs.length < 2) return;
    let cancelled = false;
    let instance: Sortable | null = null;
    void import("sortablejs")
      .then(({ default: SortableCtor }) => {
        if (cancelled || !stripRef.current) return;
        instance = SortableCtor.create(strip, {
          animation: reduceMotion ? 0 : 320,
          easing: "cubic-bezier(0.33, 1, 0.68, 1)",
          draggable: "[data-page-tab]",
          filter: "[data-tab-close]",
          preventOnFilter: false,
          forceFallback: true,
          fallbackOnBody: true,
          fallbackTolerance: 4,
          delay: 180,
          delayOnTouchOnly: true,
          touchStartThreshold: 6,
          ghostClass: "catalog-sort-ghost",
          chosenClass: "catalog-sort-chosen",
          dragClass: "catalog-sort-drag",
          scroll: true,
          scrollSensitivity: 80,
          scrollSpeed: 16,
          bubbleScroll: false,
          swapThreshold: 0.6,
          onStart: (event) => {
            const path = (event.item as HTMLElement).dataset.pageTab;
            if (!path) return;
            suppressClickRef.current = true;
            setDraggingPath(path);
            setMenu(null);
            document.body.style.cursor = "grabbing";
          },
          onEnd: (event) => {
            const path = (event.item as HTMLElement).dataset.pageTab;
            document.body.style.cursor = "";
            setDraggingPath(null);
            const current = visibleTabsRef.current;
            const byPath = new Map(current.map((tab) => [tab.path, tab]));
            const ordered = Array.from(
              strip.querySelectorAll<HTMLElement>("[data-page-tab]"),
            )
              .map((item) => byPath.get(item.dataset.pageTab ?? ""))
              .filter((tab): tab is PageTab => Boolean(tab));
            if (
              ordered.length === current.length &&
              ordered.some((tab, index) => tab.path !== current[index]?.path)
            ) {
              reorderTabsRef.current(ordered.map((tab) => tab.path));
            }
            if (path) {
              window.requestAnimationFrame(() => {
                window.requestAnimationFrame(() =>
                  revealPageTabByPath(strip, path),
                );
              });
            }
            window.setTimeout(() => {
              suppressClickRef.current = false;
            }, 0);
          },
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      document.body.style.cursor = "";
      instance?.destroy();
    };
  }, [reduceMotion, tabsKey, visibleTabs.length]);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    let frame = requestAnimationFrame(() => {
      revealActivePageTab(strip);
      frame = requestAnimationFrame(() => revealActivePageTab(strip));
    });
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => revealActivePageTab(strip));
    });
    observer.observe(strip);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [pathname, visibleTabs.length]);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const update = () => {
      const overflowing = strip.scrollWidth > strip.clientWidth + 1;
      const canLeft = strip.scrollLeft > 1;
      const canRight =
        strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1;
      setTabScroll((current) =>
        current.overflowing === overflowing &&
        current.canLeft === canLeft &&
        current.canRight === canRight
          ? current
          : { overflowing, canLeft, canRight },
      );
    };
    update();
    const frame = requestAnimationFrame(update);
    strip.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(strip);
    return () => {
      cancelAnimationFrame(frame);
      strip.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [visibleTabs.length]);

  useHorizontalWheelScroll(stripRef, Boolean(user) && visibleTabs.length > 0);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      setMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };
    const dismiss = () => setMenu(null);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [menu]);

  const goToTab = (tab: PageTab) => {
    if (suppressClickRef.current) return;
    if (tab.path === pathname) return;
    navigate(tab.href);
  };

  const closeTab = (path: string) => {
    setMenu(null);
    const index = visibleTabs.findIndex((tab) => tab.path === path);
    if (index < 0) return;
    const remaining = visibleTabs.filter((tab) => tab.path !== path);
    removeTabs([path]);
    if (path !== pathname) return;
    const next = remaining[Math.min(index, remaining.length - 1)];
    if (next) {
      navigate(next.href);
      return;
    }
    const fallback = fallbackLanding;
    if (user && isPageTabPath(fallback)) ensureTab(fallback, fallback);
    navigate(fallback);
  };

  const closeOtherTabs = (path: string) => {
    const kept = visibleTabs.find((tab) => tab.path === path);
    if (!kept) return;
    removeTabs(
      visibleTabs.filter((tab) => tab.path !== path).map((tab) => tab.path),
    );
    if (pathname !== path) navigate(kept.href);
  };

  const closeTabsToSide = (path: string, side: "left" | "right") => {
    const index = visibleTabs.findIndex((tab) => tab.path === path);
    if (index < 0) return;
    const target = visibleTabs[index];
    const removing = visibleTabs.filter((_, itemIndex) =>
      side === "left" ? itemIndex < index : itemIndex > index,
    );
    if (removing.length === 0) return;
    const paths = removing.map((tab) => tab.path);
    removeTabs(paths);
    if (paths.includes(pathname)) navigate(target.href);
  };

  const closeAllTabs = () => {
    const fallback = fallbackLanding;
    clearTabs();
    if (user && isPageTabPath(fallback)) ensureTab(fallback, fallback);
    navigate(fallback);
  };

  const refreshTab = (tab: PageTab) => {
    void queryClient.invalidateQueries();
    toast.success("页签数据已刷新", pageTabTitle(tab));
  };

  const scrollTabs = (direction: -1 | 1) => {
    const strip = stripRef.current;
    if (!strip) return;
    strip.scrollBy({
      left: direction * Math.max(160, Math.round(strip.clientWidth * 0.7)),
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  const openContextMenu = (event: ReactMouseEvent, path: string) => {
    event.preventDefault();
    setMenu({ path, x: event.clientX, y: event.clientY, align: "left" });
  };

  const openMoreMenu = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const path = activeTab?.path ?? visibleTabs[visibleTabs.length - 1]?.path;
    if (!path) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setMenu({
      path,
      x: rect.right,
      y: rect.bottom + 6,
      align: "right",
    });
  };

  if (!user || visibleTabs.length === 0) return null;

  const menuTab = menu
    ? visibleTabs.find((tab) => tab.path === menu.path) ?? null
    : null;
  const menuIndex = menuTab
    ? visibleTabs.findIndex((tab) => tab.path === menuTab.path)
    : -1;
  const menuStyle: CSSProperties | undefined = menu
    ? {
        top: Math.max(8, Math.min(menu.y, window.innerHeight - 232)),
        ...(menu.align === "right"
          ? { right: Math.max(8, window.innerWidth - menu.x) }
          : { left: Math.max(8, Math.min(menu.x, window.innerWidth - 208)) }),
      }
    : undefined;

  return (
    <>
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border/60 bg-background/75 px-2 backdrop-blur-md md:px-4">
        <div className="min-w-0 flex-1 overflow-hidden">
          <div
            ref={stripRef}
            role="tablist"
            aria-label="已打开页面"
            className="scrollbar-none flex w-full items-center gap-1 overflow-x-auto overflow-y-hidden"
          >
            {visibleTabs.map((tab) => {
              const meta = getRouteMeta(tab.path);
              const Icon = meta.icon;
              const title = pageTabTitle(tab);
              const selected = tab.path === pathname;
              return (
                <div
                  key={tab.path}
                  data-page-tab={tab.path}
                  data-page-tab-active={selected ? "true" : undefined}
                  data-page-tab-dragging={
                    draggingPath === tab.path ? "true" : undefined
                  }
                  onContextMenu={(event) => openContextMenu(event, tab.path)}
                  onAuxClick={(event) => {
                    if (event.button !== 1) return;
                    event.preventDefault();
                    closeTab(tab.path);
                  }}
                  className={cn(
                    "group relative flex h-8 max-w-52 shrink-0 cursor-grab items-center rounded-md border pr-1 transition-colors select-none",
                    selected
                      ? "border-border/70 bg-card text-foreground shadow-sm"
                      : "border-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                    draggingPath === tab.path && "z-30 cursor-grabbing",
                  )}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => goToTab(tab)}
                    className="flex h-full min-w-0 cursor-pointer items-center gap-1.5 rounded-l-md pr-1.5 pl-2.5 text-xs font-medium focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    <Icon
                      className={cn(
                        "h-3.5 w-3.5 shrink-0",
                        selected
                          ? "text-[var(--workspace-accent)]"
                          : "text-muted-foreground",
                      )}
                    />
                    <span className="truncate">{title}</span>
                  </button>
                  <button
                    type="button"
                    data-tab-close
                    aria-label={`关闭 ${title}`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => closeTab(tab.path)}
                    className={cn(
                      "flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground transition-[opacity,color,background-color] hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none max-sm:opacity-60",
                      selected
                        ? "opacity-50 hover:opacity-100"
                        : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
                    )}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
        <div
          aria-hidden={!tabScroll.overflowing}
          className={cn(
            "flex shrink-0 items-center gap-0.5",
            !tabScroll.overflowing && "invisible",
          )}
        >
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="向左滚动页签"
            disabled={!tabScroll.canLeft}
            className="shrink-0 text-muted-foreground"
            onClick={() => scrollTabs(-1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="向右滚动页签"
            disabled={!tabScroll.canRight}
            className="shrink-0 text-muted-foreground"
            onClick={() => scrollTabs(1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="页签操作"
          className="shrink-0 text-muted-foreground"
          onClick={openMoreMenu}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </div>

      {menu && menuTab && menuStyle
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              aria-label={`${pageTabTitle(menuTab)} 页签操作`}
              style={menuStyle}
              className="pop-in fixed z-50 min-w-44 rounded-lg border border-border/60 bg-popover p-1 text-popover-foreground shadow-xl"
            >
              <TabMenuItem
                icon={RefreshCw}
                onClick={() => {
                  setMenu(null);
                  refreshTab(menuTab);
                }}
              >
                刷新页签数据
              </TabMenuItem>
              <div className="my-1 h-px bg-border/60" role="separator" />
              <TabMenuItem
                icon={X}
                onClick={() => {
                  setMenu(null);
                  closeTab(menuTab.path);
                }}
              >
                关闭页签
              </TabMenuItem>
              <TabMenuItem
                icon={X}
                disabled={visibleTabs.length <= 1}
                onClick={() => {
                  setMenu(null);
                  closeOtherTabs(menuTab.path);
                }}
              >
                关闭其他页签
              </TabMenuItem>
              <TabMenuItem
                icon={ChevronLeft}
                disabled={menuIndex <= 0}
                onClick={() => {
                  setMenu(null);
                  closeTabsToSide(menuTab.path, "left");
                }}
              >
                关闭左侧页签
              </TabMenuItem>
              <TabMenuItem
                icon={ChevronRight}
                disabled={menuIndex >= visibleTabs.length - 1}
                onClick={() => {
                  setMenu(null);
                  closeTabsToSide(menuTab.path, "right");
                }}
              >
                关闭右侧页签
              </TabMenuItem>
              <div className="my-1 h-px bg-border/60" role="separator" />
              <TabMenuItem
                icon={Trash2}
                onClick={() => {
                  setMenu(null);
                  closeAllTabs();
                }}
              >
                关闭全部页签
              </TabMenuItem>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
