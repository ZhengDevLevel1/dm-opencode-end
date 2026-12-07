import { Flower2, MessageSquareHeart, Scissors, Snowflake } from "lucide-react";
import { IMG } from "@/data/mock";
import { useShop } from "@/store/shop";

const POINTS = [
  {
    icon: <Snowflake className="h-5 w-5" />,
    title: "全程冷链",
    desc: "农场预冷 + 冷运专车，花材到店温度不超过 8℃。",
  },
  {
    icon: <Scissors className="h-5 w-5" />,
    title: "花艺师手作",
    desc: "不售卖流水线花束，每单由花艺师现场配色与修剪。",
  },
  {
    icon: <MessageSquareHeart className="h-5 w-5" />,
    title: "手写卡片",
    desc: "300 字以内的心意，我们一笔一笔替你写好。",
  },
  {
    icon: <Flower2 className="h-5 w-5" />,
    title: "七天养护承诺",
    desc: "瓶插期内凋谢免费补寄一次，拍照即可申请。",
  },
];

export default function Story() {
  const { toast } = useShop();

  return (
    <section id="story" className="scroll-mt-24 border-t border-blush-200/70 bg-white/60 py-16 sm:py-20">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
        <div className="animate-fade-up">
          <span className="text-[11px] font-semibold tracking-[0.3em] text-blush-400">
            OUR CRAFT
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-plum-900 sm:text-4xl">
            每一束花，都值得被认真对待
          </h2>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-plum-500">
            拾花的花艺台永远是半开放的——你可以坐在窗边看花艺师为你扎花，
            也可以带走一支单独的尤加利叶。我们相信，花不是礼物，是一种日常。
          </p>

          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {POINTS.map((p) => (
              <li
                key={p.title}
                className="rounded-2xl border border-blush-200/70 bg-cream/80 p-4 transition hover:border-blush-300 hover:bg-blush-50"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blush-100 text-blush-700">
                  {p.icon}
                </span>
                <p className="mt-3 text-sm font-semibold text-plum-900">{p.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-plum-500">{p.desc}</p>
              </li>
            ))}
          </ul>

          <button
            onClick={() =>
              toast({ kind: "info", title: "已为你预约花艺师回电", desc: "演示交互，客服将在 1 小时内联系" })
            }
            className="mt-8 inline-flex items-center gap-2 rounded-full border border-plum-800 px-6 py-3 text-sm font-semibold text-plum-800 transition hover:bg-plum-800 hover:text-white"
          >
            预约 1v1 花艺定制
          </button>
        </div>

        <div className="relative animate-fade-up [animation-delay:120ms]">
          <img
            src={IMG.workshop}
            alt="花艺师在工作室制作花束"
            loading="lazy"
            className="h-[24rem] w-full rounded-[2rem] object-cover shadow-soft sm:h-[30rem]"
          />
          <div className="absolute -bottom-5 right-4 w-52 rotate-[3deg] rounded-2xl bg-white/95 p-4 shadow-soft backdrop-blur">
            <p className="font-display text-sm font-semibold text-plum-900">本周花艺师</p>
            <p className="mt-1 text-xs leading-relaxed text-plum-500">
              阿澄 · 从业 9 年
              <br />
              擅长自然风与野趣配色
            </p>
            <div className="mt-2 flex items-center gap-1 text-gold-400">
              {"★★★★★".split("").map((s, i) => (
                <span key={i} className="text-xs">
                  {s}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
