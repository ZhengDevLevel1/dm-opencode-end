import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, GripVertical, Minimize, Scan } from "lucide-react";
import { cn } from "@/lib/cn";
import { Checkbox } from "./checkbox";
import { DropdownItem, DropdownMenu } from "./dropdown-menu";

type TableDensity = "comfortable" | "default" | "compact";

interface TableColumn {
  index: number;
  label: string;
}

interface TablePreferences {
  density: TableDensity;
  hiddenColumns: number[];
  columnOrder: number[];
}

interface TableCardProps {
  storageKey: string;
  leading: ReactNode;
  description?: ReactNode;
  onRefresh?: () => void | Promise<unknown>;
  refreshing?: boolean;
  className?: string;
  children: ReactNode;
}

interface DragState {
  from: number;
  over: number;
}

const DENSITY_HEIGHT: Record<TableDensity, string> = {
  comfortable: "64px",
  default: "54px",
  compact: "44px",
};

const DENSITY_LABELS: Array<{ value: TableDensity; label: string }> = [
  { value: "comfortable", label: "宽松" },
  { value: "default", label: "默认" },
  { value: "compact", label: "紧凑" },
];

const STORAGE_PREFIX = "flower.table-panel.";

function toIndexList(value: unknown) {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(value.filter((item): item is number => Number.isInteger(item) && item >= 0)),
  );
}

function readPreferences(storageKey: string): TablePreferences {
  if (typeof window === "undefined") {
    return { density: "default", hiddenColumns: [], columnOrder: [] };
  }
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(`${STORAGE_PREFIX}${storageKey}`) ?? "null",
    ) as Partial<TablePreferences> | null;
    const density =
      parsed?.density === "comfortable" ||
      parsed?.density === "default" ||
      parsed?.density === "compact"
        ? parsed.density
        : "default";
    return {
      density,
      hiddenColumns: toIndexList(parsed?.hiddenColumns),
      columnOrder: toIndexList(parsed?.columnOrder),
    };
  } catch {
    return { density: "default", hiddenColumns: [], columnOrder: [] };
  }
}

function scanColumns(table: HTMLTableElement): TableColumn[] {
  const headerCells = Array.from(
    table.querySelectorAll<HTMLTableCellElement>("thead tr:first-child > th"),
  );
  return headerCells.map((cell, index) => ({
    index,
    label: cell.textContent?.replace(/\s+/g, " ").trim() || `第 ${index + 1} 列`,
  }));
}

function sameColumns(left: TableColumn[], right: TableColumn[]) {
  return (
    left.length === right.length &&
    left.every(
      (column, index) =>
        column.index === right[index]?.index && column.label === right[index]?.label,
    )
  );
}

function normalizeColumnOrder(columns: TableColumn[], order: number[]) {
  const available = new Set(columns.map((column) => column.index));
  const seen = new Set<number>();
  const normalized: number[] = [];
  for (const index of order) {
    if (!available.has(index) || seen.has(index)) continue;
    seen.add(index);
    normalized.push(index);
  }
  for (const column of columns) {
    if (seen.has(column.index)) continue;
    seen.add(column.index);
    normalized.push(column.index);
  }
  return normalized;
}

function normalizeRow(row: HTMLTableRowElement) {
  const cells = Array.from(row.children) as HTMLTableCellElement[];
  if (cells.length === 0) return;
  if (cells.every((cell) => cell.dataset.tableColumnIndex !== undefined)) {
    cells
      .sort(
        (left, right) =>
          Number(left.dataset.tableColumnIndex) - Number(right.dataset.tableColumnIndex),
      )
      .forEach((cell) => row.appendChild(cell));
    return;
  }
  cells.forEach((cell, index) => {
    cell.dataset.tableColumnIndex = String(index);
  });
}

export function TableCard({
  storageKey,
  leading,
  description,
  onRefresh,
  refreshing,
  className,
  children,
}: TableCardProps) {
  const [preferences, setPreferences] = useState<TablePreferences>(() =>
    readPreferences(storageKey),
  );
  const [columns, setColumns] = useState<TableColumn[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const [refreshSpinning, setRefreshSpinning] = useState(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const refreshTimer = useRef<number | null>(null);

  const { density } = preferences;

  const columnOrder = useMemo(
    () => normalizeColumnOrder(columns, preferences.columnOrder),
    [columns, preferences.columnOrder],
  );

  const orderedColumns = useMemo(
    () =>
      columnOrder
        .map((index) => columns.find((column) => column.index === index))
        .filter((column): column is TableColumn => Boolean(column)),
    [columnOrder, columns],
  );

  const visibleHiddenColumns = useMemo(
    () =>
      preferences.hiddenColumns.filter((index) =>
        columns.some((column) => column.index === index),
      ),
    [columns, preferences.hiddenColumns],
  );

  const hasCustomOrder = useMemo(
    () =>
      columnOrder.some(
        (index, position) => index !== columns[position]?.index,
      ),
    [columnOrder, columns],
  );

  const visibleCount = Math.max(columns.length - visibleHiddenColumns.length, 0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${storageKey}`,
      JSON.stringify(preferences),
    );
  }, [preferences, storageKey]);

  useLayoutEffect(() => {
    const table = contentRef.current?.querySelector("table");
    if (!table) {
      setColumns((current) => (current.length === 0 ? current : []));
      return;
    }
    table
      .querySelectorAll<HTMLTableRowElement>("thead tr, tbody tr")
      .forEach(normalizeRow);
    const next = scanColumns(table);
    setColumns((current) => (sameColumns(current, next) ? current : next));
  }, [children]);

  useLayoutEffect(() => {
    const table = contentRef.current?.querySelector("table");
    if (!table || columns.length === 0) return;
    table
      .querySelectorAll<HTMLTableRowElement>("thead tr, tbody tr")
      .forEach((row) => {
        const cells = Array.from(row.children) as HTMLTableCellElement[];
        if (cells.length === 0) return;
        const cellsByIndex = new Map(
          cells.map((cell) => [Number(cell.dataset.tableColumnIndex), cell]),
        );
        columnOrder.forEach((index) => {
          const cell = cellsByIndex.get(index);
          if (cell) row.appendChild(cell);
        });
        cells.forEach((cell) => {
          const index = Number(cell.dataset.tableColumnIndex);
          cell.style.display = visibleHiddenColumns.includes(index) ? "none" : "";
        });
      });
  }, [children, columns.length, columnOrder, visibleHiddenColumns]);

  useEffect(() => {
    if (!fullscreen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [fullscreen]);

  useEffect(
    () => () => {
      if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    },
    [],
  );

  const toggleColumn = (index: number, checked: boolean) => {
    setPreferences((current) => {
      const hidden = current.hiddenColumns.filter((item) =>
        columns.some((column) => column.index === item),
      );
      if (!checked && hidden.includes(index)) return current;
      if (!checked && columns.length - hidden.length <= 1) return current;
      const nextHidden = checked
        ? hidden.filter((value) => value !== index)
        : [...hidden, index];
      return { ...current, hiddenColumns: nextHidden };
    });
  };

  const moveColumn = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0) return;
    setPreferences((current) => {
      const currentOrder = normalizeColumnOrder(columns, current.columnOrder);
      if (from >= currentOrder.length || to >= currentOrder.length) return current;
      const nextOrder = [...currentOrder];
      const [moved] = nextOrder.splice(from, 1);
      nextOrder.splice(to, 0, moved);
      return { ...current, columnOrder: nextOrder };
    });
  };

  const resetColumns = () => {
    setPreferences((current) => ({
      ...current,
      hiddenColumns: [],
      columnOrder: [],
    }));
  };

  const handleRefresh = () => {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    setRefreshSpinning(true);
    refreshTimer.current = window.setTimeout(() => setRefreshSpinning(false), 600);
    void onRefresh?.();
  };

  const updateDragOver = (position: number) => {
    setDragState((current) =>
      current && current.over !== position ? { ...current, over: position } : current,
    );
  };

  const clearDragState = () => setDragState(null);

  const panel = (
    <div
      className={cn(
        "ui-card flex flex-col overflow-hidden",
        fullscreen && "fixed inset-0 z-[120] rounded-none border-0 bg-card",
        className,
      )}
      style={{ "--table-row-height": DENSITY_HEIGHT[density] } as CSSProperties}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {leading}
        </div>
        <div className="flex items-center gap-1">
          {description ? (
            <p className="mr-1 hidden max-w-72 truncate text-[11px] text-muted-foreground xl:block">
              {description}
            </p>
          ) : null}
          <TableIconButton
            label="刷新"
            onClick={handleRefresh}
            disabled={!onRefresh}
          >
            <RefreshBarIcon
              className={cn(
                "h-4 w-4",
                (refreshSpinning || refreshing) && "animate-spin",
              )}
            />
          </TableIconButton>

          <TableDivider />

          <DropdownMenu
            align="right"
            triggerLabel="表格密度"
            contentClassName="w-36"
            trigger={
              <TableIcon label="表格密度">
                <DensityBarIcon className="h-4 w-4" />
              </TableIcon>
            }
          >
            {DENSITY_LABELS.map((option) => (
              <DropdownItem
                key={option.value}
                onClick={() =>
                  setPreferences((current) => ({ ...current, density: option.value }))
                }
                className={cn(density === option.value && "bg-accent/70")}
              >
                <Check
                  className={cn(
                    "h-3.5 w-3.5",
                    density === option.value ? "opacity-100" : "opacity-0",
                  )}
                />
                {option.label}
              </DropdownItem>
            ))}
          </DropdownMenu>

          <TableDivider />

          <DropdownMenu
            align="right"
            triggerLabel="列设置"
            contentClassName="w-60 p-0"
            trigger={
              <TableIcon label="列设置">
                <SettingsBarIcon className="h-4 w-4" />
              </TableIcon>
            }
          >
            <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
              <span className="text-xs font-medium">
                列展示
                <span className="ml-1.5 text-[10px] font-normal text-muted-foreground tabular">
                  {visibleCount}/{columns.length}
                </span>
              </span>
              <button
                type="button"
                className="text-[11px] text-primary hover:underline disabled:opacity-50"
                disabled={visibleHiddenColumns.length === 0 && !hasCustomOrder}
                onClick={resetColumns}
              >
                重置
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-1">
              {orderedColumns.length === 0 ? (
                <p className="px-2.5 py-3 text-[11px] text-muted-foreground">
                  表格加载后可配置列
                </p>
              ) : (
                orderedColumns.map((column, position) => {
                  const checked = !visibleHiddenColumns.includes(column.index);
                  const disabled = checked && visibleCount === 1;
                  const isDragging = dragState?.from === position;
                  const isDragOver =
                    dragState !== null &&
                    dragState.over === position &&
                    dragState.from !== position;
                  return (
                    <div
                      key={column.index}
                      onDragOver={(event) => {
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "move";
                        updateDragOver(position);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        if (dragState) moveColumn(dragState.from, position);
                        clearDragState();
                      }}
                      className={cn(
                        "flex items-center gap-0.5 rounded-md py-0.5 pl-0.5 pr-1 transition-colors",
                        isDragOver && "bg-primary/10 ring-1 ring-inset ring-primary/30",
                        isDragging && "opacity-60",
                      )}
                    >
                      <button
                        type="button"
                        draggable
                        aria-label={`拖动 ${column.label} 排序`}
                        title="拖动排序"
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/plain", String(column.index));
                          setDragState({ from: position, over: position });
                        }}
                        onDragEnd={clearDragState}
                        className="inline-flex h-7 w-6 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground/70 transition-colors hover:bg-accent hover:text-accent-foreground active:cursor-grabbing"
                      >
                        <GripVertical className="h-3.5 w-3.5" />
                      </button>
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-xs transition-colors hover:bg-accent/60">
                        <Checkbox
                          checked={checked}
                          disabled={disabled}
                          onChange={(event) =>
                            toggleColumn(column.index, event.target.checked)
                          }
                        />
                        <span className="min-w-0 flex-1 truncate" title={column.label}>
                          {column.label}
                        </span>
                      </label>
                    </div>
                  );
                })
              )}
            </div>
          </DropdownMenu>

          <TableDivider />

          <TableIconButton
            label={fullscreen ? "退出全屏" : "全屏"}
            onClick={() => setFullscreen((current) => !current)}
          >
            {fullscreen ? (
              <Minimize className="h-4 w-4" />
            ) : (
              <Scan className="h-4 w-4" />
            )}
          </TableIconButton>
        </div>
      </div>

      <div
        ref={contentRef}
        className={cn(fullscreen && "min-h-0 flex-1 overflow-auto")}
      >
        {children}
      </div>
    </div>
  );

  if (fullscreen) {
    return createPortal(panel, document.body);
  }
  return panel;
}

function TableDivider() {
  return <span className="mx-0.5 h-4 w-px bg-border/70" aria-hidden />;
}

function RefreshBarIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M20 11A8.1 8.1 0 0 0 4.5 9M4 5v4h4m-4 4a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" />
    </svg>
  );
}

function DensityBarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M13.79 10.21a1 1 0 0 0 1.42 0 1 1 0 0 0 0-1.42l-2.5-2.5a1 1 0 0 0-.33-.21 1 1 0 0 0-.76 0 1 1 0 0 0-.33.21l-2.5 2.5a1 1 0 0 0 1.42 1.42l.79-.8v5.18l-.79-.8a1 1 0 0 0-1.42 1.42l2.5 2.5a1 1 0 0 0 .33.21.94.94 0 0 0 .76 0 1 1 0 0 0 .33-.21l2.5-2.5a1 1 0 0 0-1.42-1.42l-.79.8V9.41ZM7 4h10a1 1 0 0 0 0-2H7a1 1 0 0 0 0 2m10 16H7a1 1 0 0 0 0 2h10a1 1 0 0 0 0-2" />
    </svg>
  );
}

function SettingsBarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M3.34 17a10 10 0 0 1-.978-2.326 3 3 0 0 0 .002-5.347A10 10 0 0 1 4.865 4.99a3 3 0 0 0 4.631-2.674 10 10 0 0 1 5.007.002 3 3 0 0 0 4.632 2.672A10 10 0 0 1 20.66 7c.433.749.757 1.53.978 2.326a3 3 0 0 0-.002 5.347 10 10 0 0 1-2.501 4.337 3 3 0 0 0-4.631 2.674 10 10 0 0 1-5.007-.002 3 3 0 0 0-4.632-2.672A10 10 0 0 1 3.34 17m5.66.196a5 5 0 0 1 2.25 2.77q.75.071 1.499.001A5 5 0 0 1 15 17.197a5 5 0 0 1 3.525-.565q.435-.614.748-1.298A5 5 0 0 1 18 12c0-1.26.47-2.437 1.273-3.334a8 8 0 0 0-.75-1.298A5 5 0 0 1 15 6.804a5 5 0 0 1-2.25-2.77q-.75-.071-1.499-.001A5 5 0 0 1 9 6.803a5 5 0 0 1-3.525.565 8 8 0 0 0-.748 1.298A5 5 0 0 1 6 12a5 5 0 0 1-1.273 3.334 8 8 0 0 0 .75 1.298A5 5 0 0 1 9 17.196M12 15a3 3 0 1 1 0-6 3 3 0 0 1 0 6m0-2a1 1 0 1 0 0-2 1 1 0 0 0 0 2" />
    </svg>
  );
}

function TableIcon({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
      title={label}
    >
      {children}
    </span>
  );
}

function TableIconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}
