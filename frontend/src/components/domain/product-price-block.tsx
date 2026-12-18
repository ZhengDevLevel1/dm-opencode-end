import { cn } from "@/lib/cn";
import { formatCurrency, formatMoneyParts } from "@/lib/format";
import { CouponBadge } from "./coupon-badge";

interface ProductPriceBlockProps {
  strikePrice?: number;
  salePrice: number;
  couponFinalPrice: number | null;
  couponDiscount: number;
  reserveCouponSpace?: boolean;
}

function discountText(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export function ProductPriceBlock({
  strikePrice,
  salePrice,
  couponFinalPrice,
  couponDiscount,
  reserveCouponSpace = false,
}: ProductPriceBlockProps) {
  const hasCoupon = couponFinalPrice !== null;
  const saleParts = formatMoneyParts(salePrice);
  const finalParts = formatMoneyParts(couponFinalPrice ?? salePrice);

  return (
    <div className="min-w-0">
      {strikePrice !== undefined ? (
        <p className="text-[11px] leading-5 text-muted-foreground">
          划线价{" "}
          <span className="font-price font-medium tabular line-through decoration-muted-foreground/60">
            {formatCurrency(strikePrice)}
          </span>
        </p>
      ) : reserveCouponSpace ? (
        <p aria-hidden className="invisible text-[11px] leading-5">
          划线价 ¥0.00
        </p>
      ) : null}
      <div className="mt-0.5 flex items-baseline gap-1.5">
        <span className="text-[11px] text-muted-foreground">售价</span>
        <span className="font-price inline-flex items-baseline gap-0.5 font-bold leading-none text-foreground tabular">
          <span className="text-[11px] font-semibold">¥</span>
          <span className="text-[18px]">{saleParts.integer}</span>
          <span className="text-[11px] font-semibold">.{saleParts.decimal}</span>
        </span>
      </div>
      {hasCoupon || reserveCouponSpace ? (
        <div
          className={cn(
            "mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1",
            !hasCoupon && "invisible",
          )}
          aria-hidden={!hasCoupon || undefined}
        >
          <CouponBadge className="h-[22px] px-2 text-[11px]" iconClassName="h-3 w-3" />
          <span
            key={hasCoupon ? `coupon-${finalParts.integer}.${finalParts.decimal}` : "coupon-empty"}
            className="motion-pop font-price inline-flex items-baseline gap-0.5 font-bold leading-none text-destructive tabular"
          >
            <span className="text-[11px] font-bold">¥</span>
            <span className="text-[22px] tracking-[-0.02em]">{finalParts.integer}</span>
            <span className="text-[11px] font-bold">.{finalParts.decimal}</span>
          </span>
          {hasCoupon && couponDiscount > 0 ? (
            <span className="motion-chip-in rounded-full bg-destructive/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-destructive">
              省¥{discountText(couponDiscount)}
            </span>
          ) : !hasCoupon ? (
            <span className="rounded-full bg-destructive/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-destructive">
              省¥0
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
