import { useMemo } from "react";
import { Clock3 } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  RETENTION_WEEKDAYS,
  buildRetentionCron,
  describeRetentionSchedule,
  parseRetentionCron,
  type RetentionFrequency,
  type RetentionScheduleValue,
} from "@/lib/retention-schedule";
import { CustomSelect } from "@/components/ui/custom-select";

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) => ({
  value: String(hour),
  label: `${String(hour).padStart(2, "0")} 时`,
}));

const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, minute) => ({
  value: String(minute),
  label: `${String(minute).padStart(2, "0")} 分`,
}));

const DAY_OPTIONS = Array.from({ length: 31 }, (_, index) => ({
  value: String(index + 1),
  label: `${index + 1} 日`,
}));

const FREQUENCIES: Array<{ value: RetentionFrequency; label: string; hint: string }> = [
  { value: "daily", label: "每天", hint: "每天执行一次" },
  { value: "weekly", label: "每周", hint: "按星期几执行" },
  { value: "monthly", label: "每月", hint: "每月固定日期执行" },
];

interface RetentionScheduleEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  id?: string;
}

export function RetentionScheduleEditor({
  value,
  onChange,
  disabled,
  id = "retention-schedule",
}: RetentionScheduleEditorProps) {
  const parsed = useMemo(() => parseRetentionCron(value), [value]);
  const isCustom = parsed.mode === "custom";

  const update = (patch: Partial<RetentionScheduleValue>) => {
    onChange(buildRetentionCron({ ...parsed, ...patch }));
  };

  const selectFrequency = (mode: RetentionFrequency) => {
    const weekdays = parsed.weekdays.length > 0 ? parsed.weekdays : [1];
    onChange(buildRetentionCron({ ...parsed, mode, weekdays }));
  };

  const toggleWeekday = (day: number) => {
    const selected = parsed.weekdays.includes(day);
    if (selected && parsed.weekdays.length === 1) return;
    const weekdays = selected
      ? parsed.weekdays.filter((item) => item !== day)
      : [...parsed.weekdays, day].sort((left, right) => left - right);
    update({ weekdays });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1"
          role="group"
          aria-label="自动清理频率"
        >
          {FREQUENCIES.map((frequency) => {
            const active = parsed.mode === frequency.value;
            return (
              <button
                key={frequency.value}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                title={frequency.hint}
                onClick={() => selectFrequency(frequency.value)}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
                  active
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {frequency.label}
              </button>
            );
          })}
        </div>
        {!isCustom ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">执行时间</span>
            <div className="w-[92px]">
              <CustomSelect
                id={`${id}-hour`}
                value={String(parsed.hour)}
                onChange={(next) => update({ hour: Number(next) })}
                options={HOUR_OPTIONS}
                disabled={disabled}
                aria-label="自动清理小时"
                placeholderSelectable={false}
                className="h-9 text-xs md:text-xs"
              />
            </div>
            <span className="text-muted-foreground">:</span>
            <div className="w-[92px]">
              <CustomSelect
                id={`${id}-minute`}
                value={String(parsed.minute)}
                onChange={(next) => update({ minute: Number(next) })}
                options={MINUTE_OPTIONS}
                disabled={disabled}
                aria-label="自动清理分钟"
                placeholderSelectable={false}
                className="h-9 text-xs md:text-xs"
              />
            </div>
          </div>
        ) : null}
      </div>

      {parsed.mode === "weekly" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">重复日期</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="自动清理星期">
            {RETENTION_WEEKDAYS.map((day) => {
              const selected = parsed.weekdays.includes(day.value);
              const lastSelected = selected && parsed.weekdays.length === 1;
              return (
                <button
                  key={day.value}
                  type="button"
                  aria-pressed={selected}
                  title={lastSelected ? "至少保留一天" : day.name}
                  disabled={disabled}
                  onClick={() => toggleWeekday(day.value)}
                  className={cn(
                    "h-8 min-w-11 cursor-pointer rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
                    selected
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border/70 bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                    lastSelected && "cursor-default",
                  )}
                >
                  {day.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {parsed.mode === "monthly" ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">每月日期</span>
          <div className="w-[92px]">
            <CustomSelect
              id={`${id}-day`}
              value={String(parsed.dayOfMonth)}
              onChange={(next) => update({ dayOfMonth: Number(next) })}
              options={DAY_OPTIONS}
              disabled={disabled}
              aria-label="自动清理日期"
              placeholderSelectable={false}
              className="h-9 text-xs md:text-xs"
            />
          </div>
          <span className="text-muted-foreground">日执行</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/20 bg-primary/[0.06] px-3 py-2">
        <Clock3 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
        <span className="text-xs font-medium">{describeRetentionSchedule(parsed)}</span>
      </div>

      {isCustom ? (
        <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[11px] text-warning-foreground">
          当前周期为自定义 Cron，请选择上方频率后改用可视化设置。
        </p>
      ) : null}

      <p className="text-[10px] text-muted-foreground">
        时区 Asia/Shanghai，保存后立即按新周期调度。
      </p>
    </div>
  );
}
