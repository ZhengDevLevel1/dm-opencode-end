import assert from "node:assert/strict";
import test from "node:test";
import {
  bestCouponPrice,
  couponAppliesToProduct,
  couponPriceFor,
  couponShortLabel,
  isCouponUsable,
  type CouponChoice,
} from "./coupon-price.ts";

const now = new Date("2026-12-20T12:00:00Z").getTime();

function coupon(overrides: Partial<CouponChoice> = {}): CouponChoice {
  return {
    id: 1,
    couponId: 5,
    name: "满299减50",
    thresholdAmount: 299,
    discountAmount: 50,
    scopeType: "ALL",
    productIds: [],
    status: "UNUSED",
    claimable: false,
    validFrom: "2020-01-01T00:00:00Z",
    validTo: "2099-01-01T00:00:00Z",
    appliesToProduct: true,
    ...overrides,
  };
}

test("same-template coupons keep their own user-coupon identity", () => {
  const first = coupon({ id: 12 });
  const second = coupon({ id: 14 });
  assert.notEqual(first.id, second.id);
  assert.equal(first.couponId, second.couponId);
});

test("coupon scope and availability follow the product and validity window", () => {
  const scoped = coupon({ scopeType: "PRODUCT", productIds: [1, 2] });
  assert.equal(couponAppliesToProduct(scoped, 1), true);
  assert.equal(couponAppliesToProduct(scoped, 3), false);
  assert.equal(couponAppliesToProduct(coupon(), 3), true);
  assert.equal(couponAppliesToProduct(scoped, null), false);

  assert.equal(isCouponUsable(coupon(), now), true);
  assert.equal(isCouponUsable(coupon({ claimable: true }), now), false);
  assert.equal(isCouponUsable(coupon({ status: "USED" }), now), false);
  assert.equal(isCouponUsable(coupon({ validTo: "2026-12-19T00:00:00Z" }), now), false);
  assert.equal(isCouponUsable(coupon({ validFrom: "2026-12-21T00:00:00Z" }), now), false);
  assert.equal(isCouponUsable(coupon({ appliesToProduct: false }), now), false);
});

test("coupon pricing enforces thresholds and caps discounts at the item price", () => {
  assert.equal(couponPriceFor(coupon(), 298.99), null);
  const regular = couponPriceFor(coupon(), 329);
  assert.deepEqual(
    { priceCents: regular?.priceCents, discountCents: regular?.discountCents, finalCents: regular?.finalCents },
    { priceCents: 32900, discountCents: 5000, finalCents: 27900 },
  );

  const capped = couponPriceFor(coupon({ thresholdAmount: 0, discountAmount: 50 }), 30);
  assert.equal(capped?.discountCents, 3000);
  assert.equal(capped?.finalCents, 0);
  assert.equal(couponPriceFor(coupon(), 0), null);
});

test("bestCouponPrice picks the largest usable discount", () => {
  const best = bestCouponPrice(
    [
      coupon({ id: 1, thresholdAmount: 100, discountAmount: 10 }),
      coupon({ id: 2, thresholdAmount: 200, discountAmount: 30 }),
      coupon({ id: 3, thresholdAmount: 500, discountAmount: 100 }),
    ],
    260,
  );
  assert.equal(best?.coupon.id, 2);
  assert.equal(best?.finalCents, 23000);
  assert.equal(bestCouponPrice([coupon({ claimable: true })], 500), null);
});

test("couponShortLabel formats threshold and no-threshold coupons", () => {
  assert.equal(couponShortLabel({ thresholdAmount: 299, discountAmount: 50 }), "满299减50");
  assert.equal(couponShortLabel({ thresholdAmount: 0, discountAmount: 12.5 }), "立减12.50");
});
