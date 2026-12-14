import type { CouponScopeType } from "@/types/api";

/**
 * 商品页/商品卡片展示用的优惠券。
 * id 为「用户券 id」（顾客）或「券模板 id」（管理员/店员预览）。
 */
export interface CouponChoice {
  id: number;
  couponId: number;
  name: string;
  thresholdAmount: number;
  discountAmount: number;
  scopeType: CouponScopeType;
  productIds: number[];
  status: string;
  claimable: boolean;
  validFrom?: string;
  validTo?: string;
  /** 当前商品是否在券的适用范围内（不适用时仍展示，但不可选择）。 */
  appliesToProduct: boolean;
}

export interface ProductCouponPrice {
  coupon: CouponChoice;
  priceCents: number;
  discountCents: number;
  finalCents: number;
}

function toCents(value: number | null | undefined) {
  return Math.round(Number(value ?? 0) * 100);
}

/** 优惠券是否适用于指定商品（ALL 或商品在适用列表内）。 */
export function couponAppliesToProduct(
  coupon: Pick<CouponChoice, "scopeType" | "productIds">,
  productId: number | null | undefined,
) {
  if (!productId) return false;
  if (coupon.scopeType !== "PRODUCT") return true;
  return (coupon.productIds ?? []).includes(productId);
}

/** 当前是否可直接使用（已领取、未过期）。可领取但未领取的券不算可用。 */
export function isCouponUsable(coupon: CouponChoice, now = Date.now()) {
  if (coupon.status !== "UNUSED" && coupon.status !== "ENABLED") return false;
  if (coupon.claimable) return false;
  if (!coupon.appliesToProduct) return false;
  if (coupon.validFrom && new Date(coupon.validFrom).getTime() > now) return false;
  if (coupon.validTo && new Date(coupon.validTo).getTime() < now) return false;
  return true;
}

/** 按给定金额计算单张券的抵扣结果。 */
export function couponPriceFor(
  coupon: CouponChoice,
  price: number | null | undefined,
): ProductCouponPrice | null {
  const priceCents = toCents(price);
  if (!Number.isFinite(priceCents) || priceCents <= 0) return null;
  if (!isCouponUsable(coupon)) return null;

  const thresholdCents = toCents(coupon.thresholdAmount);
  if (priceCents < thresholdCents) return null;

  const discountCents = Math.min(toCents(coupon.discountAmount), priceCents);
  if (discountCents <= 0) return null;

  return {
    coupon,
    priceCents,
    discountCents,
    finalCents: priceCents - discountCents,
  };
}

/** 在可用券中挑出抵扣最多的一张。 */
export function bestCouponPrice(
  coupons: CouponChoice[],
  price: number | null | undefined,
): ProductCouponPrice | null {
  let best: ProductCouponPrice | null = null;
  for (const coupon of coupons) {
    const candidate = couponPriceFor(coupon, price);
    if (!candidate) continue;
    if (
      !best ||
      candidate.discountCents > best.discountCents ||
      (candidate.discountCents === best.discountCents &&
        candidate.finalCents < best.finalCents)
    ) {
      best = candidate;
    }
  }
  return best;
}

function trimAmount(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** 「满500减150」式的券面短标签。 */
export function couponShortLabel(
  coupon: Pick<CouponChoice, "thresholdAmount" | "discountAmount">,
) {
  const threshold = Number(coupon.thresholdAmount ?? 0);
  const discount = Number(coupon.discountAmount ?? 0);
  return threshold > 0
    ? `满${trimAmount(threshold)}减${trimAmount(discount)}`
    : `立减${trimAmount(discount)}`;
}
