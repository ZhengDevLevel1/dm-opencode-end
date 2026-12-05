import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, TicketPercent } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useClaimableCouponsQuery } from "@/hooks/queries";
import { getErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { couponService } from "@/lib/services";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/toast";
import type { CustomerCouponVO } from "@/types/api";

interface CouponClaimSectionProps {
  className?: string;
}

export function CouponClaimSection({ className }: CouponClaimSectionProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canClaimCoupons = useAuthStore((state) => {
    const role = state.user?.role;
    return role === "CUSTOMER" || role === "ADMIN";
  });
  const claimableQuery = useClaimableCouponsQuery();
  const [claimed, setClaimed] = useState<CustomerCouponVO[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.claimableCoupons });
    void queryClient.invalidateQueries({ queryKey: queryKeys.myCoupons });
    void queryClient.invalidateQueries({ queryKey: queryKeys.myCouponsAll });
  };

  const claimMutation = useMutation({
    mutationFn: couponService.claim,
    onSuccess: (coupon) => {
      invalidate();
      setClaimed([coupon]);
      setDialogOpen(true);
      toast.success("领取成功", `${coupon.name} 已放入我的优惠券。`);
    },
    onError: (error) => toast.error("领取失败", getErrorMessage(error)),
  });

  const claimAllMutation = useMutation({
    mutationFn: couponService.claimAll,
    onSuccess: (coupons) => {
      invalidate();
      if (coupons.length === 0) {
        toast.info("暂无可领取的优惠券", "优惠券可能已被领取或已过期。");
        return;
      }
      setClaimed(coupons);
      setDialogOpen(true);
      toast.success("一键领取成功", `已领取 ${coupons.length} 张优惠券。`);
    },
    onError: (error) => toast.error("领取失败", getErrorMessage(error)),
  });

  const coupons = claimableQuery.data ?? [];
  if (!canClaimCoupons || claimableQuery.isLoading || coupons.length === 0) return null;

  return (
    <section
      className={cn(
        "overflow-hidden rounded-2xl border border-primary/25 bg-primary/[0.045]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-primary/15 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/12 text-primary">
            <TicketPercent className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">待领取优惠券</p>
            <p className="text-[11px] text-muted-foreground">
              共 {coupons.length} 张可领取，领取后可在结算时使用。
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => navigate("/coupons")}
          >
            我的优惠券
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            loading={claimAllMutation.isPending}
            disabled={claimMutation.isPending}
            onClick={() => claimAllMutation.mutate()}
          >
            <Check className="h-3.5 w-3.5" />
            一键领取
          </Button>
        </div>
      </div>
      <div className="grid gap-2 p-3 sm:grid-cols-2 xl:grid-cols-3">
        {coupons.map((coupon) => (
          <article
            key={coupon.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-card px-3 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="shrink-0 text-center">
                <p className="text-lg font-semibold tabular text-flower-rose">
                  {formatCurrency(coupon.discountAmount)}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {coupon.thresholdAmount > 0
                    ? `满 ${formatCurrency(coupon.thresholdAmount)} 可用`
                    : "无门槛"}
                </p>
              </div>
              <div className="min-w-0 border-l border-dashed border-border pl-3">
                <p className="truncate text-xs font-medium">{coupon.name}</p>
                <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                  {coupon.scopeType === "PRODUCT"
                    ? coupon.productNames.join("、") || "指定商品"
                    : "全场通用"}
                  {coupon.claimExpireAt
                    ? ` · ${formatDateTime(coupon.claimExpireAt)} 前领取`
                    : ""}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="shrink-0"
              loading={
                claimMutation.isPending && claimMutation.variables === coupon.id
              }
              disabled={claimAllMutation.isPending}
              onClick={() => claimMutation.mutate(coupon.id)}
            >
              领取
            </Button>
          </article>
        ))}
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="领取成功"
        description={`本次共领取 ${claimed.length} 张优惠券，已放入「我的优惠券」。`}
        footer={
          <>
            <Button variant="outline" onClick={() => navigate("/coupons")}>
              查看我的优惠券
            </Button>
            <Button onClick={() => navigate("/products")}>
              去挑选花礼
              <ArrowRight className="h-4 w-4" />
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          {claimed.map((coupon) => (
            <div
              key={coupon.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <TicketPercent className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{coupon.name}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {coupon.thresholdAmount > 0
                      ? `满 ${formatCurrency(coupon.thresholdAmount)} 减 ${formatCurrency(coupon.discountAmount)}`
                      : `立减 ${formatCurrency(coupon.discountAmount)}`}
                    {coupon.validTo ? ` · 有效期至 ${formatDateTime(coupon.validTo)}` : ""}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-lg font-semibold tabular text-flower-rose">
                {formatCurrency(coupon.discountAmount)}
              </span>
            </div>
          ))}
        </div>
      </Dialog>
    </section>
  );
}
