import { Suspense, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { PanelTop } from "lucide-react";
import { cn } from "@/lib/cn";
import { getBottomClearanceClass } from "@/lib/bottom-clearance";
import { rememberWorkbenchRoute } from "@/lib/workbench-memory";
import {
  startCustomerActivityTracking,
  stopCustomerActivityTracking,
} from "@/lib/activity-tracker";
import { useAuthStore } from "@/stores/auth";
import { useUiStore } from "@/stores/ui";
import { useThemeStore } from "@/stores/theme";
import { DynamicSceneBackground } from "@/components/domain/dynamic-scene-background";
import { PageLoading } from "@/components/ui/page-loading";
import { resolveWorkbench, resolveWorkbenchMemoryPath } from "./nav";
import { getWorkspaceMeta } from "./workspace";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { TopNav } from "./top-nav";
import { PageTabs } from "./page-tabs";
import { PageTransition } from "./page-transition";
import { CommandMenu } from "@/components/ui/command-menu";
import { BackToTop } from "@/components/domain/back-to-top";
import { Toaster } from "@/components/ui/toast";

export function AppShell() {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const workspace = resolveWorkbench(location.pathname);
  const workspaceInfo = getWorkspaceMeta(workspace);
  const navLayout = useUiStore((state) => state.navLayout);
  const topbarVisible = useUiStore((state) => state.topbarVisible);
  const setTopbarVisible = useUiStore((state) => state.setTopbarVisible);
  const hideBackToTop = useUiStore((state) => state.hideBackToTop);
  const hideMascot = useUiStore((state) => state.hideMascot);
  const mascotCollapsed = useUiStore((state) => state.mascotCollapsed);
  const background = useThemeStore((state) => state.background);
  const reduceMotionSetting = useThemeStore((state) => state.reduceMotion);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = Boolean(systemReducedMotion || reduceMotionSetting);
  const isChatPage = location.pathname === "/ai" || location.pathname === "/ai/";
  const mascotClearanceClass = getBottomClearanceClass({
    mascotVisible: !hideMascot,
    mascotCollapsed,
    backToTopVisible: !hideBackToTop,
  });

  useEffect(() => {
    if (!user) return;
    const entry = resolveWorkbenchMemoryPath(location.pathname);
    if (!entry) return;
    rememberWorkbenchRoute(entry.workbench, entry.path);
  }, [location.pathname, user]);

  useEffect(() => {
    if (user?.role === "CUSTOMER") {
      startCustomerActivityTracking(user.id);
    } else {
      stopCustomerActivityTracking();
    }
    return () => stopCustomerActivityTracking();
  }, [user?.id, user?.role]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        const ui = useUiStore.getState();
        ui.setSidebarPinned(!ui.sidebarPinned);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div
      data-workspace={workspace}
      data-nav-layout={navLayout}
      className="workspace-shell flex h-dvh w-full max-w-full overflow-hidden bg-sidebar text-foreground"
    >
      <Sidebar />

      <div
        className={cn(
          "relative flex min-w-0 flex-1 flex-col overflow-hidden bg-background",
          navLayout === "sidebar"
            ? "md:rounded-tl-2xl md:shadow-[0_0_18px_-6px_rgb(0_0_0/0.14)]"
            : "md:rounded-none md:shadow-none",
        )}
      >
        <div className="app-background pointer-events-none absolute inset-0 z-0" aria-hidden="true">
          {background === "animated" ? (
            <DynamicSceneBackground active={!reducedMotion} forwardPointer />
          ) : null}
        </div>
        {topbarVisible ? <Topbar /> : null}
        {navLayout === "top" ? <TopNav /> : null}
        <PageTabs />
        <main
          id="main-content"
          className={cn(
            "app-canvas relative z-[1] min-h-0 flex-1 overflow-y-auto bg-transparent",
            mascotClearanceClass,
          )}
        >
          <div
            className={cn(
              "relative z-[1] w-full",
              isChatPage
                ? "py-5 pr-4 pl-4 md:py-6 md:pr-6 md:pl-6 lg:py-6 lg:pr-0 lg:pl-[max(2rem,calc((100%_-_1600px)/2_+_2rem))]"
                : cn("mx-auto px-4 py-5 md:px-6 md:py-6 lg:px-8", workspaceInfo.contentClassName),
            )}
          >
            <Suspense fallback={<PageLoading />}>
              <PageTransition>
                <Outlet />
              </PageTransition>
            </Suspense>
          </div>
        </main>
      </div>

      {!topbarVisible ? (
        <button
          type="button"
          aria-label="显示顶部栏"
          title="显示顶部栏"
          onClick={() => setTopbarVisible(true)}
          className="fixed top-3 left-3 z-40 inline-flex h-8 w-8 items-center justify-center rounded-full border border-border/60 bg-card/95 text-muted-foreground shadow-sm backdrop-blur transition-colors hover:text-foreground md:hidden"
        >
          <PanelTop className="h-4 w-4" />
        </button>
      ) : null}
      <CommandMenu />
      <BackToTop visible={!hideBackToTop} />
      <Toaster />
    </div>
  );
}
