import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { staffService } from "@/lib/services";
import { useAuthStore } from "@/stores/auth";
import type { StaffMenuAction, StaffMenuKey, StaffMenuVO } from "@/types/api";

const ALL_ACTIONS: StaffMenuAction[] = [
  "VIEW",
  "CREATE",
  "UPDATE",
  "DELETE",
  "EXECUTE",
];

const STAFF_PATH_MENU_KEYS: Array<[RegExp, StaffMenuKey]> = [
  [/^\/staff\/products(?:\/|$)/, "staff.products"],
  [/^\/staff\/catalog(?:\/|$)/, "staff.catalog"],
  [/^\/staff\/tags(?:\/|$)/, "staff.tags"],
  [/^\/staff\/metrics(?:\/|$)/, "staff.metrics"],
  [/^\/staff\/orders(?:\/|$)/, "staff.orders"],
  [/^\/staff\/inventory(?:\/|$)/, "staff.inventory"],
  [/^\/staff\/service(?:\/|$)/, "staff.service"],
  [/^\/staff\/insights(?:\/|$)/, "staff.insights"],
  [/^\/staff\/coupons(?:\/|$)/, "staff.coupons"],
  [/^\/staff\/store(?:\/|$)/, "staff.store"],
  [/^\/staff\/ai(?:\/|$)/, "staff.ai"],
];

export function useStaffMenusQuery(enabled = true) {
  const role = useAuthStore((state) => state.user?.role);
  return useQuery({
    queryKey: queryKeys.staffMenus,
    queryFn: staffService.menus,
    enabled: enabled && role === "STAFF",
    staleTime: 60 * 1000,
  });
}

export function buildStaffMenuMap(menus?: StaffMenuVO[]) {
  const map = new Map<StaffMenuKey, StaffMenuVO>();
  menus?.forEach((menu) => map.set(menu.key, menu));
  return map;
}

export function staffMenuKeyForPath(pathname: string): StaffMenuKey | null {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return (
    STAFF_PATH_MENU_KEYS.find(([pattern]) => pattern.test(normalized))?.[1] ?? null
  );
}

export function staffLandingPath(menus?: StaffMenuVO[]): string {
  const enabled = (menus ?? []).filter((menu) => menu.enabled);
  const orders = enabled.find((menu) => menu.key === "staff.orders");
  if (orders) return orders.path;
  const products = enabled.find((menu) => menu.key === "staff.products");
  if (products) return products.path;
  return enabled[0]?.path ?? "/staff/orders";
}

export function useStaffMenuVisibility() {
  const role = useAuthStore((state) => state.user?.role);
  const isAdmin = role === "ADMIN";
  const query = useStaffMenusQuery(role === "STAFF");
  const menuMap = useMemo(() => buildStaffMenuMap(query.data), [query.data]);

  return {
    isAdmin,
    menus: query.data,
    menuMap,
    isLoading: query.isLoading,
    ready: isAdmin || role !== "STAFF" || Boolean(query.data),
    canSee: (key?: StaffMenuKey | null) => {
      if (!key || isAdmin) return true;
      const menu = menuMap.get(key);
      return menu ? menu.enabled : true;
    },
    canSeePath: (pathname: string) => {
      if (isAdmin) return true;
      const key = staffMenuKeyForPath(pathname);
      if (!key) return true;
      const menu = menuMap.get(key);
      return menu ? menu.enabled : true;
    },
    landingPath: staffLandingPath(query.data),
  };
}

export function useStaffMenuAccess(menuKey: StaffMenuKey, enabled = true) {
  const role = useAuthStore((state) => state.user?.role);
  const isAdmin = role === "ADMIN";
  const query = useStaffMenusQuery(enabled && role === "STAFF" && !isAdmin);
  const menu = query.data?.find((item) => item.key === menuKey);
  const actions: StaffMenuAction[] = isAdmin
    ? ALL_ACTIONS
    : menu?.enabled
      ? menu.actions
      : [];

  return {
    menu,
    menus: query.data,
    isAdmin,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    ready: isAdmin || role !== "STAFF" || Boolean(query.data),
    enabled: isAdmin || Boolean(menu?.enabled),
    actions,
    can: (action: StaffMenuAction) => isAdmin || actions.includes(action),
    canView: isAdmin || (Boolean(menu?.enabled) && actions.includes("VIEW")),
  };
}
