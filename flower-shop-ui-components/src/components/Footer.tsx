import { Clock, MapPin, Phone, Ticket } from "lucide-react";
import { useShop } from "@/store/shop";

export default function Footer() {
  const { setDrawerOpen } = useShop();

  return (
    <footer className="border-t border-blush-200/70 bg-plum-900 text-blush-100">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blush-600 text-white">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
                  <path d="M12 2.6c1.9 2.3 2.9 4.5 2.9 6.6 0 1.2-.3 2.2-.9 3.1 1.2-.6 2.4-.9 3.6-.9 2 0 4 .8 6 2.3-1.9 2.4-4.1 3.6-6.4 3.6-1.5 0-3-.5-4.4-1.5.2 1.5-.1 3-1.1 4.4L12 23.4l-.1-.1c-1-1.5-1.3-3-1.1-4.5-1.4 1-2.9 1.5-4.4 1.5-2.3 0-4.5-1.2-6.4-3.6 2-1.5 4-2.3 6-2.3 1.2 0 2.4.3 3.6.9-.6-.9-.9-1.9-.9-3.1 0-2.1 1-4.3 2.9-6.6Z" />
                </svg>
              </span>
              <span className="font-display text-lg font-semibold text-white">拾花 SHIHUA</span>
            </div>
            <p className="mt-4 max-w-xs text-xs leading-relaxed text-blush-200/80">
              城南梧桐里 12 号 · 一家半开放式花艺工作室。
              公告栏与领券中心为前端交互演示，数据保存在浏览器内存中。
            </p>
            <button
              onClick={() => {
                setDrawerOpen(true);
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-blush-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blush-500"
            >
              <Ticket className="h-3.5 w-3.5" />
              打开我的卡包
            </button>
          </div>

          {[
            {
              title: "选购",
              items: ["本周花单", "花艺礼盒", "订阅花（每周一束）", "企业用花"],
            },
            {
              title: "帮助",
              items: ["配送范围与时效", "养护指南", "售后与补寄", "常见问题"],
            },
            {
              title: "关于",
              items: ["工作室故事", "花艺师团队", "合作与加盟", "加入我们"],
            },
          ].map((col) => (
            <div key={col.title}>
              <p className="text-xs font-semibold tracking-widest text-gold-400">{col.title}</p>
              <ul className="mt-4 space-y-2.5 text-xs text-blush-200/80">
                {col.items.map((it) => (
                  <li key={it}>
                    <a href="#top" className="transition hover:text-white">
                      {it}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/10 pt-6 text-xs text-blush-200/70">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" /> 城南梧桐里 12 号
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" /> 10:00 — 22:00
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5" /> 0571-8888-6666
          </span>
          <span className="ml-auto">© 2026 拾花 SHIHUA · 前端演示页面</span>
        </div>
      </div>
    </footer>
  );
}
