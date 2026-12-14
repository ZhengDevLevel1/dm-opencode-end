import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useClaimableCouponsQuery, useMyCouponsQuery } from "@/hooks/queries";
import {
  bestCouponPrice,
  couponAppliesToProduct,
  couponPriceFor,
  type CouponChoice,
} from "@/lib/coupon-price";
import { queryKeys } from "@/lib/query-keys";
import { adminService, staffService } from "@/lib/services";
import { useAuthStore } from "@/stores/auth";
import type { CouponVO, CustomerCouponVO } from "@/types/api";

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
 * 当前商品的优惠券列表：顾客/管理员取「已领取」+「可领取」（管理员额外附带
 * 启用中的券模板做展示预览），店员取启用中的券模板做展示预览。
 * 不适用于当前商品的券也会返回，通过 appliesToProduct 标记后置灰展示；
 * 同一券模板只保留一张（优先已领取的券）。
 */
export function useCouponChoices(
  productId: number | null | undefined,
  enabled = true,
): CouponChoice[] {
  const role = useAuthStore((state) => state.user?.role);
  const isCustomer = role === "CUSTOMER";
  const isAdmin = role === "ADMIN";
  const isStaff = role === "STAFF";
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
    enabled: Boolean(enabled && isStaff),
    staleTime: 30 * 1000,
  });

  return useMemo(() => {
    if (!enabled || !productId || !role) return [];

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
    const unique = list.filter((coupon) => {
      if (seenCouponIds.has(coupon.couponId)) return false;
      seenCouponIds.add(coupon.couponId);
      return true;
    });

    return unique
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
  }, [
    adminQuery.data,
    claimableQuery.data,
    customerQuery.data,
    enabled,
    isAdmin,
    isStaff,
    productId,
    role,
    staffQuery.data,
  ]);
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
