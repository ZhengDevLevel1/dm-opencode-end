import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Check,
  Clock3,
  Flower2,
  Gift,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import type { CustomerCouponVO } from "@/types/api";

export type CouponTicketState = "claimable" | "unused" | "used" | "expired";

interface CouponTicketCardProps {
  coupon: CustomerCouponVO;
  state: CouponTicketState;
  featured?: boolean;
  perUserLimit?: number;
  sourceLabel?: string;
  onAction?: () => void;
  actionLoading?: boolean;
  actionDisabled?: boolean;
  className?: string;
}

const actionMeta = {
  claimable: {
    label: "立即领取",
    icon: Gift,
    className:
      "bg-[linear-gradient(90deg,#b84f72,#d77f99)] text-white shadow-[0_10px_24px_-14px_rgba(184,79,114,0.9)] hover:brightness-105",
  },
  unused: {
    label: "去使用",
    icon: ShoppingBag,
    className: "bg-[#4a1e34] text-white shadow-[0_10px_24px_-16px_rgba(74,30,52,0.9)] hover:bg-[#3a1728]",
  },
  used: {
    label: "已使用",
    icon: Check,
    className: "bg-muted text-muted-foreground",
  },
  expired: {
    label: "已过期",
    icon: Clock3,
    className: "bg-muted text-muted-foreground",
  },
};

const stampLabel: Record<Exclude<CouponTicketState, "claimable">, string> = {
  unused: "已领取",
  used: "已使用",
  expired: "已过期",
};

export function CouponTicketCard({
  coupon,
  state,
  featured = false,
  perUserLimit = 1,
  sourceLabel,
  onAction,
  actionLoading = false,
  actionDisabled = false,
  className,
}: CouponTicketCardProps) {
  const [detailOpen, setDetailOpen] = useState(false);
  const totalQuantity = Math.max(1, coupon.totalQuantity ?? 1);
  const remainingQuantity = Math.max(
    0,
    Math.min(totalQuantity, coupon.remainingQuantity ?? 0),
  );
  const claimedQuantity = Math.max(0, totalQuantity - remainingQuantity);
  const progress = Math.min(
    100,
    Math.round((claimedQuantity / totalQuantity) * 100),
  );
  const muted = state === "used" || state === "expired";
  const highlighted = featured && state === "claimable";
  const amount =
    coupon.discountAmount % 1 === 0
      ? String(coupon.discountAmount)
      : coupon.discountAmount.toFixed(2);
  const threshold =
    coupon.thresholdAmount % 1 === 0
      ? String(coupon.thresholdAmount)
      : coupon.thresholdAmount.toFixed(2);
  const scope =
    coupon.scopeType === "PRODUCT"
      ? coupon.productNames.join("、") || "指定商品可用"
      : "全场商品可用";
  const action = actionMeta[state];
  const ActionIcon = action.icon;
  const stamp = state === "claimable" ? null : stampLabel[state];

  return (
    <>
      <article
        role="button"
        tabIndex={0}
        aria-label={`查看${coupon.name}详情`}
        title="点击查看优惠券详情"
        onClick={() => setDetailOpen(true)}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setDetailOpen(true);
          }
        }}
        style={
          {
            "--motion-lift-hover-shadow":
              "0 24px 36px -29px rgba(112, 45, 70, 0.55)",
          } as CSSProperties
        }
        className={cn(
          "motion-lift relative flex min-h-[196px] cursor-pointer rounded-[18px] border bg-card shadow-[0_24px_36px_-29px_rgba(112,45,70,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          highlighted ? "border-[#e7bccb]" : "border-[#efd9df]",
          muted && "opacity-80",
          className,
        )}
      >
      <span className="absolute top-1/2 -left-[9px] z-10 h-[18px] w-[18px] -translate-y-1/2 rounded-full bg-background" />
      <span className="absolute top-1/2 -right-[9px] z-10 h-[18px] w-[18px] -translate-y-1/2 rounded-full bg-background" />

      <div
        className={cn(
          "relative flex w-[38%] min-w-[126px] shrink-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-l-[18px] px-3 py-6 text-center",
          highlighted
            ? "bg-[linear-gradient(135deg,#c25d7e_0%,#e3a3b6_100%)] text-white"
            : muted
              ? "bg-[#f1ecec] text-[#8f7f84]"
              : "bg-[#f7e9e5] text-[#a13e59]",
        )}
      >
        {highlighted ? (
          <span className="pointer-events-none absolute inset-0">
            <span className="coupon-shine absolute inset-y-0 -left-1/2 w-1/3 bg-white/25 blur-md" />
          </span>
        ) : null}
        <span className="text-[12px] font-medium opacity-80">
          {coupon.thresholdAmount > 0 ? `满 ¥${threshold} 可用` : "无门槛"}
        </span>
        <p
          className={cn(
            "font-display leading-none font-semibold",
            amount.length > 3 ? "text-[34px]" : "text-[44px]",
          )}
        >
          <span className="mr-0.5 text-lg font-medium">¥</span>
          {amount}
        </p>
        <span className="text-[12px] opacity-75">
          {coupon.validTo ? `至 ${formatDate(coupon.validTo)}` : "长期有效"}
        </span>
        <span
          className={cn(
            "mt-0.5 rounded-full px-2 py-0.5 text-[10px] font-semibold",
            highlighted
              ? "bg-white/25 text-white"
              : muted
                ? "bg-white/60 text-[#8f7f84]"
                : "bg-[#f2d7dc] text-[#b04d6b]",
          )}
        >
          满减券
        </span>
      </div>

      <span className="my-4 shrink-0 border-l border-dashed border-[#e8ccd4]" />

      <div className="flex min-w-0 flex-1 flex-col p-4 pl-5">
        <div className={cn("flex flex-wrap items-center gap-2", stamp && "pr-20")}>
          <span className="rounded-md bg-[#f5e4b9] px-2 py-1 text-[11px] font-semibold text-[#9a6b1f]">
            限量 {formatNumber(totalQuantity)} 张
          </span>
          {highlighted ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#b55475] px-2 py-1 text-[11px] font-semibold text-white">
              <Sparkles className="h-3 w-3" />
              今日爆款
            </span>
          ) : null}
        </div>

        {stamp ? (
          <span
            className={cn(
              "pointer-events-none absolute top-4 right-4 rotate-12 rounded-md border-2 px-2.5 py-1 text-[11px] font-bold tracking-widest",
              muted
                ? "border-[#bfaeb4]/70 bg-[#faf7f7] text-[#9b888f]"
                : "border-[#d77d97]/60 bg-[#fff8fa] text-[#bf5d7c]",
            )}
          >
            {stamp}
          </span>
        ) : null}

        <h3 className="mt-2 line-clamp-1 text-[17px] font-bold tracking-tight text-foreground">
          {coupon.name}
        </h3>
        <p className="mt-1 line-clamp-1 text-[13px] text-muted-foreground">
          {sourceLabel ? `${sourceLabel} · ${scope}` : scope}
        </p>

        <div className="mt-auto pt-4">
          {state === "claimable" ? (
            <p
              className={cn(
                "mb-2 flex items-center gap-1 text-[11px] font-medium",
                coupon.claimExpireAt ? "text-flower-rose" : "text-muted-foreground",
              )}
            >
              <Clock3 className="h-3 w-3 shrink-0" />
              {coupon.claimExpireAt
                ? `领取截止 ${formatDateTime(coupon.claimExpireAt)}`
                : "长期可领"}
            </p>
          ) : null}
          <div className="flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
            <span className="truncate">
              剩余 {formatNumber(remainingQuantity)} 张 / 共 {formatNumber(totalQuantity)} 张
            </span>
            <span className="shrink-0">每人限领 {perUserLimit} 张</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#f3e5e8]">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                muted
                  ? "bg-[#bfb0b5]"
                  : "bg-[linear-gradient(90deg,#d17893,#b84d70)]",
              )}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <Button
          className={cn("mt-3 h-10 w-full rounded-xl text-sm font-semibold", action.className)}
          loading={actionLoading}
          disabled={actionDisabled || muted}
          onClick={(event) => {
            event.stopPropagation();
            onAction?.();
          }}
        >
          <ActionIcon className="h-4 w-4" />
          {action.label}
        </Button>
      </div>
      </article>
      <CouponDetailDialog
        coupon={coupon}
        state={state}
        open={detailOpen}
        onOpenChange={setDetailOpen}
      />
    </>
  );
}

interface CouponDetailDialogProps {
  coupon: CustomerCouponVO;
  state: CouponTicketState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function CouponDetailDialog({
  coupon,
  state,
  open,
  onOpenChange,
}: CouponDetailDialogProps) {
  const totalQuantity = Math.max(1, coupon.totalQuantity ?? 1);
  const remainingQuantity = Math.max(
    0,
    Math.min(totalQuantity, coupon.remainingQuantity ?? 0),
  );
  const amount =
    coupon.discountAmount % 1 === 0
      ? String(coupon.discountAmount)
      : coupon.discountAmount.toFixed(2);
  const threshold =
    coupon.thresholdAmount % 1 === 0
      ? String(coupon.thresholdAmount)
      : coupon.thresholdAmount.toFixed(2);
  const productIds = coupon.productIds ?? [];
  const productNames = coupon.productNames ?? [];
  const products =
    productIds.length > 0
      ? productIds.map((id, index) => ({
          id,
          name: productNames[index] ?? `商品 #${id}`,
        }))
      : productNames.map((name) => ({ id: null, name }));
  const statusLabel = state === "claimable" ? "可领取" : stampLabel[state];
  const muted = state === "used" || state === "expired";
  const validRange =
    coupon.validFrom && coupon.validTo
      ? `${formatDateTime(coupon.validFrom)} 至 ${formatDateTime(coupon.validTo)}`
      : coupon.validFrom
        ? `${formatDateTime(coupon.validFrom)} 起`
        : coupon.validTo
          ? `至 ${formatDateTime(coupon.validTo)}`
          : "长期有效";

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={coupon.name}
      description={
        coupon.scopeType === "PRODUCT" ? "指定商品可用" : "全场商品可用"
      }
      size="lg"
      footer={
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          知道了
        </Button>
      }
    >
      <div className="space-y-5">
        <section className="relative overflow-hidden rounded-2xl border border-[#efd9df] bg-[linear-gradient(135deg,#fff8f9,#fdf0f4)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-[#b04d6b]">
                优惠内容
              </p>
              <p className="mt-2 font-display text-2xl font-semibold text-[#8f2f4c]">
                {coupon.thresholdAmount > 0
                  ? `满 ¥${threshold} 减 ¥${amount}`
                  : `无门槛减 ¥${amount}`}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {coupon.scopeType === "PRODUCT"
                  ? "仅限下方列出的指定商品使用"
                  : "全场商品可用"}
              </p>
            </div>
            <Badge
              variant="outline"
              className={cn(
                "shrink-0 px-2.5 py-1 text-[11px] font-bold tracking-widest",
                muted
                  ? "border-[#bfaeb4]/70 bg-[#faf7f7] text-[#9b888f]"
                  : "border-[#d77d97]/60 bg-[#fff8fa] text-[#bf5d7c]",
              )}
            >
              {statusLabel}
            </Badge>
          </div>
        </section>

        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[11px] text-muted-foreground">有效期</dt>
            <dd className="mt-1 font-medium">{validRange}</dd>
          </div>
          {coupon.claimedAt ? (
            <div>
              <dt className="text-[11px] text-muted-foreground">领取时间</dt>
              <dd className="mt-1 font-medium">{formatDateTime(coupon.claimedAt)}</dd>
            </div>
          ) : null}
          {state === "claimable" ? (
            <div>
              <dt className="text-[11px] text-muted-foreground">领取截止</dt>
              <dd className="mt-1 font-medium">
                {coupon.claimExpireAt
                  ? formatDateTime(coupon.claimExpireAt)
                  : "长期可领"}
              </dd>
            </div>
          ) : null}
          <div>
            <dt className="text-[11px] text-muted-foreground">发放库存</dt>
            <dd className="mt-1 font-medium">
              剩余 {formatNumber(remainingQuantity)} 张 / 共{" "}
              {formatNumber(totalQuantity)} 张
            </dd>
          </div>
        </dl>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">可用商品</h3>
            <span className="text-[11px] text-muted-foreground">
              {coupon.scopeType === "PRODUCT" ? `共 ${products.length} 件` : "全场通用"}
            </span>
          </div>
          {coupon.scopeType === "PRODUCT" ? (
            products.length > 0 ? (
              <ul className="mt-3 divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70">
                {products.map((product, index) => (
                  <li key={`${product.id ?? "name"}-${index}`}>
                    {product.id ? (
                      <Link
                        to={`/products/${product.id}`}
                        onClick={() => onOpenChange(false)}
                        className="flex items-center justify-between gap-3 px-3 py-3 transition hover:bg-muted/40"
                      >
                        <span className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-flower-rose/10 text-flower-rose">
                            <Flower2 className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 break-words text-sm font-medium leading-5">
                            {product.name}
                          </span>
                        </span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </Link>
                    ) : (
                      <div className="flex items-center gap-2.5 px-3 py-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-flower-rose/10 text-flower-rose">
                          <Flower2 className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1 break-words text-sm font-medium leading-5">
                          {product.name}
                        </span>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-border/70 bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
                该券暂未关联可展示的商品，请在结算页确认可用范围。
              </p>
            )
          ) : (
            <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-border/70 bg-muted/20 px-3 py-3 text-sm text-muted-foreground">
              <ShoppingBag className="h-4 w-4 text-flower-rose" />
              全场商品可用，结算时满足门槛即可抵扣
            </div>
          )}
        </section>
      </div>
    </Dialog>
  );
}
