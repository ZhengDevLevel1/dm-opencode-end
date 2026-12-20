import assert from "node:assert/strict";
import test from "node:test";
import {
  canSeeStaffMenu,
  canSeeStaffMenuPath,
  staffMenuKeyForPath,
} from "./staff-menu-visibility.ts";
import type { StaffMenuKey, StaffMenuVO } from "../types/api.ts";

function menu(key: StaffMenuKey, enabled: boolean): StaffMenuVO {
  return { key, enabled } as StaffMenuVO;
}

const menuMap = new Map<StaffMenuKey, StaffMenuVO>([
  ["staff.orders", menu("staff.orders", true)],
  ["staff.coupons", menu("staff.coupons", false)],
]);

test("admin bypasses staff menu visibility and non-staff roles cannot see menus", () => {
  assert.equal(canSeeStaffMenu("ADMIN", new Map(), "staff.orders"), true);
  assert.equal(canSeeStaffMenu("CUSTOMER", menuMap, "staff.orders"), false);
  assert.equal(canSeeStaffMenu(undefined, menuMap, "staff.orders"), false);
  assert.equal(canSeeStaffMenu("CUSTOMER", new Map(), null), true);
});

test("staff only sees enabled menus returned by the server", () => {
  assert.equal(canSeeStaffMenu("STAFF", menuMap, "staff.orders"), true);
  assert.equal(canSeeStaffMenu("STAFF", menuMap, "staff.coupons"), false);
  assert.equal(canSeeStaffMenu("STAFF", menuMap, "staff.ai"), false);
  assert.equal(canSeeStaffMenu("STAFF", new Map(), "staff.orders"), false);
});

test("staff path visibility defaults to hidden while menu data is unavailable", () => {
  assert.equal(staffMenuKeyForPath("/staff/orders/9/"), "staff.orders");
  assert.equal(staffMenuKeyForPath("/products/1"), null);
  assert.equal(canSeeStaffMenuPath("STAFF", menuMap, "/staff/orders/9"), true);
  assert.equal(canSeeStaffMenuPath("STAFF", menuMap, "/staff/coupons"), false);
  assert.equal(canSeeStaffMenuPath("STAFF", new Map(), "/staff/orders"), false);
  assert.equal(canSeeStaffMenuPath("ADMIN", new Map(), "/staff/coupons"), true);
  assert.equal(canSeeStaffMenuPath("CUSTOMER", menuMap, "/staff/orders"), false);
  assert.equal(canSeeStaffMenuPath("STAFF", menuMap, "/products/1"), true);
});
