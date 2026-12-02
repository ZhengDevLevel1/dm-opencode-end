import { Suspense, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { cn } from "@/lib/cn";
import { rememberWorkbenchRoute } from "@/lib/workbench-memory";
import { useAuthStore } from "@/stores/auth";
import { useUiStore } from "@/stores/ui";
import { PageLoading } from "@/components/ui/page-loading";
import { resolveWorkbenchMemoryPath } from "./nav";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { PageTabs } from "./page-tabs";
import { PageTransition } from "./page-transition";
import { CommandMenu } from "@/components/ui/command-menu";
import { Toaster } from "@/components/ui/toast";

export function AppShell() {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const pinned = useUiStore((state) => state.sidebarPinned);
  const setPinned = useUiStore((state) => state.setSidebarPinned);
  const setCommandOpen = useUiStore((state) => state.setCommandOpen);
  const isChatPage = location.pathname === "/ai" || location.pathname === "/ai/";

  useEffect(() => {
    if (!user) return;
    const entry = resolveWorkbenchMemoryPath(location.pathname);
    if (!entry) return;
    rememberWorkbenchRoute(entry.workbench, entry.path);
  }, [location.pathname, user]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        setPinned(!pinned);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [pinned, setPinned, setCommandOpen]);

  return (
    <div className="flex h-dvh w-full max-w-full overflow-hidden bg-sidebar text-foreground">
      <Sidebar />

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-background md:rounded-tl-2xl md:shadow-[0_0_18px_-6px_rgb(0_0_0/0.14)]">
        <div className="app-background pointer-events-none absolute inset-0 z-0" aria-hidden="true" />
        <Topbar />
        <PageTabs />
        <main
          id="main-content"
          className="app-canvas relative z-[1] min-h-0 flex-1 overflow-y-auto bg-transparent"
        >
          <div
            className={cn(
              "relative z-[1] w-full",
              isChatPage
                ? "py-5 pr-4 pl-4 md:py-6 md:pr-6 md:pl-6 lg:py-6 lg:pr-0 lg:pl-[max(2rem,calc((100%_-_1600px)/2_+_2rem))]"
                : "mx-auto max-w-[1600px] px-4 py-5 md:px-6 md:py-6 lg:px-8",
            )}
          >
            <PageTransition>
              <Suspense fallback={<PageLoading />}>
                <Outlet />
              </Suspense>
            </PageTransition>
          </div>
        </main>
      </div>

      <CommandMenu />
      <Toaster />
    </div>
  );
}
