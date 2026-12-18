import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
  const [urgentState, setUrgentState] = useState<{
    expireAt: string;
    urgent: boolean;
  } | null>(() => {
    const initial = expireAt ? remainingTenths(expireAt) : null;
    return expireAt && initial !== null
      ? { expireAt, urgent: initial <= 600 }
      : null;
  });
  const onExpireRef = useRef(onExpire);
  const firedRef = useRef(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const lastFormattedRef = useRef<string | null>(null);

  onExpireRef.current = onExpire;

  const tenths = expireAt ? remainingTenths(expireAt) : null;
  const urgent =
    urgentState && urgentState.expireAt === expireAt
      ? urgentState.urgent
      : tenths !== null && tenths <= 600;
  const urgentRef = useRef(urgent);
  urgentRef.current = urgent;

  useLayoutEffect(() => {
    if (tenths === null) return;
    const formatted = formatTenths(tenths);
    if (textRef.current) textRef.current.textContent = formatted;
    lastFormattedRef.current = formatted;
    rootRef.current?.setAttribute("aria-label", `支付剩余时间 ${formatted}`);
  }, [tenths]);

  useEffect(() => {
    firedRef.current = false;
    lastFormattedRef.current = null;
    if (!expireAt) return;
    const initial = remainingTenths(expireAt);
    if (initial === null) return;

    const write = (value: number) => {
      const formatted = formatTenths(value);
      if (textRef.current && lastFormattedRef.current !== formatted) {
        textRef.current.textContent = formatted;
        lastFormattedRef.current = formatted;
      }
      rootRef.current?.setAttribute("aria-label", `支付剩余时间 ${formatted}`);
      const nextUrgent = value <= 600;
      if (urgentRef.current !== nextUrgent) {
        urgentRef.current = nextUrgent;
        setUrgentState({ expireAt, urgent: nextUrgent });
      }
    };

    write(initial);
    const timer = window.setInterval(() => {
      const next = remainingTenths(expireAt);
      if (next === null) return;
      write(next);
      if (next === 0 && !firedRef.current) {
        firedRef.current = true;
        window.clearInterval(timer);
        onExpireRef.current?.();
      }
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [expireAt]);

  if (tenths === null) return null;

  const formatted = formatTenths(tenths);

  return (
    <span
      ref={rootRef}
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
      <span ref={textRef} className="font-mono-ui" />
    </span>
  );
}
