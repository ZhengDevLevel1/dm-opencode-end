import { forwardRef, type InputHTMLAttributes } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SearchClearButton } from "@/components/ui/search-clear-button";
import { cn } from "@/lib/cn";

interface ListSearchProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  onClear?: () => void;
  containerClassName?: string;
}

export const ListSearch = forwardRef<HTMLInputElement, ListSearchProps>(
  ({ value, onChange, onSubmit, onClear, className, containerClassName, ...props }, ref) => {
    const clear = () => {
      onChange("");
      onClear?.();
    };

    return (
      <div className={cn("group relative w-full", containerClassName)}>
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-[color,transform,scale] duration-300 group-focus-within:scale-110 group-focus-within:text-primary"
          aria-hidden
        />
        <Input
          ref={ref}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && onSubmit && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onSubmit();
            }
            if (event.key === "Escape" && value) {
              event.preventDefault();
              clear();
            }
          }}
          className={cn("pl-10", value && "pr-10", className)}
          {...props}
        />
        {value ? <SearchClearButton onClick={clear} /> : null}
      </div>
    );
  },
);
ListSearch.displayName = "ListSearch";
