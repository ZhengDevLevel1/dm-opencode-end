import { CalendarRange, RotateCcw } from "lucide-react";
import { cn } from "@/lib/cn";
import { DatePicker } from "@/components/ui/date-picker";

interface DateRangeFilterProps {
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
  className?: string;
}

const PRESETS = [
  { key: "today", label: "今天", days: 0 },
  { key: "7d", label: "近 7 天", days: 6 },
  { key: "30d", label: "近 30 天", days: 29 },
  { key: "90d", label: "近 90 天", days: 89 },
] as const;

function formatDateValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function shiftDays(days: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return formatDateValue(date);
}

export function DateRangeFilter({
  start,
  end,
  onChange,
  className,
}: DateRangeFilterProps) {
  const today = shiftDays(0);
  const activePreset = PRESETS.find(
    (preset) => start === shiftDays(preset.days) && end === today,
  )?.key;

  const handleStart = (value: string) => {
    if (!value) {
      if (end) onChange(end, end);
      else onChange("", "");
      return;
    }
    onChange(value, end && end >= value ? end : value);
  };

  const handleEnd = (value: string) => {
    if (!value) {
      if (start) onChange(start, start);
      else onChange("", "");
      return;
    }
    onChange(start && start <= value ? start : value, value);
  };

  return (
    <div className={cn("motion-reveal flex flex-wrap items-center gap-2", className)}>
      <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
        <button
          type="button"
          aria-pressed={!start && !end}
          onClick={() => onChange("", "")}
          className={cn(
            "rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-[color,background-color,transform,scale,box-shadow] duration-300 active:scale-95",
            !start && !end
              ? "bg-primary-solid text-primary-solid-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          全部时间
        </button>
        {PRESETS.map((preset) => (
          <button
            key={preset.key}
            type="button"
            aria-pressed={activePreset === preset.key}
            onClick={() => onChange(shiftDays(preset.days), today)}
            className={cn(
              "rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-[color,background-color,transform,scale,box-shadow] duration-300 active:scale-95",
              activePreset === preset.key
                ? "bg-primary-solid text-primary-solid-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-card p-1">
        <CalendarRange aria-hidden className="ml-1 h-3.5 w-3.5 text-muted-foreground" />
        <DatePicker
          value={start}
          onChange={handleStart}
          placeholder="开始日期"
          aria-label="统计开始日期"
          className="h-8 w-32 border-0 bg-transparent px-2 text-xs shadow-none focus-visible:ring-2 md:text-xs"
        />
        <span className="text-[11px] text-muted-foreground">至</span>
        <DatePicker
          value={end}
          onChange={handleEnd}
          placeholder="结束日期（可选）"
          aria-label="统计结束日期"
          className="h-8 w-36 border-0 bg-transparent px-2 text-xs shadow-none focus-visible:ring-2 md:text-xs"
        />
        {start || end ? (
          <button
            type="button"
            aria-label="清除日期筛选"
            title="清除日期筛选"
            onClick={() => onChange("", "")}
            className="motion-pop flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-[color,background-color,transform,scale] hover:scale-105 hover:bg-muted hover:text-foreground active:scale-95"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
