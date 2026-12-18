import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: string;
  onClick?: () => void;
  filled?: boolean;
  indicator?: boolean;
  className?: string;
}

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  onClick,
  filled,
  indicator,
  className,
}: StatCardProps) {
  const content = (
    <>
      <span
        className={cn(
          "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105",
          filled ? "bg-primary-solid text-primary-solid-foreground" : "bg-primary/10 text-primary",
        )}
      >
        <Icon
          className="h-5 w-5 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110"
          strokeWidth={1.9}
        />
        {indicator ? (
          <span
            className="motion-urgent absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-destructive ring-2 ring-card"
            aria-hidden
          />
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
          {label}
          {indicator ? <span className="sr-only">，有未读回复</span> : null}
        </span>
        <span className="mt-0.5 block text-lg font-semibold tracking-tight tabular">{value}</span>
        {hint ? <span className="mt-0.5 block text-[11px] text-muted-foreground">{hint}</span> : null}
      </span>
      {onClick ? (
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-[opacity,transform,translate] duration-300 group-hover:translate-x-0.5 group-hover:opacity-100" />
      ) : null}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "ui-card group flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition-colors hover:border-primary/40 hover:bg-accent/30",
          className,
        )}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={cn("ui-card group flex items-center gap-3 px-4 py-3.5", className)}>
      {content}
    </div>
  );
}
