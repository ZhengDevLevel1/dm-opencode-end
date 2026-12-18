import { X } from "lucide-react";
import { cn } from "@/lib/cn";

interface SearchClearButtonProps {
  onClick: () => void;
  className?: string;
  ariaLabel?: string;
}

export function SearchClearButton({
  onClick,
  className,
  ariaLabel = "清空搜索",
}: SearchClearButtonProps) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      onMouseDown={(event) => event.preventDefault()}
      className={cn(
        "motion-pop absolute top-1/2 right-2 z-10 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-[color,background-color,transform,scale] hover:scale-110 hover:bg-accent hover:text-foreground active:scale-95",
        className,
      )}
    >
      <X className="h-3.5 w-3.5" />
    </button>
  );
}
