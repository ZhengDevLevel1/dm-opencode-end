import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type SectionTone = "rose" | "leaf" | "primary";

const sectionToneClass: Record<SectionTone, string> = {
  rose: "bg-flower-rose/10 text-flower-rose",
  leaf: "bg-flower-leaf/10 text-flower-leaf",
  primary: "bg-primary/10 text-primary",
};

export function SectionHeader({
  icon: Icon,
  title,
  subtitle,
  tone,
  action,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: ReactNode;
  tone: SectionTone;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
            sectionToneClass[tone],
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          {subtitle ? (
            <div className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
              {subtitle}
            </div>
          ) : null}
        </div>
      </div>
      {action}
    </div>
  );
}

export function InfoCard({
  icon: Icon,
  label,
  className,
  children,
}: {
  icon: LucideIcon;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-xl border border-border/50 bg-muted/25 px-3 py-2.5",
        className,
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <div className="mt-0.5 break-words text-sm">{children}</div>
      </div>
    </div>
  );
}
