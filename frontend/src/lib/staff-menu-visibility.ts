import type { StaffMenuKey, StaffMenuVO, UserRole } from "@/types/api";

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

export function staffMenuKeyForPath(pathname: string): StaffMenuKey | null {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return (
    STAFF_PATH_MENU_KEYS.find(([pattern]) => pattern.test(normalized))?.[1] ?? null
  );
}

export function canSeeStaffMenu(
  role: UserRole | null | undefined,
  menuMap: ReadonlyMap<StaffMenuKey, StaffMenuVO>,
  key?: StaffMenuKey | null,
) {
  if (!key || role === "ADMIN") return true;
  if (role !== "STAFF") return false;
  return menuMap.get(key)?.enabled === true;
}

export function canSeeStaffMenuPath(
  role: UserRole | null | undefined,
  menuMap: ReadonlyMap<StaffMenuKey, StaffMenuVO>,
  pathname: string,
) {
  if (role === "ADMIN") return true;
  const key = staffMenuKeyForPath(pathname);
  if (!key) return true;
  if (role !== "STAFF") return false;
  return menuMap.get(key)?.enabled === true;
}
