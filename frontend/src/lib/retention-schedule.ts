export type RetentionFrequency = "daily" | "weekly" | "monthly";

export interface RetentionScheduleValue {
  mode: RetentionFrequency | "custom";
  hour: number;
  minute: number;
  weekdays: number[];
  dayOfMonth: number;
}

export const RETENTION_WEEKDAYS = [
  { value: 1, name: "周一", short: "一", cron: "MON" },
  { value: 2, name: "周二", short: "二", cron: "TUE" },
  { value: 3, name: "周三", short: "三", cron: "WED" },
  { value: 4, name: "周四", short: "四", cron: "THU" },
  { value: 5, name: "周五", short: "五", cron: "FRI" },
  { value: 6, name: "周六", short: "六", cron: "SAT" },
  { value: 7, name: "周日", short: "日", cron: "SUN" },
] as const;

const DEFAULT_SCHEDULE: RetentionScheduleValue = {
  mode: "daily",
  hour: 3,
  minute: 30,
  weekdays: [1],
  dayOfMonth: 1,
};

const CRON_WEEKDAYS = new Map<string, number>([
  ["MON", 1],
  ["TUE", 2],
  ["WED", 3],
  ["THU", 4],
  ["FRI", 5],
  ["SAT", 6],
  ["SUN", 7],
  ["0", 7],
  ["1", 1],
  ["2", 2],
  ["3", 3],
  ["4", 4],
  ["5", 5],
  ["6", 6],
  ["7", 7],
]);

function toNumber(value: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed >= min && parsed <= max ? parsed : null;
}

function customSchedule(hour = DEFAULT_SCHEDULE.hour, minute = DEFAULT_SCHEDULE.minute) {
  return {
    mode: "custom" as const,
    hour,
    minute,
    weekdays: [...DEFAULT_SCHEDULE.weekdays],
    dayOfMonth: DEFAULT_SCHEDULE.dayOfMonth,
  };
}

export function parseRetentionCron(cron: string): RetentionScheduleValue {
  const parts = cron.trim().replace(/\s+/g, " ").split(" ");
  if (parts.length !== 6) return customSchedule();
  const [second, minuteRaw, hourRaw, dayOfMonthRaw, month, weekdayRaw] = parts;
  const minute = toNumber(minuteRaw, 0, 59);
  const hour = toNumber(hourRaw, 0, 23);
  if (minute === null || hour === null) return customSchedule();
  if (second !== "0" || month !== "*") return customSchedule(hour, minute);

  if (dayOfMonthRaw === "*" && weekdayRaw === "*") {
    return { mode: "daily", hour, minute, weekdays: [1], dayOfMonth: 1 };
  }

  if (dayOfMonthRaw === "*" && weekdayRaw !== "*") {
    const weekdays = Array.from(
      new Set(
        weekdayRaw
          .split(",")
          .map((token) => CRON_WEEKDAYS.get(token.toUpperCase()))
          .filter((value): value is number => value !== undefined),
      ),
    ).sort((left, right) => left - right);
    if (weekdays.length > 0) {
      return { mode: "weekly", hour, minute, weekdays, dayOfMonth: 1 };
    }
  }

  const dayOfMonth = toNumber(dayOfMonthRaw, 1, 31);
  if (dayOfMonth !== null && weekdayRaw === "*") {
    return {
      mode: "monthly",
      hour,
      minute,
      weekdays: [1],
      dayOfMonth,
    };
  }

  return customSchedule(hour, minute);
}

export function buildRetentionCron(schedule: RetentionScheduleValue): string {
  const hour = Math.min(23, Math.max(0, schedule.hour));
  const minute = Math.min(59, Math.max(0, schedule.minute));
  if (schedule.mode === "weekly") {
    const tokens = RETENTION_WEEKDAYS.filter((day) =>
      schedule.weekdays.includes(day.value),
    ).map((day) => day.cron);
    const days = tokens.length > 0 ? tokens.join(",") : "MON";
    return `0 ${minute} ${hour} * * ${days}`;
  }
  if (schedule.mode === "monthly") {
    const day = Math.min(31, Math.max(1, schedule.dayOfMonth));
    return `0 ${minute} ${hour} ${day} * *`;
  }
  return `0 ${minute} ${hour} * * *`;
}

export function describeRetentionSchedule(schedule: RetentionScheduleValue): string {
  if (schedule.mode === "custom") return "按自定义 Cron 表达式执行";
  const time = `${String(schedule.hour).padStart(2, "0")}:${String(schedule.minute).padStart(2, "0")}`;
  if (schedule.mode === "weekly") {
    const names = RETENTION_WEEKDAYS.filter((day) =>
      schedule.weekdays.includes(day.value),
    ).map((day) => day.short);
    return names.length > 0
      ? `每周${names.join("、")} ${time} 自动清理`
      : `每周 ${time} 自动清理`;
  }
  if (schedule.mode === "monthly") {
    return `每月 ${schedule.dayOfMonth} 日 ${time} 自动清理`;
  }
  return `每天 ${time} 自动清理`;
}
