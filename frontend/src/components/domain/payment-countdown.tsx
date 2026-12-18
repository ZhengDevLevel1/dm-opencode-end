import { useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { cn } from "@/lib/cn";

type PaymentCountdownProps = {
  expireAt?: string | null;
  onExpire?: () => void;
  className?: string;
  compact?: boolean;
};

const TICK_MS = 100;

function remainingTenths(expireAt: string): number | null {
  const deadline = Date.parse(expireAt);
  if (!Number.isFinite(deadline)) return null;
  return Math.max(0, Math.ceil((deadline - Date.now()) / TICK_MS));
}

function formatTenths(tenths: number) {
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  const decimal = tenths % 10;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${decimal}`;
}

export function PaymentCountdown({
  expireAt,
  onExpire,
  className,
  compact = false,
}: PaymentCountdownProps) {
  const [tenths, setTenths] = useState<number | null>(() =>
    expireAt ? remainingTenths(expireAt) : null,
  );
  const onExpireRef = useRef(onExpire);
  const firedRef = useRef(false);

  onExpireRef.current = onExpire;

  useEffect(() => {
    firedRef.current = false;
    if (!expireAt) {
      setTenths(null);
      return;
    }
    setTenths(remainingTenths(expireAt));
    const timer = window.setInterval(() => {
      const next = remainingTenths(expireAt);
      setTenths(next);
      if (next === 0 && !firedRef.current) {
        firedRef.current = true;
        window.clearInterval(timer);
        onExpireRef.current?.();
      }
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [expireAt]);

  if (tenths === null) return null;

  const urgent = tenths <= 600;
  const formatted = formatTenths(tenths);

  return (
    <span
      role="timer"
      aria-label={`支付剩余时间 ${formatted}`}
      className={cn(
        "motion-reveal inline-flex items-center gap-1.5 text-xs font-medium tabular-nums",
        urgent ? "text-destructive" : "text-amber-600 dark:text-amber-400",
        className,
      )}
    >
      <Timer
        className={cn(
          "shrink-0 transition-colors duration-300",
          urgent && "motion-urgent",
          compact ? "h-3 w-3" : "h-3.5 w-3.5",
        )}
      />
      {compact ? null : <span className="font-normal">支付剩余</span>}
      <span className="font-mono-ui">{formatted}</span>
    </span>
  );
}
