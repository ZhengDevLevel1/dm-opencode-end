import { useLayoutEffect, useRef } from "react";
import { formatClock, greetingOf, shopStatus, useNow, WEEKDAYS } from "@/hooks/useNow";
import { cn } from "@/utils/cn";

/** 花瓣路径（以表盘中心 100,100 为原点，顶端为 12 点方向） */
const OUTER_PETAL = "M100 8 C 114 22, 116 44, 100 64 C 84 44, 86 22, 100 8 Z";
const INNER_PETAL = "M100 24 C 110 34, 111 50, 100 66 C 89 50, 90 34, 100 24 Z";
const OUTER_FILLS = ["#f0a3b8", "#f5b9c9", "#fbd8e1"]; // 每 3 片一片深色，对应 12/3/6/9 点

const MARKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * 30 * Math.PI) / 180;
  const r = 46;
  return {
    x: +(100 + Math.sin(a) * r).toFixed(2),
    y: +(100 - Math.cos(a) * r).toFixed(2),
    major: i % 3 === 0,
  };
});

export default function FlowerClock({ className }: { className?: string }) {
  const now = useNow(1000);
  const hourRef = useRef<SVGGElement>(null);
  const minuteRef = useRef<SVGGElement>(null);
  const secondRef = useRef<SVGGElement>(null);

  // 用 rAF 直接驱动指针，秒针平滑扫动，不触发 React 重渲染
  useLayoutEffect(() => {
    let raf = 0;
    const render = () => {
      const d = new Date();
      const s = d.getSeconds() + d.getMilliseconds() / 1000;
      const m = d.getMinutes() + s / 60;
      const h = (d.getHours() % 12) + m / 60;
      hourRef.current?.setAttribute("transform", `rotate(${(h * 30).toFixed(3)} 100 100)`);
      minuteRef.current?.setAttribute("transform", `rotate(${(m * 6).toFixed(3)} 100 100)`);
      secondRef.current?.setAttribute("transform", `rotate(${(s * 6).toFixed(3)} 100 100)`);
      raf = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(raf);
  }, []);

  const status = shopStatus(now);

  return (
    <div
      className={cn(
        "absolute right-3 top-3 z-10 w-40 rotate-[5deg] rounded-2xl border border-blush-200 bg-white/95 px-3 pb-3 pt-2.5 text-center shadow-soft backdrop-blur transition duration-500 hover:rotate-0 sm:-right-5 sm:-top-6 sm:w-44",
        className,
      )}
    >
      <p className="text-[11px] font-semibold tracking-[0.3em] text-blush-400">SHIHUA TIME</p>

      <svg
        viewBox="0 0 200 200"
        role="img"
        aria-label={`花朵时钟，当前时间 ${formatClock(now)}`}
        className="mx-auto mt-1 h-24 w-24 drop-shadow-[0_10px_14px_rgba(99,41,63,0.16)] sm:h-28 sm:w-28"
      >
        <defs>
          <radialGradient id="flower-clock-dial" cx="50%" cy="42%" r="60%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#fff3f6" />
          </radialGradient>
        </defs>

        {/* 外层花瓣 */}
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={`o${i}`}
            d={OUTER_PETAL}
            fill={OUTER_FILLS[i % 3]}
            transform={`rotate(${i * 30} 100 100)`}
          />
        ))}
        {/* 内层花瓣（错开 15°） */}
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={`i${i}`}
            d={INNER_PETAL}
            fill="#ffecf1"
            transform={`rotate(${i * 30 + 15} 100 100)`}
          />
        ))}

        {/* 表盘 */}
        <circle cx="100" cy="100" r="58" fill="url(#flower-clock-dial)" stroke="#f5b9c9" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="52" fill="none" stroke="#fbd8e1" strokeWidth="0.75" />

        {/* 刻度 */}
        {MARKS.map((m, i) => (
          <circle key={`m${i}`} cx={m.x} cy={m.y} r={m.major ? 3 : 1.6} fill={m.major ? "#cf9433" : "#ec93ab"} />
        ))}

        {/* 指针 */}
        <g ref={hourRef}>
          <line x1="100" y1="108" x2="100" y2="66" stroke="#63293f" strokeWidth="5" strokeLinecap="round" />
        </g>
        <g ref={minuteRef}>
          <line x1="100" y1="110" x2="100" y2="46" stroke="#471c2c" strokeWidth="3.2" strokeLinecap="round" />
        </g>
        <g ref={secondRef}>
          <line x1="100" y1="116" x2="100" y2="40" stroke="#d96b8b" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="100" cy="40" r="2.4" fill="#d96b8b" />
        </g>
        <circle cx="100" cy="100" r="4.2" fill="#cf9433" />
        <circle cx="100" cy="100" r="1.6" fill="#ffffff" />
      </svg>

      <p className="mt-1 font-display text-[22px] font-semibold leading-none tabular-nums text-plum-900">
        {formatClock(now)}
      </p>
      <p className="mt-1 text-xs text-plum-500">
        {now.getMonth() + 1}月{now.getDate()}日 · {WEEKDAYS[now.getDay()]}
      </p>
      <span
        className={cn(
          "mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
          status.isOpen ? "bg-moss-500/15 text-moss-600" : "bg-plum-700/10 text-plum-700",
        )}
      >
        <span className={cn("h-1.5 w-1.5 rounded-full", status.isOpen ? "bg-moss-500" : "bg-plum-700/60")} />
        {greetingOf(now)} · {status.short}
      </span>
    </div>
  );
}
