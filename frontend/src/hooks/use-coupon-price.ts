import { useMemo } from "react";
import { useClaimableCouponsQuery, useMyCouponsQuery } from "@/hooks/queries";
import {
  bestCouponPrice,
  couponAppliesToProduct,
  couponPriceFor,
  type CouponChoice,
  type ProductCouponPrice,
} from "@/lib/coupon-price";
import { canUseCoupons } from "@/lib/permissions";
import { useAuthStore } from "@/stores/auth";
import type { CustomerCouponVO, ProductVO, RecommendationItemVO } from "@/types/api";

type CouponChoiceBase = Omit<CouponChoice, "appliesToProduct">;

interface CouponPriceTarget {
  id: number;
  price: number;
  unavailable?: boolean;
}

function fromCustomerCoupon(coupon: CustomerCouponVO): CouponChoiceBase {
  return {
    id: coupon.id,
    couponId: coupon.couponId,
    name: coupon.name,
    thresholdAmount: coupon.thresholdAmount,
    discountAmount: coupon.discountAmount,
    scopeType: coupon.scopeType,
    productIds: coupon.productIds ?? [],
    status: coupon.status,
    claimable: Boolean(coupon.claimable),
    validFrom: coupon.validFrom,
    validTo: coupon.validTo,
  };
}

/**
 * 当前账号真实可用的优惠券池：顾客、店员与管理员取「已领取」+「可领取」。
 * 按用户券 id 保留全部已领取券（同一模板可持有多张）；可领取券已由后端按模板去重。
 * 列表页应在页面级调用一次后复用。
 */
export function useCouponChoicePool(enabled = true): CouponChoiceBase[] {
  const role = useAuthStore((state) => state.user?.role);
  const canUseCouponPool = canUseCoupons(role);

  const customerQuery = useMyCouponsQuery(Boolean(enabled && canUseCouponPool));
  const claimableQuery = useClaimableCouponsQuery(
    Boolean(enabled && canUseCouponPool),
  );

  return useMemo(() => {
    if (!enabled || !canUseCouponPool) return [];

    const list: CouponChoiceBase[] = [
      ...(customerQuery.data ?? []).map(fromCustomerCoupon),
      ...(claimableQuery.data ?? []).map((coupon) =>
        fromCustomerCoupon({ ...coupon, claimable: true }),
      ),
    ];

    const seenCouponChoiceIds = new Set<number>();
    return list.filter((coupon) => {
      if (seenCouponChoiceIds.has(coupon.id)) return false;
      seenCouponChoiceIds.add(coupon.id);
      return true;
    });
  }, [canUseCouponPool, claimableQuery.data, customerQuery.data, enabled]);
}

export function couponChoicesForProduct(
  pool: CouponChoiceBase[],
  productId: number | null | undefined,
): CouponChoice[] {
  if (!productId) return [];
  return pool
    .map((coupon) => ({
      ...coupon,
      appliesToProduct: couponAppliesToProduct(coupon, productId),
    }))
    .sort(
      (left, right) =>
        Number(right.appliesToProduct) - Number(left.appliesToProduct) ||
        left.thresholdAmount - right.thresholdAmount ||
        right.discountAmount - left.discountAmount,
    );
}

/**
 * 当前商品的优惠券列表；不适用于当前商品的券也会返回，通过 appliesToProduct
 * 标记后置灰展示。
 */
export function useCouponChoices(
  productId: number | null | undefined,
  enabled = true,
): CouponChoice[] {
  const pool = useCouponChoicePool(enabled);
  return useMemo(
    () => (enabled ? couponChoicesForProduct(pool, productId) : []),
    [enabled, pool, productId],
  );
}

/**
 * 当前商品最优惠的券后价。
 * manualCouponId 为 undefined 时自动选最优券；为 null 时主动不使用券；
 * 指定券不满足门槛时回退到最优券，与参考交互一致。
 */
export function useCouponPrice(
  productId: number | null | undefined,
  price: number | null | undefined,
  enabled = true,
  manualCouponId?: number | null,
) {
  const choices = useCouponChoices(productId, enabled);

  return useMemo(() => {
    if (!enabled || !productId) return null;
    if (manualCouponId === null) return null;
    if (manualCouponId !== undefined) {
      const manual = choices.find((coupon) => coupon.id === manualCouponId);
      const applied = manual ? couponPriceFor(manual, price) : null;
      if (applied) return applied;
    }
    return bestCouponPrice(choices, price);
  }, [choices, enabled, manualCouponId, price, productId]);
}

function buildCouponPriceMap(
  pool: readonly CouponChoiceBase[],
  targets: readonly CouponPriceTarget[],
): ReadonlyMap<number, ProductCouponPrice | null> {
  const prices = new Map<number, ProductCouponPrice | null>();
  for (const target of targets) {
    if (target.unavailable) {
      prices.set(target.id, null);
      continue;
    }
    const choices = pool.map((coupon) => ({
      ...coupon,
      appliesToProduct: couponAppliesToProduct(coupon, target.id),
    }));
    prices.set(target.id, bestCouponPrice(choices, target.price));
  }
  return prices;
}

/**
 * 商品列表共享一次优惠券池，批量计算卡片最优券后价。
 */
export function couponPricesForProducts(
  pool: readonly CouponChoiceBase[],
  products: readonly ProductVO[],
): ReadonlyMap<number, ProductCouponPrice | null> {
  return buildCouponPriceMap(
    pool,
    products.map((product) => ({
      id: product.id,
      price: product.price,
      unavailable: product.status === "OFF_SHELF" || product.stock <= 0,
    })),
  );
}

export function couponPricesForRecommendations(
  pool: readonly CouponChoiceBase[],
  items: readonly Pick<RecommendationItemVO, "productId" | "price">[],
): ReadonlyMap<number, ProductCouponPrice | null> {
  return buildCouponPriceMap(
    pool,
    items.map((item) => ({ id: item.productId, price: item.price })),
  );
}

/**
 * 批量计算商品卡片的最优券后价：整个列表共享一次优惠券查询与计算。
 */
export function useProductCouponPrices(
  products: readonly ProductVO[],
  enabled = true,
): ReadonlyMap<number, ProductCouponPrice | null> {
  const pool = useCouponChoicePool(enabled);

  return useMemo(
    () => (enabled ? couponPricesForProducts(pool, products) : new Map()),
    [enabled, pool, products],
  );
}

export function useRecommendationCouponPrices(
  items: readonly Pick<RecommendationItemVO, "productId" | "price">[],
  enabled = true,
): ReadonlyMap<number, ProductCouponPrice | null> {
  const pool = useCouponChoicePool(enabled);

  return useMemo(
    () => (enabled ? couponPricesForRecommendations(pool, items) : new Map()),
    [enabled, items, pool],
  );
}
