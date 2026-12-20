import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  Ticket,
  TicketPercent,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { CouponTicketCard } from "@/components/domain/coupon-ticket-card";
import { useClaimableCouponsQuery, useMyCouponsAllQuery } from "@/hooks/queries";
import { getErrorMessage } from "@/lib/api-client";
import { pad2 } from "@/lib/business-hours";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { canUseCoupons } from "@/lib/permissions";
import { queryKeys } from "@/lib/query-keys";
import { couponService } from "@/lib/services";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/toast";
import type { CustomerCouponVO } from "@/types/api";

interface CouponClaimSectionProps {
  className?: string;
  showHeading?: boolean;
}

export function CouponClaimSection({
  className,
  showHeading = true,
}: CouponClaimSectionProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canClaimCoupons = useAuthStore((state) => canUseCoupons(state.user?.role));
  const claimableQuery = useClaimableCouponsQuery();
  const myCouponsQuery = useMyCouponsAllQuery(canClaimCoupons);
  const [claimed, setClaimed] = useState<CustomerCouponVO[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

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
      toast.success("一键领取成功", `共领取 ${coupons.length} 张优惠券。`);
    },
    onError: (error) => toast.error("领取失败", getErrorMessage(error)),
  });

  const coupons = useMemo(() => claimableQuery.data ?? [], [claimableQuery.data]);
  const myCoupons = useMemo(() => myCouponsQuery.data ?? [], [myCouponsQuery.data]);
  const myCouponCount = useMemo(
    () => myCoupons.filter((coupon) => coupon.status === "UNUSED").length,
    [myCoupons],
  );
  const ownedCounts = useMemo(() => {
    const counts = new Map<number, number>();
    myCoupons.forEach((coupon) => {
      counts.set(coupon.couponId, (counts.get(coupon.couponId) ?? 0) + 1);
    });
    return counts;
  }, [myCoupons]);
  const activeCoupons = useMemo(() => {
    const isExpired = (value?: string | null) => {
      if (!value) return false;
      const time = new Date(value).getTime();
      return Number.isFinite(time) && time <= now;
    };
    return coupons.filter(
      (coupon) =>
        coupon.status === "UNCLAIMED" &&
        !isExpired(coupon.claimExpireAt) &&
        !isExpired(coupon.validTo),
    );
  }, [coupons, now]);
  const displayItems = useMemo(() => {
    const recentClaimed = myCoupons
      .filter((coupon) => {
        if (coupon.status !== "UNUSED" || !coupon.claimedAt) return false;
        if (coupon.validTo) {
          const validTo = new Date(coupon.validTo).getTime();
          if (Number.isFinite(validTo) && validTo <= now) return false;
        }
        const claimedTime = new Date(coupon.claimedAt).getTime();
        return Number.isFinite(claimedTime) && now - claimedTime <= 60 * 60 * 1000;
      })
      .sort(
        (left, right) =>
          new Date(right.claimedAt ?? 0).getTime() -
          new Date(left.claimedAt ?? 0).getTime(),
      );
    const claimableItems = activeCoupons.map((coupon) => ({ coupon, claimed: false }));
    const claimedItems = recentClaimed.map((coupon) => ({ coupon, claimed: true }));
    const progressOf = (coupon: CustomerCouponVO) => {
      const total = Math.max(0, coupon.totalQuantity);
      if (total === 0) return 0;
      const remaining = Math.max(0, Math.min(total, coupon.remainingQuantity));
      return (total - remaining) / total;
    };
    return [...claimableItems, ...claimedItems].sort(
      (left, right) =>
        Number(left.claimed) - Number(right.claimed) ||
        progressOf(right.coupon) - progressOf(left.coupon) ||
        right.coupon.id - left.coupon.id,
    );
  }, [activeCoupons, myCoupons, now]);
  const rowCount = displayItems.length > 3 ? 2 : 1;
  const layoutItems = useMemo(() => {
    const items: Array<(typeof displayItems)[number] | null> = [];
    const columnsPerPage = 3;
    const pageSize = rowCount * columnsPerPage;
    for (let start = 0; start < displayItems.length; start += pageSize) {
      const page = displayItems.slice(start, start + pageSize);
      const columns = Math.min(columnsPerPage, page.length);
      for (let column = 0; column < columns; column += 1) {
        for (let row = 0; row < rowCount; row += 1) {
          items.push(page[row * columnsPerPage + column] ?? null);
        }
      }
    }
    return items;
  }, [displayItems, rowCount]);
  const featuredClaimableId = displayItems.find((item) => !item.claimed)?.coupon.id;
  const deadline = useMemo(() => {
    const times = activeCoupons
      .map((coupon) =>
        coupon.claimExpireAt ? new Date(coupon.claimExpireAt).getTime() : null,
      )
      .filter((time): time is number => time !== null && Number.isFinite(time));
    return times.length > 0 ? new Date(Math.min(...times)).toISOString() : undefined;
  }, [activeCoupons]);

  useEffect(() => {
    if (!deadline) return;
    let timer = 0;
    const refreshAtExpiry = () => {
      const remaining = new Date(deadline).getTime() - Date.now();
      if (remaining <= 0) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.claimableCoupons });
        return;
      }
      timer = window.setTimeout(
        refreshAtExpiry,
        Math.min(remaining + 1000, 2_147_483_647),
      );
    };
    refreshAtExpiry();
    return () => window.clearTimeout(timer);
  }, [deadline, queryClient]);

  if (!canClaimCoupons) {
    return null;
  }

  return (
    <section id="coupon-center" className={cn("scroll-mt-24", className)}>
      {showHeading ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-flower-rose/10 px-3 py-1 text-[11px] font-semibold tracking-widest text-flower-rose">
              <Ticket className="h-3.5 w-3.5" />
              COUPON CENTER
            </span>
            <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              领券中心
            </h2>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
              领取后自动存入「我的优惠券」，结算时满足门槛即可抵扣。
            </p>
          </div>
          <Countdown target={deadline} />
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-flower-rose/10 text-flower-rose">
              <TicketPercent className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold">优惠券领取</p>
              <p className="text-[11px] text-muted-foreground">
                {activeCoupons.length > 0 ? `共 ${activeCoupons.length} 张可领取` : "暂无可以领取的优惠券"}
              </p>
            </div>
          </div>
          <Countdown target={deadline} />
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-border/60 bg-card/80 p-3 shadow-sm backdrop-blur">
        <Button
          className="rounded-xl bg-gradient-to-r from-flower-rose to-flower-lilac text-white hover:brightness-105"
          loading={claimAllMutation.isPending}
          disabled={claimMutation.isPending || activeCoupons.length === 0}
          onClick={() => claimAllMutation.mutate()}
        >
          <Zap className="h-4 w-4" />
          一键领取所有券
        </Button>
        <Button variant="outline" className="rounded-xl" onClick={() => navigate("/coupons")}>
          <BadgeCheck className="h-4 w-4 text-flower-rose" />
          我的优惠券
          <span className="rounded-full bg-flower-rose px-2 py-0.5 text-[11px] font-bold text-white">
            {myCouponCount}
          </span>
        </Button>
        <span className="ml-auto hidden text-[11px] text-muted-foreground sm:inline">
          领取后自动存入「我的优惠券」 · 先到先得
        </span>
      </div>

      {claimableQuery.isLoading && coupons.length === 0 ? (
        <div className="mt-5 h-52 animate-pulse rounded-2xl bg-muted/40" />
      ) : displayItems.length === 0 ? (
        <EmptyState
          bare
          className="mt-5"
          icon={TicketPercent}
          title="暂无可领取的优惠券"
          description="商家发放的券会在这里展示；已经领取的券可前往「我的优惠券」查看。"
        />
      ) : (
        <div className="mt-5 -mx-4 overflow-x-auto px-4 pt-2 pb-[36px] md:-mx-6 md:px-6">
          <div
            className={cn(
              "stagger-list grid grid-flow-col gap-4 auto-cols-[100%] md:auto-cols-[calc((100%_-_1rem)/2)] xl:auto-cols-[calc((100%_-_2rem)/3)]",
              rowCount === 1 ? "grid-rows-1" : "grid-rows-2",
            )}
          >
            {layoutItems.map((entry, index) =>
              entry ? (
                <CouponTicketCard
                  key={`${entry.claimed ? "claimed" : "claimable"}-${entry.coupon.id}`}
                  coupon={entry.coupon}
                  state={entry.claimed ? "unused" : "claimable"}
                  featured={!entry.claimed && entry.coupon.id === featuredClaimableId}
                  perUserLimit={
                    entry.coupon.sourceType === "DISTRIBUTION"
                      ? 1
                      : Math.max(1, ownedCounts.get(entry.coupon.couponId) ?? 1)
                  }
                  actionLoading={
                    !entry.claimed &&
                    claimMutation.isPending &&
                    claimMutation.variables === entry.coupon.id
                  }
                  actionDisabled={!entry.claimed && claimAllMutation.isPending}
                  onAction={
                    entry.claimed
                      ? () => navigate("/products")
                      : () => claimMutation.mutate(entry.coupon.id)
                  }
                  className="h-full"
                />
              ) : (
                <div
                  key={`empty-${index}`}
                  aria-hidden
                  className="pointer-events-none"
                />
              ),
            )}
          </div>
        </div>
      )}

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
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-flower-rose/10 text-flower-rose">
                  <TicketPercent className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{coupon.name}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {coupon.thresholdAmount > 0
                      ? `满 ${formatCurrency(coupon.thresholdAmount)} 减 ${formatCurrency(coupon.discountAmount)}`
                      : `无门槛减 ${formatCurrency(coupon.discountAmount)}`}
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

function Countdown({ target }: { target?: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!target) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [target]);

  const remain = target ? Math.max(0, new Date(target).getTime() - now) : 0;
  if (!target || remain <= 0) return null;

  const totalSeconds = Math.floor(remain / 1000);
  const units = [
    { value: Math.floor(totalSeconds / 86400), label: "天", show: totalSeconds >= 86400 },
    { value: Math.floor((totalSeconds % 86400) / 3600), label: "时", show: true },
    { value: Math.floor((totalSeconds % 3600) / 60), label: "分", show: true },
    { value: totalSeconds % 60, label: "秒", show: true },
  ].filter((unit) => unit.show);

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/80 px-4 py-3 shadow-sm backdrop-blur">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-flower-rose">
        <Clock className="h-4 w-4" />
        限时领取
      </span>
      <div className="flex items-center gap-1.5">
        {units.map((unit, index) => (
          <span key={unit.label} className="flex items-center gap-1.5">
            <span className="flex min-w-9 flex-col items-center rounded-lg bg-foreground px-1.5 py-1 text-background">
              <span className="font-display text-base leading-none font-semibold tabular-nums">
                {pad2(unit.value)}
              </span>
            </span>
            <span
              className={cn(
                "text-xs text-muted-foreground",
                index === units.length - 1 && "hidden",
              )}
            >
              {unit.label}
            </span>
          </span>
        ))}
      </div>
      <span className="hidden text-[11px] leading-tight text-muted-foreground sm:block">
        尽快领取
        <br />
        过时不可补领
      </span>
    </div>
  );
}
