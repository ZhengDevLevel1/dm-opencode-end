import { memo, useId, useLayoutEffect, useRef, type RefObject } from "react";
import { useNow } from "@/hooks/use-now";
import { businessHourFor, timeToMinutes } from "@/lib/business-hours";
import { cn } from "@/lib/cn";
import type { BusinessHourVO } from "@/types/api";

const OUTER_PETAL = "M100 8 C 114 22, 116 44, 100 64 C 84 44, 86 22, 100 8 Z";
const INNER_PETAL = "M100 24 C 110 34, 111 50, 100 66 C 89 50, 90 34, 100 24 Z";
const OUTER_FILLS = ["#f0a3b8", "#f5b9c9", "#fbd8e1"];

const MARKS = Array.from({ length: 12 }, (_, index) => {
  const angle = (index * 30 * Math.PI) / 180;
  const radius = 46;
  return {
    x: +(100 + Math.sin(angle) * radius).toFixed(2),
    y: +(100 - Math.cos(angle) * radius).toFixed(2),
    major: index % 3 === 0,
  };
});

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function formatClock(date: Date) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

function greetingOf(date: Date) {
  const hour = date.getHours();
  if (hour < 5) return "夜深了";
  if (hour < 9) return "早安";
  if (hour < 12) return "上午好";
  if (hour < 14) return "午安";
  if (hour < 18) return "下午好";
  if (hour < 22) return "晚上好";
  return "夜深了";
}

const FlowerClockDial = memo(function FlowerClockDial({
  dialId,
  svgRef,
}: {
  dialId: string;
  svgRef: RefObject<SVGSVGElement | null>;
}) {
  const hourRef = useRef<SVGGElement>(null);
  const minuteRef = useRef<SVGGElement>(null);
  const secondRef = useRef<SVGGElement>(null);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    let frame = 0;
    let running = false;
    let observer: IntersectionObserver | null = null;

    const render = () => {
      if (!running) return;
      const date = new Date();
      const seconds = date.getSeconds() + date.getMilliseconds() / 1000;
      const minutes = date.getMinutes() + seconds / 60;
      const hours = (date.getHours() % 12) + minutes / 60;
      hourRef.current?.setAttribute("transform", `rotate(${(hours * 30).toFixed(3)} 100 100)`);
      minuteRef.current?.setAttribute("transform", `rotate(${(minutes * 6).toFixed(3)} 100 100)`);
      secondRef.current?.setAttribute("transform", `rotate(${(seconds * 6).toFixed(3)} 100 100)`);
      frame = requestAnimationFrame(render);
    };
    const stop = () => {
      running = false;
      if (frame !== 0) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    const start = () => {
      if (running) return;
      running = true;
      render();
    };

    start();
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            start();
          } else {
            stop();
          }
        },
        { threshold: 0 },
      );
      observer.observe(svg);
    }
    return () => {
      stop();
      observer?.disconnect();
    };
  }, [svgRef]);

  return (
    <svg
      ref={svgRef}
      role="img"
      viewBox="0 0 200 200"
      className="mx-auto mt-1 h-24 w-24 drop-shadow-[0_10px_14px_rgba(99,41,63,0.16)] sm:h-28 sm:w-28"
    >
      <defs>
        <radialGradient id={dialId} cx="50%" cy="42%" r="60%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#fff3f6" />
        </radialGradient>
      </defs>

      {Array.from({ length: 12 }, (_, index) => (
        <path
          key={`outer-${index}`}
          d={OUTER_PETAL}
          fill={OUTER_FILLS[index % 3]}
          transform={`rotate(${index * 30} 100 100)`}
        />
      ))}
      {Array.from({ length: 12 }, (_, index) => (
        <path
          key={`inner-${index}`}
          d={INNER_PETAL}
          fill="#ffecf1"
          transform={`rotate(${index * 30 + 15} 100 100)`}
        />
      ))}

      <circle
        cx="100"
        cy="100"
        r="58"
        fill={`url(#${dialId})`}
        stroke="#f5b9c9"
        strokeWidth="1.5"
      />
      <circle cx="100" cy="100" r="52" fill="none" stroke="#fbd8e1" strokeWidth="0.75" />

      {MARKS.map((mark, index) => (
        <circle
          key={`mark-${index}`}
          cx={mark.x}
          cy={mark.y}
          r={mark.major ? 3 : 1.6}
          fill={mark.major ? "#cf9433" : "#ec93ab"}
        />
      ))}

      <g ref={hourRef}>
        <line
          x1="100"
          y1="108"
          x2="100"
          y2="66"
          stroke="#63293f"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
      <g ref={minuteRef}>
        <line
          x1="100"
          y1="110"
          x2="100"
          y2="46"
          stroke="#471c2c"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </g>
      <g ref={secondRef}>
        <line
          x1="100"
          y1="116"
          x2="100"
          y2="40"
          stroke="#d96b8b"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="100" cy="40" r="2.4" fill="#d96b8b" />
      </g>
      <circle cx="100" cy="100" r="4.2" fill="#cf9433" />
      <circle cx="100" cy="100" r="1.6" fill="#ffffff" />
    </svg>
  );
});

export function FlowerClock({
  className,
  businessHours,
}: {
  className?: string;
  businessHours?: BusinessHourVO[];
}) {
  const now = useNow(1000);
  const dialId = `flower-clock-dial-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const svgRef = useRef<SVGSVGElement>(null);

  useLayoutEffect(() => {
    svgRef.current?.setAttribute("aria-label", `花朵时钟，当前时间 ${formatClock(now)}`);
  }, [now]);

  const todayHours = businessHours ? businessHourFor(now, businessHours) : null;
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const active = Boolean(
    todayHours?.enabled &&
      minutesNow >= timeToMinutes(todayHours.openTime) &&
      minutesNow <= timeToMinutes(todayHours.closeTime),
  );
  const statusText =
    businessHours === undefined
      ? "营业时间加载中"
      : active
        ? "营业中"
        : todayHours?.enabled
          ? "休息中"
          : "今日休息";

  return (
    <div
      className={cn(
        "motion-reveal absolute top-2 right-2 z-20 w-40 rotate-[5deg] rounded-2xl border border-flower-rose/20 bg-card/95 px-3 pt-2.5 pb-3 text-center shadow-[var(--shadow-card)] backdrop-blur transition duration-500 hover:rotate-0! sm:-top-6 sm:-right-5 sm:w-44",
        className,
      )}
    >
      <p className="text-[10px] font-semibold tracking-[0.3em] text-flower-rose/80">
        SHIHUA TIME
      </p>

      <FlowerClockDial dialId={dialId} svgRef={svgRef} />

      <p className="mt-1 font-display text-[22px] leading-none font-semibold tracking-tight text-foreground tabular-nums">
        {formatClock(now)}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {now.getMonth() + 1}月{now.getDate()}日 · {WEEKDAYS[now.getDay()]}
      </p>
      <span
        className={cn(
          "mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
          active ? "bg-success/15 text-success" : "bg-muted text-muted-foreground",
        )}
      >
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            active ? "motion-urgent bg-success" : "bg-muted-foreground/60",
          )}
        />
        {greetingOf(now)} · {statusText}
      </span>
    </div>
  );
}
