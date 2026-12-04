import { useState, type FormEvent } from "react";
import { LocateFixed, MapPinPlus, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface MapToolbarProps {
  onSearch: (query: string) => void | Promise<void>;
  onLocate: () => void;
  onReset: () => void;
  onToggleAnnotation: () => void;
  annotationMode: boolean;
  annotationCount?: number;
  searching?: boolean;
  locating?: boolean;
  disabled?: boolean;
  hint?: string;
}

export function MapToolbar({
  onSearch,
  onLocate,
  onReset,
  onToggleAnnotation,
  annotationMode,
  annotationCount = 0,
  searching,
  locating,
  disabled,
  hint,
}: MapToolbarProps) {
  const [query, setQuery] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const keyword = query.trim();
    if (!keyword) return;
    void onSearch(keyword);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={submit} className="flex min-w-[240px] flex-1 items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索地点、门店或收货地址"
              className="h-9 pl-8 text-xs"
              disabled={disabled}
              aria-label="搜索地图地点"
            />
          </div>
          <Button
            type="submit"
            size="sm"
            variant="outline"
            loading={searching}
            disabled={disabled || !query.trim()}
          >
            搜索
          </Button>
        </form>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onLocate}
          loading={locating}
          disabled={disabled}
        >
          {locating ? null : <LocateFixed className="h-3.5 w-3.5" />}
          当前位置
        </Button>
        <Button
          type="button"
          size="sm"
          variant={annotationMode ? "default" : "outline"}
          aria-pressed={annotationMode}
          onClick={onToggleAnnotation}
          disabled={disabled}
        >
          <MapPinPlus className="h-3.5 w-3.5" />
          {annotationMode ? "取消标注" : `标注点${annotationCount ? ` (${annotationCount})` : ""}`}
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          title="恢复初始视图"
          aria-label="恢复初始视图"
          onClick={() => {
            setQuery("");
            onReset();
          }}
          disabled={disabled}
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </Button>
      </div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
