import { Ticket } from "lucide-react";
import { cn } from "@/lib/cn";

interface CouponBadgeProps {
  label?: string;
  className?: string;
  iconClassName?: string;
}

export function CouponBadge({ label = "券后价", className, iconClassName }: CouponBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded bg-gradient-to-r from-destructive to-[#ff5a36] px-2 py-0.5 text-[10px] font-semibold leading-none text-destructive-foreground shadow-sm",
        className,
      )}
    >
      <Ticket className={cn("h-2.5 w-2.5 shrink-0", iconClassName)} strokeWidth={2.5} aria-hidden />
      {label}
    </span>
  );
}
