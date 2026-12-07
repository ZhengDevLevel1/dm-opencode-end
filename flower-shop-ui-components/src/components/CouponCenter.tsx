import { useEffect, useState, type CSSProperties } from "react";
import {
  BadgeCheck,
  Clock,
  Copy,
  Gift,
  Loader2,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Ticket,
  Zap,
} from "lucide-react";
import { useShop } from "@/store/shop";
import { COUPON_TYPE_META, FLASH_END_AT } from "@/data/mock";
import type { CouponState as _CouponState } from "@/store/shop";
import { pad2, splitDuration } from "@/utils/format";
import { cn } from "@/utils/cn";

export default function CouponCenter() {
  const { coupons, claim, claimAll, resetDemo, setDrawerOpen, claimedCoupons } = useShop();

  const claimedValue = claimedCoupons
    .filter((c) => c.type === "cash")
    .reduce((sum, c) => sum + c.value, 0);

  return (
    <section id="coupon-center" className="scroll-mt-24 border-y border-blush-200/70 bg-cream">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        {/* 标题区 */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-blush-100 px-3 py-1 text-[11px] font-semibold tracking-widest text-blush-700">
              <Ticket className="h-3.5 w-3.5" />
              COUPON CENTER
            </span>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-plum-900 sm:text-4xl">
              领券中心
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-plum-500">
              领取后自动存入卡包，结算时勾选即可抵扣。所有演示均在本地完成，仅展示前端交互流程。
            </p>
          </div>

          <FlashCountdown target={FLASH_END_AT} />
        </div>

        {/* 操作条 */}
        <div className="mt-8 flex flex-wrap items-center gap-3 rounded-2xl border border-blush-200/80 bg-white/80 p-3 shadow-card backdrop-blur">
          <button
            onClick={claimAll}
            className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blush-600 to-blush-400 px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:brightness-105 active:scale-[0.98]"
          >
            <Zap className="h-4 w-4 transition group-hover:rotate-12" />
            一键领取可领券
          </button>
          <button
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-blush-200 bg-white px-4 py-2.5 text-sm font-semibold text-plum-800 transition hover:border-blush-400 hover:bg-blush-50"
          >
            <BadgeCheck className="h-4 w-4 text-blush-600" />
            我的卡包
            <span className="rounded-full bg-blush-600 px-2 py-0.5 text-[11px] font-bold text-white">
              {claimedCoupons.length}
            </span>
            {claimedValue > 0 && (
              <span className="hidden text-xs font-medium text-plum-500 sm:inline">
                已省 ¥{claimedValue}
              </span>
            )}
          </button>
          <button
            onClick={resetDemo}
            className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-medium text-plum-500 transition hover:bg-cream-deep hover:text-plum-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重置演示
          </button>
        </div>

        {/* 优惠券网格 */}
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {coupons.map((coupon, i) => (
            <CouponCard key={coupon.id} coupon={coupon} index={i} onClaim={claim} />
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-plum-500/80">
          * 优惠券不可兑换现金，最终解释权归「拾花 SHIHUA」所有 · 演示数据
        </p>
      </div>
    </section>
  );
}

/* ---------------- 优惠券卡片 ---------------- */

function CouponCard({
  coupon,
  index,
  onClaim,
}: {
  coupon: _CouponState;
  index: number;
  onClaim: (id: string) => void;
}) {
  const { activeCouponId, copyCode } = useShop();
  const soldOut = coupon.taken >= coupon.total;
  const claiming = coupon.claiming;
  const claimed = coupon.claimed;
  const remaining = Math.max(0, coupon.total - coupon.taken);
  const percent = Math.min(100, Math.round((coupon.taken / coupon.total) * 100));
  const burst = activeCouponId === coupon.id;

  const valueLabel =
    coupon.type === "cash"
      ? `¥${coupon.value}`
      : coupon.type === "discount"
        ? `${coupon.value}折`
        : coupon.type === "shipping"
          ? "免运"
          : "赠品";

  return (
    <article
      className={cn(
        "relative flex animate-fade-up rounded-2xl border bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-soft",
        claimed ? "border-blush-300/70" : "border-blush-200",
        soldOut && "opacity-70",
      )}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      {/* 票据缺口 */}
      <span className="absolute -left-2.5 top-1/2 z-10 h-5 w-5 -translate-y-1/2 rounded-full bg-cream" />
      <span className="absolute -right-2.5 top-1/2 z-10 h-5 w-5 -translate-y-1/2 rounded-full bg-cream" />

      {/* 领取成功粒子 */}
      {burst &&
        Array.from({ length: 10 }).map((_, i) => {
          const angle = (i / 10) * Math.PI * 2;
          const dist = 58 + (i % 3) * 16;
          return (
            <span
              key={i}
              className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-1.5 w-1.5 animate-burst rounded-full bg-blush-500"
              style={
                {
                  "--tx": `${Math.cos(angle) * dist}px`,
                  "--ty": `${Math.sin(angle) * dist}px`,
                } as CSSProperties
              }
            />
          );
        })}

      {/* 左侧票面 */}
      <div
        className={cn(
          "relative flex w-[37%] shrink-0 flex-col items-center justify-center gap-1 rounded-l-2xl px-2 py-6 text-center",
          coupon.featured && !claimed
            ? "bg-gradient-to-br from-blush-600 to-blush-400 text-white"
            : claimed
              ? "bg-cream-deep text-plum-500"
              : "bg-blush-50 text-blush-700",
          soldOut && "grayscale",
        )}
      >
        {coupon.featured && !claimed && (
          <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-l-2xl">
            <span className="absolute inset-y-0 -left-1/2 w-1/3 animate-shine bg-white/25 blur-md" />
          </span>
        )}
        <span className="text-[11px] font-medium tracking-wider opacity-80">
          {coupon.threshold > 0 ? `满 ¥${coupon.threshold} 可用` : "无门槛"}
        </span>
        <p
          className={cn(
            "font-display leading-none",
            valueLabel.length > 3 ? "text-[28px]" : "text-[38px]",
            claimed ? "text-plum-700" : "",
          )}
        >
          {valueLabel}
        </p>
        <span className="mt-0.5 text-[11px] opacity-80">{coupon.validDays} 天内有效</span>
        <span
          className={cn(
            "mt-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
            coupon.featured && !claimed ? "bg-white/25 text-white" : "bg-blush-100 text-blush-700",
          )}
        >
          {COUPON_TYPE_META[coupon.type].label}
        </span>
      </div>

      {/* 虚线撕票线 */}
      <span className="my-5 w-px border-l border-dashed border-blush-200" />

      {/* 右侧信息 */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 p-4">
        <div>
          <div className="flex items-center gap-2">
            {coupon.tag && (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] font-bold",
                  soldOut ? "bg-plum-500/10 text-plum-500" : "bg-gold-400/20 text-gold-500",
                )}
              >
                {coupon.tag}
              </span>
            )}
            {coupon.featured && (
              <span className="inline-flex items-center gap-1 rounded bg-blush-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                <Sparkles className="h-2.5 w-2.5" /> 今日爆款
              </span>
            )}
          </div>
          <h3 className="mt-1.5 truncate text-[15px] font-semibold text-plum-900">{coupon.sub}</h3>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-plum-500">{coupon.scope}</p>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-plum-500">
            <span>
              {soldOut ? "已全部领完" : `剩余 ${remaining} 张 / 共 ${coupon.total} 张`}
            </span>
            <span>每人限领 {coupon.limitPerUser} 张</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-cream-deep">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-700",
                soldOut ? "bg-plum-500/40" : "bg-gradient-to-r from-blush-400 to-blush-600",
              )}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {soldOut ? (
            <button
              disabled
              className="flex-1 cursor-not-allowed rounded-xl bg-cream-deep py-2.5 text-xs font-semibold text-plum-500"
            >
              已抢光 · 等下一波
            </button>
          ) : claimed ? (
            <>
              <button
                onClick={() =>
                  document.getElementById("flower-grid")?.scrollIntoView({ behavior: "smooth" })
                }
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-plum-800 py-2.5 text-xs font-semibold text-white transition hover:bg-plum-900"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                去使用
              </button>
              <button
                onClick={() => copyCode(coupon.code, coupon.sub)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blush-200 px-3 py-2.5 text-xs font-semibold text-blush-700 transition hover:bg-blush-50"
              >
                <Copy className="h-3.5 w-3.5" />
                {coupon.code.slice(-4)}
              </button>
            </>
          ) : (
            <button
              onClick={() => onClaim(coupon.id)}
              disabled={claiming}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition active:scale-[0.98]",
                claiming
                  ? "cursor-wait bg-blush-100 text-blush-700"
                  : "bg-gradient-to-r from-blush-600 to-blush-400 text-white shadow-soft hover:brightness-105",
              )}
            >
              {claiming ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  领取中…
                </>
              ) : (
                <>
                  <Gift className="h-3.5 w-3.5" />
                  立即领取
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* 已领取印章 */}
      {claimed && (
        <span className="pointer-events-none absolute right-3 top-3 rotate-12 rounded-lg border-2 border-blush-400/70 px-2 py-0.5 text-[11px] font-bold tracking-widest text-blush-500/90">
          已领取
        </span>
      )}
    </article>
  );
}

/* ---------------- 限时倒计时 ---------------- */

function FlashCountdown({ target }: { target: number }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const { days, hours, minutes, seconds } = splitDuration(target - now);
  const units = [
    { v: days, label: "天", show: days > 0 },
    { v: hours, label: "时", show: true },
    { v: minutes, label: "分", show: true },
    { v: seconds, label: "秒", show: true },
  ].filter((u) => u.show);

  return (
    <div className="animate-fade-up flex items-center gap-3 rounded-2xl border border-blush-200 bg-white/80 px-4 py-3 shadow-card backdrop-blur [animation-delay:120ms]">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-blush-700">
        <Clock className="h-4 w-4" />
        会员日限时
      </span>
      <div className="flex items-center gap-1.5">
        {units.map((u, i) => (
          <span key={u.label} className="flex items-center gap-1.5">
            <span className="flex min-w-9 flex-col items-center rounded-lg bg-plum-800 px-1.5 py-1 text-white">
              <span className="font-display text-base leading-none font-semibold tabular-nums">
                {pad2(u.v)}
              </span>
            </span>
            <span className={cn("text-xs text-plum-500", i === units.length - 1 && "hidden")}>
              {u.label}
            </span>
          </span>
        ))}
      </div>
      <span className="hidden text-[11px] leading-tight text-plum-500 sm:block">
        距结束
        <br />
        后恢复原价
      </span>
    </div>
  );
}
