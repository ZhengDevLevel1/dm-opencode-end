import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Ticket } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useCouponChoices } from "@/hooks/use-coupon-price";
import { getErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import type { CouponChoice } from "@/lib/coupon-price";
import { couponShortLabel } from "@/lib/coupon-price";
import { formatCurrency } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { couponService } from "@/lib/services";
import { toast } from "@/stores/toast";

interface CouponPickerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: number | null | undefined;
  totalOriginalPrice: number;
  selectedCouponId: number | null;
  onSelect: (coupon: CouponChoice | null) => void;
}

function couponTag(coupon: CouponChoice) {
  if (coupon.thresholdAmount <= 99) return "新客专享";
  if (coupon.discountAmount >= 100) return "大额立减";
  if (coupon.discountAmount >= 50) return "品类补贴";
  return "门店神券";
}

function expiryText(coupon: CouponChoice) {
  if (!coupon.validTo) return "长期有效";
  const end = new Date(coupon.validTo);
  if (Number.isNaN(end.getTime())) return "有效期以券面为准";
  const today = new Date();
  if (end.toDateString() === today.toDateString()) return "仅限今日";
  return `有效期至 ${end.getMonth() + 1}月${end.getDate()}日`;
}

export function CouponPickerSheet({
  open,
  onOpenChange,
  productId,
  totalOriginalPrice,
  selectedCouponId,
  onSelect,
}: CouponPickerSheetProps) {
  const queryClient = useQueryClient();
  const choices = useCouponChoices(productId, open);

  const claimMutation = useMutation({
    mutationFn: (coupon: CouponChoice) => couponService.claim(coupon.id),
    onSuccess: (claimed, coupon) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myCoupons });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myCouponsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.claimableCoupons });
      onSelect({
        ...coupon,
        id: claimed.id,
        status: claimed.status,
        claimable: false,
        validFrom: claimed.validFrom,
        validTo: claimed.validTo,
      });
      onOpenChange(false);
      toast.success("领取成功", `${claimed.name} 已生效，结算时可直接抵扣。`);
    },
    onError: (error) => toast.error("领取失败", getErrorMessage(error)),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="门店优惠券"
      description={`当前商品合计 ${formatCurrency(totalOriginalPrice)}，已为您标注可用券`}
      icon={
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <Ticket className="h-4 w-4" />
        </span>
      }
      size="md"
      contentClassName="max-h-[min(60vh,30rem)] space-y-3 overflow-y-auto overscroll-contain"
      footerClassName="justify-between"
      footer={
        <>
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => {
              onSelect(null);
              onOpenChange(false);
            }}
          >
            暂不使用优惠券
          </Button>
          <Button size="sm" onClick={() => onOpenChange(false)}>
            完成
          </Button>
        </>
      }
    >
      {choices.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <Ticket className="h-8 w-8 text-muted-foreground/40" />
          <p className="text-sm font-medium text-foreground/80">当前商品暂无可用优惠券</p>
          <p className="text-xs text-muted-foreground">去领券中心看看其他满减券吧。</p>
        </div>
      ) : (
        choices.map((coupon) => {
          const applies = coupon.appliesToProduct;
          const eligible = applies && totalOriginalPrice >= coupon.thresholdAmount;
          const selected = !coupon.claimable && coupon.id === selectedCouponId;
          const gap = Math.max(0, coupon.thresholdAmount - totalOriginalPrice);
          const previewFinal = Math.max(0, totalOriginalPrice - coupon.discountAmount);
          const claiming =
            claimMutation.isPending && claimMutation.variables?.id === coupon.id;

          return (
            <div
              key={`${coupon.claimable ? "claimable" : "owned"}-${coupon.id}`}
              className={cn(
                "flex overflow-hidden rounded-xl border transition",
                selected
                  ? "border-destructive bg-destructive/[0.04] shadow-sm"
                  : eligible
                    ? "border-destructive/20 bg-card hover:border-destructive/40"
                    : "border-border/70 bg-muted/40 opacity-75",
              )}
            >
              <div
                className={cn(
                  "flex w-[88px] shrink-0 flex-col items-center justify-center border-r border-dashed px-2 py-4",
                  eligible
                    ? "border-destructive/25 bg-gradient-to-b from-destructive/10 to-destructive/[0.16] text-destructive"
                    : "border-border bg-muted text-muted-foreground",
                )}
              >
                <div className="flex items-baseline leading-none">
                  <span className="text-xs font-semibold">¥</span>
                  <span className="font-display text-2xl font-semibold tabular">
                    {Number(coupon.discountAmount)}
                  </span>
                </div>
                <span className="mt-1.5 text-[10px] font-medium">
                  满{Number(coupon.thresholdAmount)}可用
                </span>
              </div>

              <div className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        "shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold",
                        eligible
                          ? "bg-destructive text-destructive-foreground"
                          : "bg-muted-foreground/20 text-muted-foreground",
                      )}
                    >
                      {couponTag(coupon)}
                    </span>
                    <span className="truncate text-[13px] font-semibold text-foreground">
                      {coupon.name}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    {!applies ? (
                      <>仅限指定商品可用 · {couponShortLabel(coupon)}</>
                    ) : eligible ? (
                      <>
                        用券后 <span className="line-through">{formatCurrency(totalOriginalPrice)}</span>
                        {" → "}
                        <span className="font-semibold text-destructive">
                          券后 {formatCurrency(previewFinal)}
                        </span>
                      </>
                    ) : (
                      <>还差 {formatCurrency(gap)} 可用 · {couponShortLabel(coupon)}</>
                    )}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground/80">
                    {expiryText(coupon)}
                  </p>
                </div>

                <Button
                  size="sm"
                  variant={selected ? "secondary" : eligible ? "destructive" : "outline"}
                  className={cn(
                    "h-8 shrink-0 rounded-full px-3 text-[11px]",
                    selected && "bg-destructive/10 text-destructive hover:bg-destructive/15",
                    !eligible && "text-muted-foreground",
                  )}
                  disabled={!eligible || selected || claiming}
                  onClick={() => {
                    if (coupon.claimable) {
                      claimMutation.mutate(coupon);
                      return;
                    }
                    onSelect(coupon);
                    onOpenChange(false);
                  }}
                >
                  {claiming ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : selected ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      使用中
                    </>
                  ) : !applies ? (
                    "不适用"
                  ) : !eligible ? (
                    `差${formatCurrency(gap)}`
                  ) : coupon.claimable ? (
                    "领券使用"
                  ) : (
                    "立即使用"
                  )}
                </Button>
              </div>
            </div>
          );
        })
      )}
    </Dialog>
  );
}
