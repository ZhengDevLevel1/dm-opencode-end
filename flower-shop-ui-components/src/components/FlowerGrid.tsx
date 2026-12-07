import { useState } from "react";
import { BadgePercent, Plus, Ticket, Truck, Sparkles } from "lucide-react";
import { useShop } from "@/store/shop";
import { FLOWERS } from "@/data/mock";
import { cn } from "@/utils/cn";

interface BestCoupon {
  couponId: string;
  sub: string;
  save: number;
  freeShipping: boolean;
}

function pickBest(price: number, claimed: { id: string; sub: string; type: string; value: number; threshold: number }[]): BestCoupon | null {
  let best: BestCoupon | null = null;
  let freeShipping = false;

  for (const c of claimed) {
    if (c.type === "cash" && (c.threshold === 0 || price >= c.threshold)) {
      if (!best || c.value > best.save) {
        best = { couponId: c.id, sub: c.sub, save: c.value, freeShipping: false };
      }
    }
    if (c.type === "discount") {
      const save = Math.round(price * (1 - c.value / 10));
      if (!best || save > best.save) {
        best = { couponId: c.id, sub: c.sub, save, freeShipping: false };
      }
    }
    if (c.type === "shipping") freeShipping = true;
  }
  if (best) best.freeShipping = freeShipping;
  return best;
}

export default function FlowerGrid() {
  const { claimedCoupons, toast } = useShop();
  const [showCouponPrice, setShowCouponPrice] = useState(true);

  return (
    <section id="flower-grid" className="scroll-mt-24 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-blush-100 px-3 py-1 text-[11px] font-semibold tracking-widest text-blush-700">
              <Sparkles className="h-3.5 w-3.5" />
              THIS WEEK
            </span>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-plum-900 sm:text-4xl">
              本期花单
            </h2>
            <p className="mt-2 text-sm text-plum-500">
              领取优惠券后，这里会实时显示每一束花的「券后价」。
            </p>
          </div>

          <button
            onClick={() => setShowCouponPrice((v) => !v)}
            className={cn(
              "flex items-center gap-3 rounded-full border px-4 py-2.5 text-xs font-semibold transition",
              showCouponPrice
                ? "border-blush-400 bg-blush-50 text-blush-700"
                : "border-blush-200 bg-white text-plum-500",
            )}
          >
            <span
              className={cn(
                "relative h-4 w-8 rounded-full transition",
                showCouponPrice ? "bg-blush-600" : "bg-cream-deep",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all",
                  showCouponPrice ? "left-4" : "left-0.5",
                )}
              />
            </span>
            显示券后价
          </button>
        </div>

        {claimedCoupons.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-blush-300 bg-blush-50/70 px-4 py-3 text-xs text-plum-700">
            <BadgePercent className="h-4 w-4 text-blush-600" />
            已自动匹配卡包中最优优惠券，共 {claimedCoupons.length} 张可用
            <button
              onClick={() => document.getElementById("coupon-center")?.scrollIntoView({ behavior: "smooth" })}
              className="ml-auto font-semibold text-blush-700 underline decoration-blush-300 underline-offset-2"
            >
              查看卡包
            </button>
          </div>
        )}

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FLOWERS.map((f, i) => {
            const best = pickBest(f.price, claimedCoupons);
            const finalPrice = best ? Math.max(0, f.price - best.save) : f.price;
            return (
              <article
                key={f.id}
                className="group animate-fade-up overflow-hidden rounded-3xl border border-blush-200/70 bg-white/90 shadow-card transition duration-300 hover:-translate-y-1.5 hover:shadow-soft"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="relative aspect-[5/4] overflow-hidden">
                  <img
                    src={f.image}
                    alt={f.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    {f.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-plum-700 backdrop-blur"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                  {best && showCouponPrice && (
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-plum-800/90 px-2.5 py-1 text-[11px] font-semibold text-gold-400 backdrop-blur">
                      <Ticket className="h-3 w-3" />
                      券后 ¥{finalPrice}
                    </span>
                  )}
                </div>

                <div className="p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="truncate text-[15px] font-semibold text-plum-900">{f.name}</h3>
                    <p className="shrink-0 font-display text-lg font-semibold text-plum-900">
                      ¥{finalPrice}
                      {best && showCouponPrice && (
                        <span className="ml-1 text-xs font-normal text-plum-500/70 line-through">
                          {f.price}
                        </span>
                      )}
                    </p>
                  </div>
                  <p className="mt-0.5 text-[11px] italic text-blush-400">{f.latin}</p>
                  <p className="mt-2 line-clamp-1 text-xs text-plum-500">{f.note}</p>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-blush-100 pt-3">
                    <span className="min-w-0 flex-1 truncate text-[11px] text-plum-500">
                      {best && showCouponPrice ? (
                        <span className="text-moss-600">
                          已省 ¥{best.save}
                          {best.freeShipping ? " · 免运费" : ""}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Truck className="h-3 w-3" />
                          同城 2h 送达
                        </span>
                      )}
                    </span>
                    <button
                      onClick={() =>
                        toast({
                          kind: "success",
                          title: `已把「${f.name}」放进花篮`,
                          desc: best ? `结算时将抵扣 ¥${best.save}` : "先去领券可以省更多",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-blush-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blush-700 active:scale-95"
                    >
                      <Plus className="h-3 w-3" />
                      加入花篮
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
