import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button, type ButtonProps } from "./button";

interface RefreshButtonProps
  extends Omit<ButtonProps, "onClick" | "loading" | "children"> {
  onRefresh: () => void | Promise<unknown>;
  refreshing?: boolean;
  minDuration?: number;
  children?: ReactNode;
}

export function RefreshButton({
  onRefresh,
  refreshing = false,
  minDuration = 600,
  disabled,
  children = "刷新",
  ...props
}: RefreshButtonProps) {
  const [spinning, setSpinning] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const active = spinning || refreshing;

  const handleClick = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setSpinning(true);
    timerRef.current = window.setTimeout(() => setSpinning(false), minDuration);
    void onRefresh();
  };

  return (
    <Button
      {...props}
      disabled={disabled}
      aria-busy={active || undefined}
      onClick={handleClick}
    >
      <RefreshCw
        className={cn("h-3.5 w-3.5", active && "animate-spin")}
        aria-hidden
      />
      {children}
    </Button>
  );
}
