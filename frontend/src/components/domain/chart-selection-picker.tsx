import { useMemo, useState } from "react";
import { Check, ChevronDown, ListFilter, Search } from "lucide-react";
import { SearchClearButton } from "@/components/ui/search-clear-button";
import { DropdownMenu } from "@/components/ui/dropdown-menu";

export const CHART_SELECTION_LIMIT = 6;

export interface ChartSelectionOption {
  id: number;
  label: string;
  description: string;
}

export function ChartSelectionPicker({
  options,
  selectedIds,
  onToggle,
  onReset,
  title,
  triggerLabel,
  searchPlaceholder,
  searchAriaLabel,
  emptyLabel,
  footerText = "图表按所选记录统计",
}: {
  options: ChartSelectionOption[];
  selectedIds: number[];
  onToggle: (id: number) => void;
  onReset: () => void;
  title: string;
  triggerLabel: string;
  searchPlaceholder: string;
  searchAriaLabel: string;
  emptyLabel: string;
  footerText?: string;
}) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const filteredOptions = useMemo(() => {
    if (!normalizedQuery) return options;
    return options.filter((option) =>
      `${option.label} ${option.description}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [normalizedQuery, options]);

  return (
    <DropdownMenu
      align="right"
      triggerLabel={triggerLabel}
      contentClassName="w-72 p-2"
      trigger={
        <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/60 bg-card px-3 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-accent">
          <ListFilter className="h-3.5 w-3.5 text-muted-foreground" />
          选择数据
          <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary tabular">
            {selectedIds.length}/{CHART_SELECTION_LIMIT}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </span>
      }
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold">{title}</span>
          <button
            type="button"
            onClick={onReset}
            className="cursor-pointer rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            恢复默认
          </button>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchAriaLabel}
            className="h-8 w-full rounded-md border border-border bg-background/70 pr-8 pl-8 text-xs outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
          />
          {query ? <SearchClearButton onClick={() => setQuery("")} /> : null}
        </div>
        <div className="max-h-64 overflow-y-auto overscroll-contain">
          {filteredOptions.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
              {emptyLabel}
            </p>
          ) : (
            filteredOptions.map((option) => {
              const checked = selectedIds.includes(option.id);
              const disabled =
                !checked && selectedIds.length >= CHART_SELECTION_LIMIT;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={checked}
                  disabled={disabled}
                  onClick={() => onToggle(option.id)}
                  className={`flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent ${
                    disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                      checked
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background"
                    }`}
                  >
                    {checked ? <Check className="h-2.5 w-2.5" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">
                      {option.label}
                    </span>
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {option.description}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
        <p className="px-1 text-[10px] text-muted-foreground">
          已选 {selectedIds.length} / {CHART_SELECTION_LIMIT}，{footerText}
        </p>
      </div>
    </DropdownMenu>
  );
}
