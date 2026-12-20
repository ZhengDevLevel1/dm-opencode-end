import assert from "node:assert/strict";
import test from "node:test";
import { can, canUseCoupons, defaultLandingFor, hasRole } from "./permissions.ts";
import type { UserVO } from "../types/api.ts";

function userWithRole(role: UserVO["role"]): UserVO {
  return { role } as UserVO;
}

test("coupon pool access is shared by customers, staff and admins", () => {
  assert.equal(canUseCoupons("CUSTOMER"), true);
  assert.equal(canUseCoupons("STAFF"), true);
  assert.equal(canUseCoupons("ADMIN"), true);
  assert.equal(canUseCoupons(undefined), false);
  assert.equal(canUseCoupons(null), false);
});

test("role checks grant staff routes to admins and admin routes only to admins", () => {
  const admin = userWithRole("ADMIN");
  const staff = userWithRole("STAFF");
  const customer = userWithRole("CUSTOMER");

  assert.equal(hasRole(admin, ["STAFF"]), true);
  assert.equal(hasRole(staff, ["STAFF"]), true);
  assert.equal(hasRole(customer, ["STAFF"]), false);
  assert.equal(hasRole(null, ["STAFF"]), false);

  assert.equal(can(staff, "staff:fulfill"), true);
  assert.equal(can(customer, "staff:fulfill"), false);
  assert.equal(can(staff, "admin:manage"), false);
  assert.equal(can(admin, "admin:manage"), true);
  assert.equal(can(null, "order:create"), false);
});

test("default landing routes follow the current role", () => {
  assert.equal(defaultLandingFor("ADMIN"), "/admin");
  assert.equal(defaultLandingFor("STAFF"), "/staff/orders");
  assert.equal(defaultLandingFor("CUSTOMER"), "/");
  assert.equal(defaultLandingFor(undefined), "/");
});
