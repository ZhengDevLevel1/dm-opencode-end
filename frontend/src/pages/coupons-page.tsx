import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarClock, TicketPercent } from "lucide-react";
import { CouponClaimSection } from "@/components/domain/coupon-claim-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMyCouponsAllQuery } from "@/hooks/queries";
import { getErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDateTime } from "@/lib/format";
import type { CustomerCouponVO, UserCouponStatus } from "@/types/api";

type CouponTab = Extract<UserCouponStatus, "UNUSED" | "USED" | "EXPIRED">;

const TAB_LABELS: Record<CouponTab, string> = {
  UNUSED: "未使用",
  USED: "已使用",
  EXPIRED: "已过期",
};

function sourceLabel(coupon: CustomerCouponVO) {
  if (coupon.sourceType === "DISTRIBUTION") return "活动发放";
  if (coupon.sourceOrderId) return "订单发放";
  return "优惠券";
}

export function CouponsPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<CouponTab>("UNUSED");
  const couponsQuery = useMyCouponsAllQuery();
  const coupons = useMemo(
    () => (couponsQuery.data ?? []).filter((coupon) => coupon.status !== "UNCLAIMED"),
    [couponsQuery.data],
  );
  const counts = useMemo(
    () => ({
      UNUSED: coupons.filter((coupon) => coupon.status === "UNUSED").length,
      USED: coupons.filter((coupon) => coupon.status === "USED").length,
      EXPIRED: coupons.filter((coupon) => coupon.status === "EXPIRED").length,
    }),
    [coupons],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">我的优惠券</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            领取店铺发放的优惠券，结算时满足门槛即可抵扣。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <Badge variant="outline">可用 {counts.UNUSED}</Badge>
          <Badge variant="outline">已使用 {counts.USED}</Badge>
          <Badge variant="outline">已过期 {counts.EXPIRED}</Badge>
        </div>
      </div>

      <CouponClaimSection />

      {couponsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-44 w-full rounded-xl" />
          ))}
        </div>
      ) : couponsQuery.isError ? (
        <ErrorState
          title="优惠券加载失败"
          description={getErrorMessage(couponsQuery.error)}
          onRetry={() => void couponsQuery.refetch()}
        />
      ) : coupons.length === 0 ? (
        <EmptyState
          icon={TicketPercent}
          title="还没有优惠券"
          description="关注首页与店铺活动，领取后可在这里查看。"
          action={
            <Button variant="outline" size="sm" onClick={() => navigate("/products")}>
              去逛逛
            </Button>
          }
        />
      ) : (
        <Tabs value={tab} onValueChange={(value) => setTab(value as CouponTab)}>
          <TabsList>
            {(Object.keys(TAB_LABELS) as CouponTab[]).map((key) => (
              <TabsTrigger key={key} value={key}>
                {TAB_LABELS[key]} ({counts[key]})
              </TabsTrigger>
            ))}
          </TabsList>
          {(Object.keys(TAB_LABELS) as CouponTab[]).map((key) => {
            const items = coupons.filter((coupon) => coupon.status === key);
            return (
              <TabsContent key={key} value={key} className="mt-4">
                {items.length === 0 ? (
                  <EmptyState
                    bare
                    icon={TicketPercent}
                    title={`暂无${TAB_LABELS[key]}优惠券`}
                    description={
                      key === "UNUSED"
                        ? "先去首页领取可用的优惠券吧。"
                        : "使用或过期后，优惠券会归档在这里。"
                    }
                  />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {items.map((coupon) => {
                      const muted = key !== "UNUSED";
                      return (
                        <article
                          key={coupon.id}
                          className={cn(
                            "ui-card overflow-hidden",
                            muted && "opacity-75",
                          )}
                        >
                          <div className="flex items-start justify-between gap-3 border-b border-border/60 bg-muted/20 px-4 py-3">
                            <div className="flex min-w-0 items-start gap-2.5">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <TicketPercent className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold">{coupon.name}</p>
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  {sourceLabel(coupon)} · {coupon.scopeTypeLabel}
                                </p>
                              </div>
                            </div>
                            <Badge
                              variant={
                                key === "UNUSED"
                                  ? "success"
                                  : key === "USED"
                                    ? "secondary"
                                    : "outline"
                              }
                            >
                              {coupon.statusLabel}
                            </Badge>
                          </div>
                          <div className="space-y-3 px-4 py-4">
                            <div className="flex items-end justify-between gap-3">
                              <div>
                                <p className="text-2xl font-semibold tabular text-flower-rose">
                                  {formatCurrency(coupon.discountAmount)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  {coupon.thresholdAmount > 0
                                    ? `满 ${formatCurrency(coupon.thresholdAmount)} 可用`
                                    : "无门槛"}
                                </p>
                              </div>
                              <p className="max-w-[55%] text-right text-[11px] leading-relaxed text-muted-foreground">
                                {coupon.scopeType === "PRODUCT"
                                  ? coupon.productNames.join("、") || "指定商品可用"
                                  : "全场商品可用"}
                              </p>
                            </div>
                            <div className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                              <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>
                                {coupon.validFrom || coupon.validTo
                                  ? `${coupon.validFrom ? formatDateTime(coupon.validFrom) : "不限"} 至 ${
                                      coupon.validTo ? formatDateTime(coupon.validTo) : "不限"
                                    }`
                                  : "长期有效"}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-2 border-t border-border/60 px-4 py-3">
                            {key === "UNUSED" ? (
                              <Button size="sm" onClick={() => navigate("/products")}>
                                去使用
                              </Button>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">
                                {key === "USED" ? "已抵扣订单金额" : "有效期已结束"}
                              </span>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </TabsContent>
            );
          })}
        </Tabs>
      )}
    </div>
  );
}
