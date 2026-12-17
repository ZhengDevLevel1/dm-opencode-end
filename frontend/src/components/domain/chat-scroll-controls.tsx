import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { ChatScrollState } from "@/hooks/use-chat-scroll";

interface ChatScrollControlsProps {
  state: ChatScrollState;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  onScrollTo: (position: "top" | "bottom") => void;
  className?: string;
}

export function ChatScrollControls({
  state,
  collapsed,
  onCollapsedChange,
  onScrollTo,
  className,
}: ChatScrollControlsProps) {
  if (!state.canScroll) return null;

  return (
    <div
      className={cn(
        "pointer-events-auto absolute bottom-3 right-0 z-20 flex flex-col items-center rounded-full border border-border/70 bg-card/90 p-1 shadow-lg shadow-black/5 backdrop-blur-md",
        className,
      )}
    >
      <div
        aria-hidden={collapsed}
        className={cn(
          "flex flex-col items-center gap-1 overflow-hidden transition-all duration-300 ease-[var(--ease-out-soft)]",
          collapsed
            ? "pointer-events-none max-h-0 -translate-x-2 opacity-0"
            : "max-h-32 translate-x-0 opacity-100",
        )}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          className="h-8 w-8 rounded-full text-muted-foreground hover:bg-primary/10 hover:text-primary disabled:opacity-35"
          aria-label="回到顶部"
          title="回到顶部"
          tabIndex={collapsed ? -1 : undefined}
          disabled={state.atTop}
          onClick={() => onScrollTo("top")}
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </Button>
        <span className="h-px w-4 bg-border/70" />
        <Button
          variant="ghost"
          size="icon-sm"
          className="h-8 w-8 rounded-full text-muted-foreground hover:bg-primary/10 hover:text-primary disabled:opacity-35"
          aria-label="回到底部"
          title="回到底部"
          tabIndex={collapsed ? -1 : undefined}
          disabled={state.atBottom}
          onClick={() => onScrollTo("bottom")}
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </Button>
        <span className="h-px w-4 bg-border/70" />
      </div>
      <button
        type="button"
        aria-expanded={!collapsed}
        aria-label={collapsed ? "展开置顶与置底按钮" : "收起置顶与置底按钮"}
        title={collapsed ? "展开" : "收起"}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => onCollapsedChange(!collapsed)}
      >
        {collapsed ? (
          <ChevronLeft className="h-3.5 w-3.5" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}
