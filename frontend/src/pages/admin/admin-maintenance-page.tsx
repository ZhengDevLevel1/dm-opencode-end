import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Clock3,
  Database,
  Download,
  FolderArchive,
  Loader2,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { download, getErrorMessage } from "@/lib/api-client";
import { formatDateTime, formatNumber } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { adminService } from "@/lib/services";
import { toast } from "@/stores/toast";
import type { RetentionArchiveVO, RetentionRunVO, RetentionTableVO } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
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
  return { value: table.table, label: `${table.label}（保留 ${table.retentionDays} 天）` };
}

export function AdminMaintenancePage() {
  const queryClient = useQueryClient();
  const initialized = useRef(false);
  const [selectedTable, setSelectedTable] = useState("");
  const [before, setBefore] = useState("");
  const [previewTarget, setPreviewTarget] = useState<{ table: string; before: string } | null>(
    null,
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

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
  const currentTable = tables.find((table) => table.table === selectedTable);
  const tableOptions = useMemo(() => tables.map(tableOption), [tables]);

  useEffect(() => {
    if (initialized.current || !policy.data?.tables.length) return;
    initialized.current = true;
    const first = policy.data.tables[0];
    setSelectedTable(first.table);
    setBefore(cutoffForDays(first.retentionDays));
  }, [policy.data]);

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

  const changeTable = (value: string) => {
    setSelectedTable(value);
    setPreviewTarget(null);
    setConfirmOpen(false);
    const table = tables.find((item) => item.table === value);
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
          title="保留策略没送到"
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
            <div className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Clock3 className="h-3.5 w-3.5" />
              {policy.data?.schedule}
            </div>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "归档目录", value: policy.data?.archiveDir },
              { label: "删除批大小", value: `${formatNumber(policy.data?.batchSize)} 条/批` },
              { label: "单次上限", value: `${formatNumber(policy.data?.maxRowsPerRun)} 条` },
              { label: "策略表数量", value: `${tables.length} 张` },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-border/60 px-3 py-2">
                <p className="text-[10px] text-muted-foreground">{item.label}</p>
                <p className="mt-0.5 break-all text-xs font-medium">{item.value || "-"}</p>
              </div>
            ))}
          </div>

          <TableWrap className="mt-3">
            <Table>
              <THead>
                <TR>
                  <TH>数据表</TH>
                  <TH>时间列</TH>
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
                    <TD className="text-[11px] text-muted-foreground">{table.timeColumn}</TD>
                    <TD className="text-[11px] tabular">{table.retentionDays} 天</TD>
                    <TD className="text-[11px] tabular">{formatDateTime(table.cutoff)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        </section>
      )}

      <section className="ui-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">手动清理</h2>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              先预览条数，再确认归档并删除；截止时间不能晚于当前时间。
            </p>
          </div>
          <Badge variant="outline">
            <FolderArchive className="h-3 w-3" />
            归档后删除
          </Badge>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5 xl:col-span-2">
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
          <div className="space-y-1.5 xl:col-span-2">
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
              待清理 <span className="font-semibold text-foreground">{formatNumber(preview.count)}</span> 条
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
            待清理 {formatNumber(preview.count)} 条，超过单次上限 {formatNumber(preview.maxRowsPerRun)} 条，请缩小截止范围。
          </p>
        ) : null}
      </section>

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
            title="归档列表没送到"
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
