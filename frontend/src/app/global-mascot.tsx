import { useLocation } from "react-router-dom";
import { FlowerMascot } from "@/components/domain/flower-mascot";
import { useAuthBackgroundQuery } from "@/hooks/queries";
import { useUiStore } from "@/stores/ui";

const AUTH_ROUTES = new Set(["/login", "/register"]);
const MASCOTLESS_ROUTES = new Set(["/board"]);

export function GlobalMascot() {
  const { pathname } = useLocation();
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const isAuthRoute = AUTH_ROUTES.has(normalizedPath);
  const { data: authBackground } = useAuthBackgroundQuery({ enabled: isAuthRoute });
  const hideMascot = useUiStore((state) => state.hideMascot);
  const hiddenRoute =
    MASCOTLESS_ROUTES.has(normalizedPath) || normalizedPath.endsWith("/preview");
  const visible = isAuthRoute
    ? authBackground?.showMascot ?? true
    : !hideMascot;

  return (
    <FlowerMascot
      topLayout={isAuthRoute}
      visible={!hiddenRoute && visible}
    />
  );
}
