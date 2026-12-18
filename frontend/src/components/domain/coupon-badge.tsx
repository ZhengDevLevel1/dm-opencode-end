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
        "motion-pop relative inline-flex items-center gap-1 overflow-hidden rounded bg-gradient-to-r from-destructive to-[#ff5a36] px-2 py-0.5 text-[10px] font-semibold leading-none text-destructive-foreground shadow-sm",
        className,
      )}
    >
      <span
        aria-hidden
        className="coupon-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 skew-x-[-18deg] bg-white/30 blur-[2px]"
      />
      <Ticket
        className={cn("relative h-2.5 w-2.5 shrink-0", iconClassName)}
        strokeWidth={2.5}
        aria-hidden
      />
      <span className="relative">{label}</span>
    </span>
  );
}
