import { useCallback, useMemo } from "react";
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
const NO_ACTIONS: StaffMenuAction[] = [];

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

  const canSee = useCallback(
    (key?: StaffMenuKey | null) => canSeeStaffMenu(role, menuMap, key),
    [role, menuMap],
  );
  const canSeePath = useCallback(
    (pathname: string) => canSeeStaffMenuPath(role, menuMap, pathname),
    [role, menuMap],
  );
  const landingPath = useMemo(() => staffLandingPath(query.data), [query.data]);
  const isLoading = query.isLoading;
  const ready = isAdmin || role !== "STAFF" || Boolean(query.data);

  return useMemo(
    () => ({
      isAdmin,
      menus: query.data,
      menuMap,
      isLoading,
      ready,
      canSee,
      canSeePath,
      landingPath,
    }),
    [isAdmin, query.data, menuMap, isLoading, ready, canSee, canSeePath, landingPath],
  );
}

export function useStaffMenuAccess(menuKey: StaffMenuKey, enabled = true) {
  const role = useAuthStore((state) => state.user?.role);
  const isAdmin = role === "ADMIN";
  const query = useStaffMenusQuery(enabled && role === "STAFF" && !isAdmin);
  const menu = useMemo(
    () => query.data?.find((item) => item.key === menuKey),
    [query.data, menuKey],
  );
  const actions = useMemo<StaffMenuAction[]>(
    () => (isAdmin ? ALL_ACTIONS : menu?.enabled ? menu.actions : NO_ACTIONS),
    [isAdmin, menu],
  );
  const can = useCallback(
    (action: StaffMenuAction) => isAdmin || actions.includes(action),
    [isAdmin, actions],
  );
  const canView = isAdmin || (Boolean(menu?.enabled) && actions.includes("VIEW"));
  const isLoading = query.isLoading;
  const isError = query.isError;
  const error = query.error;
  const refetch = query.refetch;
  const ready = isAdmin || role !== "STAFF" || Boolean(query.data);
  const accessEnabled = isAdmin || Boolean(menu?.enabled);

  return useMemo(
    () => ({
      menu,
      menus: query.data,
      isAdmin,
      isLoading,
      isError,
      error,
      refetch,
      ready,
      enabled: accessEnabled,
      actions,
      can,
      canView,
    }),
    [
      menu,
      query.data,
      isAdmin,
      isLoading,
      isError,
      error,
      refetch,
      ready,
      accessEnabled,
      actions,
      can,
      canView,
    ],
  );
}
