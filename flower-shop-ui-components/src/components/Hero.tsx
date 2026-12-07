import { ArrowRight, Leaf, Star, Timer, Truck } from "lucide-react";
import { useShop } from "@/store/shop";
import { IMG } from "@/data/mock";
import FlowerClock from "@/components/FlowerClock";

export default function Hero() {
  const { claimedCoupons } = useShop();
  const saved = claimedCoupons.filter((c) => c.type === "cash").reduce((s, c) => s + c.value, 0);

  return (
    <section id="top" className="relative overflow-hidden">
      {/* 背景装饰 */}
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 animate-float-slow rounded-full bg-blush-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 top-40 h-80 w-80 animate-float rounded-full bg-gold-400/15 blur-3xl" />

      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        {/* 文案 */}
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-blush-200 bg-white/80 px-3.5 py-1.5 text-xs font-medium text-blush-700 shadow-card">
            <Truck className="h-3.5 w-3.5" />
            同城 2 小时送达 · 环城高速内当日极送
          </span>

          <h1 className="mt-5 font-display text-4xl leading-[1.15] font-semibold tracking-tight text-plum-900 sm:text-5xl lg:text-6xl">
            把春天
            <span className="relative mx-1 inline-block text-blush-600">
              折进纸里
              <svg
                viewBox="0 0 120 10"
                className="absolute -bottom-1 left-0 h-2.5 w-full text-blush-300"
                preserveAspectRatio="none"
                aria-hidden
              >
                <path
                  d="M2 6c30-4 60 4 116-2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            ，寄给想念的人
          </h1>

          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-plum-500">
            拾花是一家开在城南梧桐里的花艺工作室。每日 06:30 从昆明与肯尼亚农场直采，
            冷链直达门店；花艺师现场手作，附手写卡片，让每一束花都带着体温出发。
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#flower-grid"
              className="group inline-flex items-center gap-2 rounded-full bg-plum-800 px-6 py-3.5 text-sm font-semibold text-white shadow-soft transition hover:bg-plum-900"
            >
              逛逛本周花单
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </a>
            <a
              href="#coupon-center"
              className="group inline-flex items-center gap-2 rounded-full border border-blush-300 bg-white/80 px-6 py-3.5 text-sm font-semibold text-blush-700 transition hover:border-blush-500 hover:bg-blush-50"
            >
              <Timer className="h-4 w-4" />
              领取新人优惠券
            </a>
          </div>

          <dl className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-5">
            {[
              { v: "12.6万", k: "累计送出花束" },
              { v: "4.9", k: "复购评分", star: true },
              { v: "39", k: "覆盖城市" },
            ].map((s) => (
              <div key={s.k}>
                <dt className="flex items-center gap-1 font-display text-2xl font-semibold text-plum-900">
                  {s.v}
                  {s.star && <Star className="h-4 w-4 fill-gold-400 text-gold-400" />}
                </dt>
                <dd className="mt-0.5 text-xs text-plum-500">{s.k}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* 图片组合 */}
        <div className="relative animate-fade-up [animation-delay:140ms]">
          <div className="relative overflow-hidden rounded-[2rem] border border-white/60 shadow-soft">
            <img
              src={IMG.hero}
              alt="粉色玫瑰花束"
              className="h-[22rem] w-full object-cover sm:h-[26rem] lg:h-[30rem]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-plum-900/35 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-4 rounded-2xl bg-white/85 px-4 py-3 backdrop-blur">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-moss-600">
                <Leaf className="h-3.5 w-3.5" />
                今日到货 · 芍药 / 雪山玫瑰
              </p>
              <p className="mt-1 text-xs text-plum-500">冷链 4℃ 恒温 · 瓶插期 7—10 天</p>
            </div>
          </div>

          {/* 浮动券卡片 */}
          <a
            href="#coupon-center"
            className="absolute -bottom-6 -left-2 flex w-60 rotate-[-4deg] items-center gap-3 rounded-2xl border border-blush-200 bg-white/95 p-3.5 shadow-soft backdrop-blur transition hover:rotate-0 hover:shadow-card sm:-left-6"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blush-500 to-blush-700 font-display text-sm font-bold text-white">
              ¥60
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-plum-900">会员日大额满减券</span>
              <span className="mt-0.5 block text-[11px] text-plum-500">
                {saved > 0 ? `卡包已可省 ¥${saved}` : "满 ¥199 可用 · 限量 500 张"}
              </span>
            </span>
            <span className="rounded-full bg-blush-600 px-2.5 py-1 text-[10px] font-bold text-white">
              领取
            </span>
          </a>

          {/* 花朵时钟装饰 */}
          <FlowerClock />
        </div>
      </div>
    </section>
  );
}
