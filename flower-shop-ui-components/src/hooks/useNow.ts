import { useEffect, useState } from "react";
import { pad2 } from "@/utils/format";

/** 店铺营业时间（整点） */
export const OPEN_HOUR = 10;
export const CLOSE_HOUR = 22;

export const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/** 每 intervalMs 毫秒刷新一次的当前时间（对齐到整秒） */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let intervalId = 0;
    const delay = intervalMs - (Date.now() % intervalMs);
    const timeoutId = window.setTimeout(() => {
      setNow(new Date());
      intervalId = window.setInterval(() => setNow(new Date()), intervalMs);
    }, delay);
    return () => {
      window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
    };
  }, [intervalMs]);

  return now;
}

export function formatClock(d: Date, withSeconds = true) {
  const base = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  return withSeconds ? `${base}:${pad2(d.getSeconds())}` : base;
}

/** 按时段返回问候语 */
export function greetingOf(d: Date) {
  const h = d.getHours();
  if (h < 5) return "夜深了";
  if (h < 9) return "早安";
  if (h < 12) return "上午好";
  if (h < 14) return "午安";
  if (h < 18) return "下午好";
  if (h < CLOSE_HOUR) return "晚上好";
  return "夜深了";
}

function fmtMinutes(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h <= 0) return `${m} 分钟`;
  if (m === 0) return `${h} 小时`;
  return `${h} 小时 ${m} 分`;
}

/** 根据当前时间计算营业状态 */
export function shopStatus(now: Date) {
  const h = now.getHours();
  const mins = h * 60 + now.getMinutes();
  const isOpen = h >= OPEN_HOUR && h < CLOSE_HOUR;

  if (isOpen) {
    return {
      isOpen,
      short: "营业中",
      label: `营业中 · 距打烊 ${fmtMinutes(CLOSE_HOUR * 60 - mins)}`,
    };
  }
  return {
    isOpen,
    short: "休息中",
    label:
      h < OPEN_HOUR
        ? `休息中 · ${pad2(OPEN_HOUR)}:00 开门`
        : `已打烊 · 明早 ${pad2(OPEN_HOUR)}:00 开门`,
  };
}
