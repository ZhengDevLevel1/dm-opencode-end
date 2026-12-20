import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Inbox,
  MessageSquareText,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { ListSearch } from "@/components/ui/list-search";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableWrap, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { TableCard } from "@/components/ui/table-toolbar";
import { useAdminFeedbackQuery } from "@/hooks/queries";
import { getErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatDateTime, formatNumber } from "@/lib/format";
import { PAGE_SIZE_OPTIONS } from "@/lib/page-size-options";
import { queryKeys } from "@/lib/query-keys";
import { roleLabelOf } from "@/lib/permissions";
import { adminService } from "@/lib/services";
import { toast } from "@/stores/toast";
import type {
  AdminFeedbackQuery,
  FeedbackStatus,
  FeedbackVO,
  UserRole,
} from "@/types/api";

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: "PENDING", label: "待处理" },
  { value: "HANDLED", label: "已处理" },
];

function FeedbackContent({ content }: { content: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const contentRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const node = contentRef.current;
    if (!node || expanded) return;
    const measure = () => {
      setOverflowing(node.scrollHeight - node.clientHeight > 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [content, expanded]);

  return (
    <div className="min-w-0">
      <p
        ref={contentRef}
        className={cn(
          "whitespace-pre-wrap break-words text-foreground/85 leading-relaxed",
          expanded
            ? "max-h-72 overflow-y-auto overscroll-contain pr-2"
            : "line-clamp-3",
        )}
      >
        {content}
      </p>
      {overflowing || expanded ? (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          {expanded ? "收起" : "展开全文"}
          {expanded ? (
            <ChevronUp className="h-3 w-3" />
          ) : (
            <ChevronDown className="h-3 w-3" />
          )}
        </button>
      ) : null}
    </div>
  );
}

export function AdminFeedbackPage() {
  const queryClient = useQueryClient();
  const [draftKeyword, setDraftKeyword] = useState("");
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [deleteTarget, setDeleteTarget] = useState<FeedbackVO | null>(null);

  const params = useMemo<AdminFeedbackQuery>(
    () => ({
      page,
      size: pageSize,
      keyword: keyword.trim() || undefined,
      status: status ? (status as FeedbackStatus) : undefined,
    }),
    [page, pageSize, keyword, status],
  );

  const query = useAdminFeedbackQuery(params);

  const statusMutation = useMutation({
    mutationFn: ({ id, next }: { id: number; next: FeedbackStatus }) =>
      adminService.updateFeedbackStatus(id, next),
    onSuccess: (feedback) => {
      toast.success(
        feedback.status === "HANDLED" ? "已标记为已处理" : "已恢复为待处理",
        "反馈状态已同步更新。",
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminFeedbackRoot });
    },
    onError: (error) => toast.error("状态更新失败", getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: adminService.deleteFeedback,
    onSuccess: () => {
      toast.success("反馈已删除");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminFeedbackRoot });
    },
    onError: (error) => toast.error("删除失败", getErrorMessage(error)),
  });

  const activeFilters = [keyword, status].filter(Boolean).length;
  const records = query.data?.records ?? [];

  const clearFilters = () => {
    setDraftKeyword("");
    setKeyword("");
    setStatus("");
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">用户反馈</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          查看用户提交的意见与建议，标记处理进度或删除无效反馈。
        </p>
      </div>

      <div className="ui-card p-4">
        <form
          className="grid gap-2 sm:grid-cols-2 xl:grid-cols-8"
          onSubmit={(event) => {
            event.preventDefault();
            setKeyword(draftKeyword.trim());
            setPage(1);
          }}
        >
          <div className="relative xl:col-span-4">
            <label htmlFor="admin-feedback-keyword" className="sr-only">
              搜索反馈
            </label>
            <ListSearch
              id="admin-feedback-keyword"
              value={draftKeyword}
              onChange={setDraftKeyword}
              placeholder="搜索用户名、昵称、反馈内容或联系方式"
              className="h-9 pl-8 text-xs"
            />
          </div>
          <div className="xl:col-span-2">
            <label htmlFor="admin-feedback-status" className="sr-only">
              处理状态
            </label>
            <CustomSelect
              id="admin-feedback-status"
              value={status}
              onChange={(next) => {
                setStatus(next);
                setPage(1);
              }}
              options={STATUS_OPTIONS}
              placeholder="全部状态"
              className="h-9 text-xs"
            />
          </div>
          <div className="flex gap-2 xl:col-span-2">
            <Button type="submit" className="h-9 w-full px-6 sm:w-auto">
              筛选
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="h-9 shrink-0 px-4"
              onClick={clearFilters}
            >
              <RotateCcw className="h-4 w-4" />
              重置
            </Button>
          </div>
        </form>
      </div>

      <TableCard
        storageKey="admin-feedback"
        leading={
          <>
            <MessageSquareText className="h-3.5 w-3.5" />
            共 {formatNumber(query.data?.total)} 条反馈
          </>
        }
        onRefresh={() => query.refetch()}
        refreshing={query.isFetching}
      >
        {query.isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full rounded-lg" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState
            title="反馈列表加载失败"
            description={getErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : records.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={activeFilters > 0 ? "没有符合筛选条件的反馈" : "还没有用户反馈"}
            description={
              activeFilters > 0
                ? "试试清除筛选条件，或更换搜索关键词。"
                : "用户在顶栏或账号菜单提交意见后，会显示在这里。"
            }
            bare
            action={
              activeFilters > 0 ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  清除筛选
                </Button>
              ) : undefined
            }
          />
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <TR>
                  <TH>反馈内容</TH>
                  <TH>提交用户</TH>
                  <TH>联系方式</TH>
                  <TH>状态</TH>
                  <TH>提交时间</TH>
                  <TH className="text-right">操作</TH>
                </TR>
              </THead>
              <TBody>
                {records.map((feedback) => (
                  <TR key={feedback.id} className="align-top">
                    <TD className="min-w-64 max-w-xl py-3">
                      <FeedbackContent content={feedback.content} />
                    </TD>
                    <TD className="min-w-36 py-3">
                      <p className="font-medium">
                        {feedback.nickname || feedback.username}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        @{feedback.username} ·{" "}
                        {roleLabelOf(feedback.role as UserRole)}
                      </p>
                    </TD>
                    <TD className="min-w-32 py-3 text-xs">
                      {feedback.contact ? (
                        <span className="break-all">{feedback.contact}</span>
                      ) : (
                        <span className="text-muted-foreground">未填写</span>
                      )}
                    </TD>
                    <TD className="whitespace-nowrap py-3">
                      <Badge
                        variant={feedback.status === "HANDLED" ? "success" : "warning"}
                      >
                        {feedback.status === "HANDLED" ? "已处理" : "待处理"}
                      </Badge>
                      {feedback.status === "HANDLED" && feedback.handledByName ? (
                        <p className="mt-1 max-w-28 truncate text-[11px] text-muted-foreground">
                          {feedback.handledByName}
                        </p>
                      ) : null}
                    </TD>
                    <TD className="whitespace-nowrap py-3 text-[11px] text-muted-foreground tabular">
                      {formatDateTime(feedback.createdAt)}
                    </TD>
                    <TD className="whitespace-nowrap py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {feedback.status === "PENDING" ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-xs"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ id: feedback.id, next: "HANDLED" })
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            标记已处理
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-xs"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ id: feedback.id, next: "PENDING" })
                            }
                          >
                            <Undo2 className="h-3.5 w-3.5" />
                            恢复待处理
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          aria-label="删除反馈"
                          onClick={() => setDeleteTarget(feedback)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        )}

        {records.length > 0 ? (
          <div className="border-t border-border/60 px-4 py-3">
            <Pagination
              page={page}
              pages={query.data?.pages ?? 1}
              total={query.data?.total ?? 0}
              pageSize={pageSize}
              pageSizeOptions={PAGE_SIZE_OPTIONS.standard}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          </div>
        ) : null}
      </TableCard>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="删除这条反馈？"
        description="删除后无法恢复，反馈记录将从列表中移除。"
        confirmText="删除反馈"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
