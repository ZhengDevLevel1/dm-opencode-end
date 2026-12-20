import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Check,
  ChevronDown,
  Clock3,
  Database,
  Download,
  FolderArchive,
  ListFilter,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { download, getErrorMessage } from "@/lib/api-client";
import { formatDateTime, formatNumber } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { adminService } from "@/lib/services";
import { toast } from "@/stores/toast";
import type {
  RetentionArchiveVO,
  RetentionOverviewVO,
  RetentionRunVO,
  RetentionTableVO,
} from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { RetentionScheduleEditor } from "@/components/domain/retention-schedule-editor";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableWrap, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { TableCard } from "@/components/ui/table-toolbar";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function toLocalInput(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function cutoffForDays(days: number) {
  return toLocalInput(new Date(Date.now() - Math.max(1, days) * 86_400_000));
}

function normalizeBefore(value: string) {
  if (!value) return "";
  return value.length === 16 ? `${value}:00` : value;
}

function minuteOf(value: string) {
  return Math.floor(new Date(value).getTime() / 60_000);
}

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function tableOption(table: RetentionTableVO) {
  return { value: table.table, label: table.label };
}

const DEFAULT_RETENTION_DAYS: Record<string, number> = {
  OPERATION_LOG: 180,
  AI_CALL_LOG: 180,
  RECOMMENDATION_LOG: 90,
  CUSTOMER_ACTIVITY_EVENT: 90,
  CUSTOMER_ONLINE_SESSION: 30,
  COUPON_DISTRIBUTION: 180,
  STAFF_MENU_OPERATION_LOG: 180,
};

export function AdminMaintenancePage() {
  const queryClient = useQueryClient();
  const initialized = useRef(false);
  const lastServerDaysKey = useRef("");
  const lastServerAutoKey = useRef("");
  const [dayDrafts, setDayDrafts] = useState<Record<string, string>>({});
  const [autoTableDraft, setAutoTableDraft] = useState<string[] | null>(null);
  const [selectedTable, setSelectedTable] = useState("");
  const [before, setBefore] = useState("");
  const [previewTarget, setPreviewTarget] = useState<{ table: string; before: string } | null>(
    null,
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [schedule, setSchedule] = useState("");

  const policy = useQuery({
    queryKey: queryKeys.adminRetention,
    queryFn: adminService.retention,
    staleTime: 30_000,
  });
  const archives = useQuery({
    queryKey: queryKeys.adminRetentionArchives,
    queryFn: adminService.retentionArchives,
    staleTime: 30_000,
  });

  const tables = useMemo(() => policy.data?.tables ?? [], [policy.data]);
  const serverAutoTables = useMemo(
    () => tables.filter((table) => table.autoSelected).map((table) => table.table),
    [tables],
  );
  const autoSelection = useMemo(
    () => autoTableDraft ?? serverAutoTables,
    [autoTableDraft, serverAutoTables],
  );
  const selectedAutoTableCount = autoSelection.length;
  const autoTablesDirty =
    [...autoSelection].sort().join("|") !== [...serverAutoTables].sort().join("|");
  const manualTables = useMemo(
    () => policy.data?.manualTables ?? policy.data?.tables ?? [],
    [policy.data],
  );
  const currentTable = manualTables.find((table) => table.table === selectedTable);
  const tableOptions = useMemo(() => manualTables.map(tableOption), [manualTables]);

  useEffect(() => {
    if (initialized.current || !manualTables.length) return;
    initialized.current = true;
    const first = manualTables[0];
    setSelectedTable(first.table);
    setBefore(cutoffForDays(first.retentionDays));
  }, [manualTables]);

  useEffect(() => {
    if (policy.data?.schedule !== undefined) {
      setSchedule(policy.data.schedule);
    }
  }, [policy.data?.schedule]);

  const serverDaysKey = useMemo(
    () => tables.map((table) => `${table.table}:${table.retentionDays}`).join("|"),
    [tables],
  );

  useEffect(() => {
    if (!tables.length || lastServerDaysKey.current === serverDaysKey) return;
    lastServerDaysKey.current = serverDaysKey;
    setDayDrafts(
      Object.fromEntries(tables.map((table) => [table.table, String(table.retentionDays)])),
    );
  }, [tables, serverDaysKey]);

  useEffect(() => {
    if (!tables.length) return;
    const key = tables
      .map((table) => `${table.table}:${table.autoSelected ? 1 : 0}`)
      .join("|");
    if (lastServerAutoKey.current === key) return;
    lastServerAutoKey.current = key;
    setAutoTableDraft(null);
  }, [tables]);

  const dayValue = (table: RetentionTableVO) =>
    dayDrafts[table.table] ?? String(table.retentionDays);
  const invalidDays = tables.some((table) => {
    const raw = dayValue(table).trim();
    return !/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 3650;
  });
  const daysDirty = tables.some(
    (table) => dayValue(table).trim() !== String(table.retentionDays),
  );
  const scheduleDirty = schedule.trim() !== (policy.data?.schedule ?? "");

  const previewQuery = useQuery({
    queryKey: queryKeys.adminRetentionPreview(
      previewTarget?.table ?? "",
      previewTarget?.before ?? "",
    ),
    queryFn: () =>
      adminService.retentionPreview(previewTarget!.table, previewTarget!.before),
    enabled: Boolean(previewTarget),
  });

  const normalizedBefore = normalizeBefore(before);
  const previewStale =
    Boolean(previewTarget) &&
    (previewTarget!.table !== selectedTable || previewTarget!.before !== normalizedBefore);
  const preview = previewTarget && !previewStale ? previewQuery.data : undefined;
  const moreAggressive =
    Boolean(currentTable && normalizedBefore) &&
    minuteOf(normalizedBefore) < minuteOf(currentTable!.cutoff);

  const run = useMutation({
    mutationFn: adminService.runRetention,
    onSuccess: (result: RetentionRunVO) => {
      toast.success(
        "清理完成",
        `已归档 ${formatNumber(result.archived)} 条，删除 ${formatNumber(result.deleted)} 条。`,
      );
      setConfirmOpen(false);
      setPreviewTarget(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminRetentionArchives });
      void queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[2] === "retention",
      });
    },
    onError: (error) => toast.error("清理失败", getErrorMessage(error)),
  });

  const saveSchedule = useMutation({
    mutationFn: () => adminService.updateRetentionSchedule(schedule.trim()),
    onSuccess: (updated: RetentionOverviewVO) => {
      queryClient.setQueryData(queryKeys.adminRetention, updated);
      setSchedule(updated.schedule);
      toast.success("自动清理周期已保存");
    },
    onError: (error) => toast.error("保存失败", getErrorMessage(error)),
  });

  const toggleEnabled = useMutation({
    mutationFn: (enabled: boolean) => adminService.updateRetentionEnabled(enabled),
    onSuccess: (updated: RetentionOverviewVO) => {
      queryClient.setQueryData(queryKeys.adminRetention, updated);
      toast.success(
        updated.enabled ? "自动清理已开启" : "自动清理已关闭",
        updated.enabled
          ? updated.nextRunAt
            ? `下次执行：${formatDateTime(updated.nextRunAt)}`
            : "已恢复定时清理。"
          : "定时任务已停止，仍可手动清理数据。",
      );
    },
    onError: (error) => toast.error("切换失败", getErrorMessage(error)),
  });

  const toggleAutoTableDraft = (table: string) => {
    setAutoTableDraft((current) => {
      const selection = current ?? serverAutoTables;
      return selection.includes(table)
        ? selection.filter((item) => item !== table)
        : [...selection, table];
    });
  };

  const saveDays = useMutation({
    mutationFn: async () => {
      if (autoTablesDirty) {
        await adminService.updateRetentionAutoTables(
          tables
            .filter((table) => autoSelection.includes(table.table))
            .map((table) => table.table),
        );
      }
      return adminService.updateRetentionDays(
        Object.fromEntries(
          tables.map((table) => [table.table, Number(dayValue(table).trim())]),
        ),
      );
    },
    onSuccess: (updated: RetentionOverviewVO) => {
      queryClient.setQueryData(queryKeys.adminRetention, updated);
      setDayDrafts(
        Object.fromEntries(
          updated.tables.map((table) => [table.table, String(table.retentionDays)]),
        ),
      );
      lastServerDaysKey.current = updated.tables
        .map((table) => `${table.table}:${table.retentionDays}`)
        .join("|");
      lastServerAutoKey.current = updated.tables
        .map((table) => `${table.table}:${table.autoSelected ? 1 : 0}`)
        .join("|");
      setAutoTableDraft(null);
      const count = updated.tables.filter((table) => table.autoSelected).length;
      toast.success(
        "保留策略已保存",
        count > 0
          ? `已选择 ${count} 张自动清理表，将按新的保留天数计算截止时间。`
          : "当前未选择自动清理表，定时任务不会执行。",
      );
    },
    onError: (error) => toast.error("保存失败", getErrorMessage(error)),
  });

  const resetDays = () => {
    setDayDrafts(
      Object.fromEntries(
        tables.map((table) => [
          table.table,
          String(DEFAULT_RETENTION_DAYS[table.table] ?? table.retentionDays),
        ]),
      ),
    );
    toast.info("已填入默认保留天数", "点击“保存保留天数”后生效。");
  };

  const resetDaysDisabled =
    !tables.length ||
    saveDays.isPending ||
    tables.every(
      (table) =>
        dayValue(table).trim() ===
        String(DEFAULT_RETENTION_DAYS[table.table] ?? table.retentionDays),
    );

  const changeTable = (value: string) => {
    setSelectedTable(value);
    setPreviewTarget(null);
    setConfirmOpen(false);
    const table = manualTables.find((item) => item.table === value);
    setBefore(table ? cutoffForDays(table.retentionDays) : "");
  };

  const handlePreview = () => {
    if (!selectedTable || !normalizedBefore) return;
    const target = { table: selectedTable, before: normalizedBefore };
    const same =
      previewTarget?.table === target.table && previewTarget?.before === target.before;
    setConfirmOpen(false);
    setPreviewTarget(target);
    if (same) void previewQuery.refetch();
  };

  const handleRun = () => {
    if (!preview?.allowed || preview.count <= 0 || !previewTarget) return;
    setConfirmOpen(true);
  };

  const handleDownload = async (archive: RetentionArchiveVO) => {
    setDownloading(archive.fileName);
    try {
      await download(
        `/admin/maintenance/archives/${archive.table}/${encodeURIComponent(archive.fileName)}`,
      );
    } catch (error) {
      toast.error("下载失败", getErrorMessage(error));
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">数据库维护</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          按保留策略归档并清理机器日志；删除前先写入本地 CSV，归档失败时不会删除任何数据。
        </p>
      </div>

      {policy.isLoading ? (
        <div className="ui-card space-y-3 p-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      ) : policy.isError ? (
        <ErrorState
          title="保留策略加载失败"
          description={getErrorMessage(policy.error)}
          onRetry={() => void policy.refetch()}
        />
      ) : (
        <section className="ui-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold tracking-tight">保留策略</h2>
              <Badge variant={policy.data?.enabled ? "success" : "outline"}>
                {policy.data?.enabled ? "自动清理已开启" : "自动清理已关闭"}
              </Badge>
            </div>
          </div>

          <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="rounded-lg border border-border/60 px-3 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold tracking-tight">自动清理周期</h3>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    选择清理频率与执行时间，保存后立即生效。
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Clock3 className="h-3.5 w-3.5" />
                    {autoTablesDirty
                      ? "自动清理表选择待保存"
                      : policy.data?.nextRunAt
                        ? `下次自动清理：${formatDateTime(policy.data.nextRunAt)}`
                        : selectedAutoTableCount === 0
                          ? "未选择自动清理数据表"
                          : "暂无执行计划"}
                  </div>
                  <div className="flex items-center gap-2">
                    <Label
                      htmlFor="retention-auto-enabled"
                      className="cursor-pointer text-[11px] font-normal text-muted-foreground"
                    >
                      自动清理
                    </Label>
                    <Switch
                      id="retention-auto-enabled"
                      checked={Boolean(policy.data?.enabled)}
                      onCheckedChange={(checked) => toggleEnabled.mutate(checked)}
                      disabled={toggleEnabled.isPending}
                      label="自动清理开关"
                    />
                  </div>
                  <Button
                    size="sm"
                    disabled={!scheduleDirty || !schedule.trim() || saveSchedule.isPending}
                    aria-busy={saveSchedule.isPending || undefined}
                    onClick={() => saveSchedule.mutate()}
                  >
                    {saveSchedule.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    保存周期
                  </Button>
                </div>
              </div>
              <div className="mt-3">
                <RetentionScheduleEditor
                  value={schedule}
                  onChange={setSchedule}
                  disabled={saveSchedule.isPending}
                />
              </div>
            </div>

            <div className="rounded-lg border border-border/60 px-3 py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold tracking-tight">手动清理</h3>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    先预览条数，再确认归档并删除；截止时间不能晚于当前时间。
                  </p>
                </div>
                <Badge variant="outline">
                  <FolderArchive className="h-3 w-3" />
                  归档后删除
                </Badge>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="retention-table">数据表</Label>
                  <CustomSelect
                    id="retention-table"
                    value={selectedTable}
                    onChange={changeTable}
                    options={tableOptions}
                    placeholder="选择要清理的数据表"
                    placeholderSelectable={false}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="retention-before">截止时间</Label>
                  <Input
                    id="retention-before"
                    type="datetime-local"
                    value={before}
                    onChange={(event) => {
                      setBefore(event.target.value);
                      setPreviewTarget(null);
                      setConfirmOpen(false);
                    }}
                  />
                </div>
              </div>

              {moreAggressive ? (
                <p className="mt-3 flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[11px] text-warning-foreground">
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  当前截止时间早于策略建议时间，将清理比自动策略更多的数据。
                </p>
              ) : null}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handlePreview}
                  disabled={!selectedTable || !normalizedBefore}
                  loading={previewQuery.isFetching}
                >
                  <Database className="h-3.5 w-3.5" />
                  预览待清理
                </Button>
                <Button
                  size="sm"
                  onClick={handleRun}
                  disabled={!preview?.allowed || preview.count <= 0}
                >
                  <Archive className="h-3.5 w-3.5" />
                  归档并清理
                </Button>
                {preview ? (
                  <p className="text-xs text-muted-foreground">
                    待清理{" "}
                    <span className="font-semibold text-foreground">
                      {formatNumber(preview.count)}
                    </span>{" "}
                    条
                  </p>
                ) : null}
              </div>

              {previewQuery.isError ? (
                <p className="mt-2 text-[11px] text-destructive">
                  {getErrorMessage(previewQuery.error)}
                </p>
              ) : null}
              {preview && !preview.allowed ? (
                <p className="mt-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] text-destructive">
                  待清理 {formatNumber(preview.count)} 条，超过单次上限{" "}
                  {formatNumber(preview.maxRowsPerRun)} 条，请缩小截止范围。
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "归档目录", value: policy.data?.archiveDir },
              { label: "删除批大小", value: `${formatNumber(policy.data?.batchSize)} 条/批` },
              { label: "单次上限", value: `${formatNumber(policy.data?.maxRowsPerRun)} 条` },
              {
                label: "自动清理表",
                value: `${selectedAutoTableCount}/${tables.length} 张`,
              },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-border/60 px-3 py-2">
                <p className="text-[10px] text-muted-foreground">{item.label}</p>
                <p className="mt-0.5 break-all text-xs font-medium">{item.value || "-"}</p>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium">自动清理保留天数</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                在左侧选择参与自动清理的数据表，并修改保留天数后一并保存。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <DropdownMenu
                align="right"
                contentClassName="w-64"
                triggerLabel="选择自动清理数据表"
                trigger={
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-xs font-medium shadow-xs transition-colors hover:bg-accent">
                    <ListFilter className="h-3.5 w-3.5" />
                    自动清理表
                    <Badge variant="outline" className="px-1.5 py-0 text-[10px] tabular">
                      {selectedAutoTableCount}/{tables.length}
                    </Badge>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  </span>
                }
              >
                <div className="px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
                  选择参与自动清理的数据表
                </div>
                {tables.map((table) => {
                  const selected = autoSelection.includes(table.table);
                  return (
                    <button
                      key={table.table}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={selected}
                      onClick={() => toggleAutoTableDraft(table.table)}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border"
                        }`}
                      >
                        {selected ? <Check className="h-3 w-3" /> : null}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{table.label}</span>
                    </button>
                  );
                })}
                <div className="my-1 h-px bg-border/60" role="separator" />
                <div className="flex items-center justify-between px-2.5 py-1">
                  <button
                    type="button"
                    onClick={() => setAutoTableDraft(tables.map((table) => table.table))}
                    className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    全选
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoTableDraft([])}
                    className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    清空
                  </button>
                </div>
              </DropdownMenu>
              {invalidDays ? (
                <span className="text-[11px] text-destructive">保留天数需为 1–3650 的整数</span>
              ) : null}
              <Button
                size="sm"
                variant="outline"
                disabled={resetDaysDisabled}
                onClick={resetDays}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置保留天数
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={(!daysDirty && !autoTablesDirty) || invalidDays || saveDays.isPending}
                aria-busy={saveDays.isPending || undefined}
                onClick={() => saveDays.mutate()}
              >
                {saveDays.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                保存保留天数
              </Button>
            </div>
          </div>

          <TableWrap className="mt-3">
            <Table>
              <THead>
                <TR>
                  <TH>数据表</TH>
                  <TH>是否自动清理</TH>
                  <TH>待清理</TH>
                  <TH>保留天数</TH>
                  <TH>策略截止时间</TH>
                </TR>
              </THead>
              <TBody>
                {tables.map((table) => (
                  <TR key={table.table}>
                    <TD>
                      <div className="flex items-center gap-2">
                        <Database className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-xs font-medium">{table.label}</span>
                        <span className="text-[10px] text-muted-foreground">{table.tableName}</span>
                      </div>
                    </TD>
                    <TD>
                      <Badge
                        variant={autoSelection.includes(table.table) ? "success" : "outline"}
                      >
                        {autoSelection.includes(table.table) ? "是" : "否"}
                      </Badge>
                    </TD>
                    <TD>
                      <span
                        className={
                          table.pendingCount > 0
                            ? "text-xs font-semibold tabular text-foreground"
                            : "text-[11px] tabular text-muted-foreground"
                        }
                      >
                        待清理 {formatNumber(table.pendingCount)} 条
                      </span>
                    </TD>
                    <TD>
                      <div className="flex items-center gap-1.5">
                        <Input
                          id={`retention-days-${table.table}`}
                          type="number"
                          min={1}
                          max={3650}
                          step={1}
                          value={dayValue(table)}
                          onChange={(event) =>
                            setDayDrafts((current) => ({
                              ...current,
                              [table.table]: event.target.value,
                            }))
                          }
                          disabled={saveDays.isPending}
                          aria-label={`${table.label}保留天数`}
                          className="h-8 w-20 px-2 text-xs tabular md:text-xs"
                        />
                        <span className="text-[11px] text-muted-foreground">天</span>
                      </div>
                    </TD>
                    <TD className="text-[11px] tabular">{formatDateTime(table.cutoff)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        </section>
      )}

      <TableCard
        storageKey="admin-retention-archives"
        leading={
          <>
            <Archive className="h-3.5 w-3.5" />
            共 {formatNumber(archives.data?.length)} 个归档文件
          </>
        }
        description="归档文件保存在本地磁盘，可下载核对后再清理"
        onRefresh={() => archives.refetch()}
        refreshing={archives.isFetching}
      >
        {archives.isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-11 w-full rounded-lg" />
            ))}
          </div>
        ) : archives.isError ? (
          <ErrorState
            title="归档列表加载失败"
            description={getErrorMessage(archives.error)}
            onRetry={() => void archives.refetch()}
          />
        ) : !archives.data?.length ? (
          <EmptyState
            icon={Archive}
            title="还没有归档文件"
            description="手动清理或自动清理完成后，CSV 文件会出现在这里。"
            bare
          />
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <TR>
                  <TH>数据表</TH>
                  <TH>文件名</TH>
                  <TH>大小</TH>
                  <TH>生成时间</TH>
                  <TH className="text-right">操作</TH>
                </TR>
              </THead>
              <TBody>
                {archives.data.map((archive) => (
                  <TR key={`${archive.table}/${archive.fileName}`}>
                    <TD className="text-xs font-medium">{archive.tableLabel}</TD>
                    <TD className="break-all text-[11px] text-muted-foreground">
                      {archive.fileName}
                    </TD>
                    <TD className="text-[11px] tabular">{formatBytes(archive.sizeBytes)}</TD>
                    <TD className="text-[11px] tabular">{formatDateTime(archive.modifiedAt)}</TD>
                    <TD className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={downloading === archive.fileName}
                        onClick={() => void handleDownload(archive)}
                      >
                        {downloading === archive.fileName ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        下载
                      </Button>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        )}
      </TableCard>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(next) => !next && setConfirmOpen(false)}
        title="确认归档并清理？"
        description={
          preview
            ? `将从「${preview.label}」归档并删除截止 ${formatDateTime(preview.before)} 前的 ${formatNumber(preview.count)} 条数据，删除后无法从系统恢复。`
            : ""
        }
        confirmText="归档并清理"
        destructive
        loading={run.isPending}
        onConfirm={() => {
          if (previewTarget) run.mutate(previewTarget);
        }}
      />
    </div>
  );
}
