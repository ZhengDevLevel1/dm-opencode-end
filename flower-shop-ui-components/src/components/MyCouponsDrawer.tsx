import { Copy, ShoppingBag, Ticket, Trash2, X } from "lucide-react";
import { useShop } from "@/store/shop";
import { COUPON_TYPE_META } from "@/data/mock";
import { cn } from "@/utils/cn";

export default function MyCouponsDrawer() {
  const { drawerOpen, setDrawerOpen, claimedCoupons, copyCode, removeCoupon } = useShop();

  const savedTotal = claimedCoupons
    .filter((c) => c.type === "cash")
    .reduce((s, c) => s + c.value, 0);

  return (
    <div
      className={cn(
        "fixed inset-0 z-[85] transition-opacity duration-300",
        drawerOpen ? "opacity-100" : "pointer-events-none opacity-0",
      )}
      aria-hidden={!drawerOpen}
    >
      <div
        className="absolute inset-0 bg-plum-900/45 backdrop-blur-sm"
        onClick={() => setDrawerOpen(false)}
      />
      <aside
        className={cn(
          "absolute right-0 top-0 flex h-full w-[min(92vw,25rem)] flex-col bg-cream shadow-soft transition-transform duration-300 ease-out",
          drawerOpen ? "translate-x-0" : "translate-x-full",
        )}
      >
        {/* 抽屉头部 */}
        <header className="relative overflow-hidden bg-gradient-to-br from-plum-800 to-plum-700 px-5 pb-6 pt-5 text-white">
          <div className="pointer-events-none absolute -right-6 -top-8 h-28 w-28 animate-spin-slow rounded-full border border-dashed border-white/20" />
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.32em] text-blush-200">My wallet</p>
              <h3 className="mt-1 font-display text-2xl font-semibold">我的卡包</h3>
            </div>
            <button
              onClick={() => setDrawerOpen(false)}
              className="rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
              aria-label="关闭卡包"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 flex items-center gap-5 text-sm">
            <span className="inline-flex items-center gap-1.5">
              <Ticket className="h-4 w-4 text-blush-200" />
              已领 {claimedCoupons.length} 张
            </span>
            <span className="text-blush-100">
              可省 <b className="font-display text-lg text-gold-400">¥{savedTotal}</b>
            </span>
          </div>
        </header>

        {/* 列表 */}
        <div className="flex-1 overflow-y-auto px-4 py-5">
          {claimedCoupons.length === 0 ? (
            <div className="mt-16 flex flex-col items-center px-6 text-center">
              <span className="flex h-16 w-16 animate-float items-center justify-center rounded-2xl bg-blush-100 text-3xl">
                🌷
              </span>
              <p className="mt-5 font-display text-lg font-semibold text-plum-800">卡包还是空的</p>
              <p className="mt-2 text-xs leading-relaxed text-plum-500">
                去领券中心挑几张喜欢的券吧，结算时勾选就能直接抵扣。
              </p>
              <button
                onClick={() => {
                  setDrawerOpen(false);
                  document.getElementById("coupon-center")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="mt-6 rounded-full bg-gradient-to-r from-blush-600 to-blush-400 px-5 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:brightness-105"
              >
                去领券中心
              </button>
            </div>
          ) : (
            <ul className="space-y-3">
              {claimedCoupons.map((c) => {
                const label =
                  c.type === "cash"
                    ? `¥${c.value}`
                    : c.type === "discount"
                      ? `${c.value}折`
                      : c.type === "shipping"
                        ? "免运"
                        : "赠";
                return (
                  <li
                    key={c.id}
                    className="animate-slide-left relative overflow-hidden rounded-2xl border border-blush-200 bg-white p-3.5 shadow-card"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-16 w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-xl bg-blush-50 text-blush-700">
                        <span className="font-display text-2xl leading-none font-semibold">
                          {label}
                        </span>
                        <span className="mt-0.5 text-[10px]">
                          {c.threshold > 0 ? `满${c.threshold}` : "无门槛"}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-bold text-white",
                              COUPON_TYPE_META[c.type].badge,
                            )}
                          >
                            {COUPON_TYPE_META[c.type].label}
                          </span>
                          <span className="text-[11px] text-plum-500">
                            {c.claimedAt
                              ? new Date(c.claimedAt).toLocaleTimeString("zh-CN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                }) + " 领取"
                              : ""}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-sm font-semibold text-plum-900">{c.sub}</p>
                        <p className="mt-0.5 truncate text-[11px] text-plum-500">
                          {c.code} · {c.validDays} 天内有效
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-dashed border-blush-200 pt-3">
                      <span className="text-[11px] text-plum-500">{c.rule}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => copyCode(c.code, c.sub)}
                          className="inline-flex items-center gap-1 rounded-lg border border-blush-200 px-2.5 py-1.5 text-[11px] font-semibold text-blush-700 transition hover:bg-blush-50"
                        >
                          <Copy className="h-3 w-3" />
                          复制券码
                        </button>
                        <button
                          onClick={() => removeCoupon(c.id)}
                          className="rounded-lg p-1.5 text-plum-500/70 transition hover:bg-cream-deep hover:text-blush-700"
                          aria-label="作废该券"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* 抽屉底部 */}
        <footer className="border-t border-blush-200 bg-white/70 p-4">
          <button
            onClick={() => {
              setDrawerOpen(false);
              document.getElementById("flower-grid")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-plum-800 py-3 text-sm font-semibold text-white transition hover:bg-plum-900"
          >
            <ShoppingBag className="h-4 w-4" />
            去挑选鲜花
          </button>
          <p className="mt-2 text-center text-[11px] text-plum-500">
            演示环境：数据仅保存在当前页面内存中
          </p>
        </footer>
      </aside>
    </div>
  );
}
