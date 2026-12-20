import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { PageLoading } from "@/components/ui/page-loading";
import { ErrorState } from "@/components/ui/error-state";
import { useStaffMenuAccess, staffLandingPath } from "@/hooks/use-staff-menu";
import { useAuthStore } from "@/stores/auth";
import type { StaffMenuAction, StaffMenuKey } from "@/types/api";
import { ForbiddenPage } from "@/pages/forbidden";

export function RequireStaffMenu({
  menuKey,
  action = "VIEW",
  children,
}: {
  menuKey: StaffMenuKey;
  action?: StaffMenuAction;
  children: ReactNode;
}) {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  const access = useStaffMenuAccess(menuKey);

  if (!user) {
    const redirect = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />;
  }
  if (user.role === "ADMIN") return <>{children}</>;
  if (user.role !== "STAFF") return <ForbiddenPage />;
  if (access.isLoading) return <PageLoading />;
  if (access.isError) {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-xl items-center justify-center px-4">
        <ErrorState
          className="w-full"
          title="菜单权限加载失败"
          description="暂时无法确认可访问的功能，请检查网络后重试。"
          onRetry={() => {
            void access.refetch();
          }}
        />
      </div>
    );
  }
  if (!access.ready) return <ForbiddenPage />;
  if (!access.enabled) {
    return <Navigate to={staffLandingPath(access.menus)} replace />;
  }
  if (!access.can(action)) return <ForbiddenPage />;
  return <>{children}</>;
}
