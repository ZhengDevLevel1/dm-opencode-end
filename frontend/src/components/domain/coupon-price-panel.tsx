import { ChevronRight, Ticket } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatCurrency } from "@/lib/format";
import type { CouponChoice, ProductCouponPrice } from "@/lib/coupon-price";
import { couponShortLabel } from "@/lib/coupon-price";

interface CouponPricePanelProps {
  /** 划线价（单件） */
  strikePrice?: number;
  /** 日常售价（单件） */
  salePrice: number;
  quantity: number;
  /** 当前生效的券后价（按合计金额计算） */
  couponPrice: ProductCouponPrice | null;
  /** 当前最优可用券，用于未用券时的一键提示 */
  bestCoupon: CouponChoice | null;
  selectedSummary: string;
  soldOut?: boolean;
  onOpenCoupons: () => void;
  onApplyBest: () => void;
}

function splitMoney(value: number) {
  const [integer, decimal] = Math.max(0, value).toFixed(2).split(".");
  return { integer, decimal, full: `${integer}.${decimal}` };
}

/** 70.00 → 70；15.50 → 15.5；15.55 → 15.55 */
function formatDiscount(value: number) {
  return value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

/** 7.071 → 7.1；7.0 → 7 */
function formatRate(value: number) {
  return value.toFixed(1).replace(/\.0$/, "");
}

export function CouponPricePanel({
  strikePrice,
  salePrice,
  quantity,
  couponPrice,
  bestCoupon,
  selectedSummary,
  soldOut,
  onOpenCoupons,
  onApplyBest,
}: CouponPricePanelProps) {
  const safeQuantity = Math.max(1, quantity);
  const hasCoupon = couponPrice !== null && !soldOut;
  const availableCoupon = soldOut ? null : bestCoupon;
  const discount = hasCoupon ? couponPrice.discountCents / 100 : 0;
  const unitPrice = hasCoupon
    ? couponPrice.finalCents / 100 / safeQuantity
    : salePrice;
  const saleTotal = salePrice * safeQuantity;
  const finalTotal = hasCoupon ? couponPrice.finalCents / 100 : saleTotal;
  const hasStrike = strikePrice !== undefined && strikePrice > salePrice;
  const savedAmount = hasStrike ? (strikePrice - salePrice) * safeQuantity : 0;

  const strikeParts = hasStrike ? splitMoney(strikePrice) : null;
  const saleParts = splitMoney(salePrice);
  const couponParts = splitMoney(unitPrice);
  const saleTotalParts = splitMoney(saleTotal);
  const finalTotalParts = splitMoney(finalTotal);

  const bestDiscount = availableCoupon
    ? Math.min(Number(availableCoupon.discountAmount), saleTotal)
    : 0;

  const baseUnitPrice = hasStrike && strikePrice !== undefined ? strikePrice : salePrice;
  const rate = hasStrike ? (salePrice / baseUnitPrice) * 10 : 10;
  const discountRate = !soldOut && hasStrike && rate < 9.95 ? formatRate(rate) : null;

  return (
    <div className="overflow-hidden rounded-[20px] border border-[#d8ebe0] bg-card bg-[radial-gradient(120%_140%_at_0%_0%,#e4f5ec_0%,#f3fbf7_45%,#ffffff_100%)] shadow-[0_6px_24px_rgba(15,23,42,0.06)] dark:border-emerald-900/40 dark:bg-card dark:bg-[radial-gradient(120%_140%_at_0%_0%,rgba(52,211,153,0.14)_0%,rgba(52,211,153,0.04)_45%,transparent_100%)] dark:shadow-none">
      <div className="px-5 pb-4 pt-5 sm:px-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-3">
              {/* 划线价 */}
              {hasStrike && strikeParts ? (
                <div className="flex items-center gap-2">
                  <span className="w-[52px] shrink-0 text-[11px] font-medium text-muted-foreground">
                    划线价
                  </span>
                  <div className="font-price flex items-baseline gap-0.5 text-muted-foreground line-through decoration-muted-foreground/70 decoration-[1.5px]">
                    <span className="text-sm">¥</span>
                    <span className="text-lg font-semibold">{strikeParts.integer}</span>
                    <span className="text-sm">.{strikeParts.decimal}</span>
                  </div>
                </div>
              ) : null}

              {/* 日常售价 */}
              <div className="flex items-center gap-2">
                <span className="w-[52px] shrink-0 text-[11px] font-medium text-muted-foreground">
                  售价
                </span>
                <div className="font-price flex items-baseline gap-0.5 text-foreground">
                  <span className="text-base font-medium">¥</span>
                  <span className="text-[26px] font-bold leading-none">{saleParts.integer}</span>
                  <span className="text-base font-medium">.{saleParts.decimal}</span>
                </div>
              </div>
            </div>

            {discountRate ? (
              <span className="shrink-0 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive ring-1 ring-destructive/20">
                {discountRate}折
              </span>
            ) : null}
          </div>

          <div className="h-px bg-border/60" />

          {/* 券后价 */}
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "w-[52px] shrink-0 text-[11px] font-semibold",
                hasCoupon ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {hasCoupon ? "券后价" : "到手价"}
            </span>
            <div
              key={`${unitPrice.toFixed(2)}-${discount}`}
              className="animate-price-pop font-price flex items-baseline gap-0.5 text-destructive"
            >
              <span className="text-xl font-bold">¥</span>
              <span className="text-[48px] font-extrabold leading-none tracking-[-0.03em] sm:text-[56px]">
                {couponParts.integer}
              </span>
              <span className="text-xl font-bold">.{couponParts.decimal}</span>
              {safeQuantity > 1 && hasCoupon ? (
                <span className="ml-1 self-center font-sans text-xs font-medium text-muted-foreground">
                  /件
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* 优惠券明细条 */}
        <div className="mt-4">
          {hasCoupon ? (
            <button
              type="button"
              onClick={onOpenCoupons}
              className="group flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/20 bg-destructive/[0.06] px-3.5 py-2.5 text-left text-xs transition hover:border-destructive/35 hover:bg-destructive/10 sm:text-[13px]"
            >
              <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-foreground/75">
                <span className="inline-flex items-center gap-0.5 rounded-full bg-destructive px-2 py-0.5 text-[11px] font-semibold text-destructive-foreground">
                  <Ticket className="h-3 w-3" />
                  已用券
                </span>
                <span className="truncate">使用「{couponPrice.coupon.name}」</span>
                <span className="text-border">·</span>
                <span className="font-semibold text-destructive">
                  已减 ¥{discount.toFixed(2)}
                </span>
                <span className="text-border">·</span>
                <span className="text-muted-foreground">
                  {safeQuantity === 1 ? "单件估算" : `共${safeQuantity}件估算`}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-destructive">
                换券
                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          ) : availableCoupon ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/30 bg-warning/[0.08] px-3.5 py-2.5 text-xs text-foreground/80 sm:text-[13px]">
              <span className="min-w-0">
                可用「{couponShortLabel(availableCoupon)}」再省{" "}
                <span className="font-price font-semibold text-destructive">
                  ¥{formatDiscount(bestDiscount)}
                </span>
              </span>
              <button
                type="button"
                onClick={onApplyBest}
                className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-destructive px-3 py-1 text-[11px] font-semibold text-destructive-foreground transition hover:bg-destructive/90"
              >
                一键用券
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenCoupons}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground transition hover:bg-muted/60 sm:text-[13px]"
            >
              <span>暂无可用优惠券，查看领券中心</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* 底部已选 + 合计 */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-border/60 pt-3.5 text-xs text-muted-foreground sm:text-[13px]">
          <span className="min-w-0 truncate">
            <span className="text-muted-foreground/70">已选：</span>
            <span className="font-medium text-foreground/80">{selectedSummary}</span>
          </span>
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-muted-foreground/70">合计</span>
            <span
              className={cn(
                "font-price",
                hasCoupon ? "text-muted-foreground line-through" : "text-foreground/70",
              )}
            >
              ¥{saleTotalParts.full}
            </span>
            {hasCoupon ? (
              <>
                <span className="text-border">→</span>
                <span className="font-price font-bold text-destructive">
                  券后 ¥{finalTotalParts.full}
                </span>
                <span className="text-muted-foreground/70">· 估算</span>
              </>
            ) : savedAmount > 0 ? (
              <span>· 省 {formatCurrency(savedAmount)}</span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
