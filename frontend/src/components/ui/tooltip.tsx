import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface TooltipProps {
  content: string;
  children: ReactNode;
  side?: "top" | "bottom";
  className?: string;
}

export function Tooltip({ content, children, side = "top", className }: TooltipProps) {
  return (
    <span className={cn("group relative inline-flex", className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute left-1/2 z-50 w-max max-w-56 -translate-x-1/2 scale-95 rounded-md border border-border/60 bg-popover px-2 py-1 text-[11px] whitespace-normal text-popover-foreground opacity-0 shadow-lg transition-[opacity,translate,scale] duration-200 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:scale-100 group-focus-within:opacity-100",
          side === "top"
            ? "bottom-full mb-1.5 origin-bottom translate-y-1"
            : "top-full mt-1.5 origin-top -translate-y-1",
        )}
      >
        {content}
      </span>
    </span>
  );
}
