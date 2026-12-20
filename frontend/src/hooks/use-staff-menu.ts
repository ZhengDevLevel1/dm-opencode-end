import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { staffService } from "@/lib/services";
import {
  canSeeStaffMenu,
  canSeeStaffMenuPath,
  staffMenuKeyForPath,
} from "@/lib/staff-menu-visibility";
import { useAuthStore } from "@/stores/auth";
import type { StaffMenuAction, StaffMenuKey, StaffMenuVO } from "@/types/api";

export { staffMenuKeyForPath };

const ALL_ACTIONS: StaffMenuAction[] = [
  "VIEW",
  "CREATE",
  "UPDATE",
  "DELETE",
  "EXECUTE",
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
    canSee: (key?: StaffMenuKey | null) =>
      canSeeStaffMenu(role, menuMap, key),
    canSeePath: (pathname: string) =>
      canSeeStaffMenuPath(role, menuMap, pathname),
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
