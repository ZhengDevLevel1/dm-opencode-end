import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useClaimableCouponsQuery, useMyCouponsQuery } from "@/hooks/queries";
import {
  bestCouponPrice,
  couponAppliesToProduct,
  couponPriceFor,
  type CouponChoice,
  type ProductCouponPrice,
} from "@/lib/coupon-price";
import { queryKeys } from "@/lib/query-keys";
import { useStaffMenuAccess } from "@/hooks/use-staff-menu";
import { adminService, staffService } from "@/lib/services";
import { useAuthStore } from "@/stores/auth";
import type { CouponVO, CustomerCouponVO, ProductVO } from "@/types/api";

type CouponChoiceBase = Omit<CouponChoice, "appliesToProduct">;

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

function fromCouponTemplate(coupon: CouponVO): CouponChoiceBase {
  return {
    id: coupon.id,
    couponId: coupon.id,
    name: coupon.name,
    thresholdAmount: coupon.thresholdAmount,
    discountAmount: coupon.discountAmount,
    scopeType: coupon.scopeType,
    productIds: coupon.productIds ?? [],
    status: coupon.status,
    claimable: false,
    validFrom: coupon.validFrom,
    validTo: coupon.validTo,
  };
}

function isValidPreviewTemplate(coupon: CouponChoiceBase) {
  return (
    coupon.status === "ENABLED" &&
    coupon.thresholdAmount > 0 &&
    coupon.discountAmount > 0 &&
    coupon.discountAmount < coupon.thresholdAmount
  );
}

/**
 * 当前角色的优惠券池：顾客/管理员取「已领取」+「可领取」（管理员额外附带
 * 启用中的券模板做展示预览），店员取启用中的券模板做展示预览。
 * 同一券模板只保留一张（优先已领取的券）。列表页应在页面级调用一次后复用。
 */
export function useCouponChoicePool(enabled = true): CouponChoiceBase[] {
  const role = useAuthStore((state) => state.user?.role);
  const isCustomer = role === "CUSTOMER";
  const isAdmin = role === "ADMIN";
  const isStaff = role === "STAFF";
  const couponAccess = useStaffMenuAccess("staff.coupons", enabled && isStaff);
  const canUseCustomerCoupons = isCustomer || isAdmin;

  const customerQuery = useMyCouponsQuery(Boolean(enabled && canUseCustomerCoupons));
  const claimableQuery = useClaimableCouponsQuery(
    Boolean(enabled && canUseCustomerCoupons),
  );
  const adminQuery = useQuery({
    queryKey: queryKeys.adminCoupons,
    queryFn: adminService.coupons,
    enabled: Boolean(enabled && isAdmin),
    staleTime: 30 * 1000,
  });
  const staffQuery = useQuery({
    queryKey: queryKeys.staffCouponOptions,
    queryFn: staffService.couponOptions,
    enabled: Boolean(enabled && isStaff && couponAccess.enabled),
    staleTime: 30 * 1000,
  });

  return useMemo(() => {
    if (!enabled || !role) return [];

    const list: CouponChoiceBase[] = [];
    if (isStaff) {
      list.push(
        ...(staffQuery.data ?? []).map(fromCouponTemplate).filter(isValidPreviewTemplate),
      );
    } else {
      list.push(...(customerQuery.data ?? []).map(fromCustomerCoupon));
      list.push(
        ...(claimableQuery.data ?? []).map((coupon) =>
          fromCustomerCoupon({ ...coupon, claimable: true }),
        ),
      );
      if (isAdmin) {
        const ownedCouponIds = new Set(list.map((coupon) => coupon.couponId));
        list.push(
          ...(adminQuery.data ?? [])
            .map(fromCouponTemplate)
            .filter(isValidPreviewTemplate)
            .filter((coupon) => !ownedCouponIds.has(coupon.couponId)),
        );
      }
    }

    const seenCouponIds = new Set<number>();
    return list.filter((coupon) => {
      if (seenCouponIds.has(coupon.couponId)) return false;
      seenCouponIds.add(coupon.couponId);
      return true;
    });
  }, [
    adminQuery.data,
    claimableQuery.data,
    customerQuery.data,
    enabled,
    isAdmin,
    isStaff,
    role,
    staffQuery.data,
  ]);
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

/**
 * 批量计算商品卡片的最优券后价：整个列表共享一次优惠券查询与计算。
 */
export function useProductCouponPrices(
  products: readonly ProductVO[],
  enabled = true,
): ReadonlyMap<number, ProductCouponPrice | null> {
  const pool = useCouponChoicePool(enabled);

  return useMemo(() => {
    const prices = new Map<number, ProductCouponPrice | null>();
    if (!enabled) return prices;
    for (const product of products) {
      if (product.status === "OFF_SHELF" || product.stock <= 0) {
        prices.set(product.id, null);
        continue;
      }
      const choices = pool.map((coupon) => ({
        ...coupon,
        appliesToProduct: couponAppliesToProduct(coupon, product.id),
      }));
      prices.set(product.id, bestCouponPrice(choices, product.price));
    }
    return prices;
  }, [enabled, pool, products]);
}
