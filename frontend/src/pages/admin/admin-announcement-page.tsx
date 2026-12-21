import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BellRing,
  CalendarDays,
  Eye,
  Flame,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/custom-select";
import { Dialog } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListSearch } from "@/components/ui/list-search";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useClientPagination } from "@/hooks/use-client-pagination";
import { getErrorMessage } from "@/lib/api-client";
import {
  ANNOUNCEMENT_CATEGORY_META,
  ANNOUNCEMENT_CATEGORY_OPTIONS,
  MAX_ACTIVE_ANNOUNCEMENTS,
} from "@/lib/announcements";
import { cn } from "@/lib/cn";
import { formatDateTime, toIsoDateTime } from "@/lib/format";
import { PAGE_SIZE_OPTIONS } from "@/lib/page-size-options";
import { queryKeys } from "@/lib/query-keys";
import { adminService } from "@/lib/services";
import { toast } from "@/stores/toast";
import type {
  AnnouncementCategory,
  AnnouncementRequest,
  AnnouncementVO,
} from "@/types/api";

const FILTER_SELECT_CLASS =
  "h-9 w-full cursor-pointer rounded-lg border-border bg-card font-medium shadow-xs transition-[border-color,background-color,box-shadow] hover:border-primary/40 hover:bg-accent/40";

const STATUS_FILTER_OPTIONS = [
  { value: "enabled", label: "展示中" },
  { value: "disabled", label: "已停用" },
];

const MARK_FILTER_OPTIONS = [
  { value: "pinned", label: "置顶" },
  { value: "hot", label: "热门" },
];

const ANNOUNCEMENT_PAGE_SIZE = 10;

interface AnnouncementFormState {
  title: string;
  summary: string;
  content: string;
  category: AnnouncementCategory;
  pinned: boolean;
  hot: boolean;
  enabled: boolean;
  publishedAt: string;
}

function localDateTimeValue(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function emptyForm(): AnnouncementFormState {
  return {
    title: "",
    summary: "",
    content: "",
    category: "activity",
    pinned: false,
    hot: false,
    enabled: true,
    publishedAt: localDateTimeValue(new Date()),
  };
}

function toForm(notice: AnnouncementVO): AnnouncementFormState {
  return {
    title: notice.title,
    summary: notice.summary ?? "",
    content: notice.content,
    category: notice.category,
    pinned: notice.pinned,
    hot: notice.hot,
    enabled: notice.enabled,
    publishedAt: notice.publishedAt ? notice.publishedAt.slice(0, 16) : "",
  };
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-card/70 px-3 py-2.5">
      <div>
        <p className="text-xs font-medium">{label}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">{description}</p>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        label={label}
        disabled={disabled}
      />
    </div>
  );
}

export function AdminAnnouncementPage() {
  const queryClient = useQueryClient();
  const announcementsQuery = useQuery({
    queryKey: queryKeys.adminAnnouncements,
    queryFn: adminService.announcements,
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AnnouncementVO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnnouncementVO | null>(null);
  const [form, setForm] = useState<AnnouncementFormState>(emptyForm);
  const [formError, setFormError] = useState("");
  const [keyword, setKeyword] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [markFilter, setMarkFilter] = useState("");

  const clearFilters = () => {
    setKeyword("");
    setCategoryFilter("");
    setStatusFilter("");
    setMarkFilter("");
  };

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminAnnouncements });
    void queryClient.invalidateQueries({ queryKey: queryKeys.announcements });
  };

  const saveMutation = useMutation({
    mutationFn: (payload: AnnouncementRequest) =>
      editing
        ? adminService.updateAnnouncement(editing.id, payload)
        : adminService.createAnnouncement(payload),
    onSuccess: () => {
      toast.success(editing ? "公告已更新" : "公告已发布");
      setDialogOpen(false);
      invalidate();
    },
    onError: (error) => setFormError(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminService.deleteAnnouncement(id),
    onSuccess: () => {
      toast.success("公告已删除");
      setDeleteTarget(null);
      invalidate();
    },
    onError: (error) => toast.error("删除失败", getErrorMessage(error)),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...emptyForm(),
      enabled: enabledCount < MAX_ACTIVE_ANNOUNCEMENTS,
    });
    setFormError("");
    setDialogOpen(true);
  };

  const openEdit = (notice: AnnouncementVO) => {
    setEditing(notice);
    setForm(toForm(notice));
    setFormError("");
    setDialogOpen(true);
  };

  const submit = () => {
    if (!form.title.trim()) {
      setFormError("请填写公告标题");
      return;
    }
    if (!form.content.trim()) {
      setFormError("请填写公告正文");
      return;
    }
    if (!form.category) {
      setFormError("请选择公告分类");
      return;
    }
    if (
      form.enabled &&
      !editing?.enabled &&
      enabledCount >= MAX_ACTIVE_ANNOUNCEMENTS
    ) {
      setFormError(
        `最多只能展示 ${MAX_ACTIVE_ANNOUNCEMENTS} 条公告，请先停用其他公告`,
      );
      return;
    }
    setFormError("");
    saveMutation.mutate({
      title: form.title.trim(),
      summary: form.summary.trim() || undefined,
      content: form.content.trim(),
      category: form.category,
      pinned: form.pinned,
      hot: form.hot,
      enabled: form.enabled,
      publishedAt: form.publishedAt ? toIsoDateTime(form.publishedAt) : undefined,
    });
  };

  const notices = announcementsQuery.data ?? [];
  const enabledCount = notices.filter((notice) => notice.enabled).length;
  const enableLimitReached = enabledCount >= MAX_ACTIVE_ANNOUNCEMENTS;
  const enableLimited = enableLimitReached && !editing?.enabled;
  const pinnedCount = notices.filter((notice) => notice.pinned).length;
  const searchText = keyword.trim().toLowerCase();
  const filteredNotices = notices.filter((notice) => {
    const matchesKeyword =
      !searchText ||
      [
        notice.title,
        notice.summary,
        notice.content,
        ANNOUNCEMENT_CATEGORY_META[notice.category]?.label,
      ].some((value) => value?.toLowerCase().includes(searchText));
    const matchesCategory = !categoryFilter || notice.category === categoryFilter;
    const matchesStatus =
      !statusFilter ||
      (statusFilter === "enabled" ? notice.enabled : !notice.enabled);
    const matchesMark =
      !markFilter || (markFilter === "pinned" ? notice.pinned : notice.hot);
    return matchesKeyword && matchesCategory && matchesStatus && matchesMark;
  });
  const activeFilterCount = [
    keyword.trim(),
    categoryFilter,
    statusFilter,
    markFilter,
  ].filter(Boolean).length;

  const { page, pageSize, pages, total, records, setPage, setPageSize, resetPage } =
    useClientPagination(filteredNotices, ANNOUNCEMENT_PAGE_SIZE);

  useEffect(() => {
    resetPage();
  }, [resetPage, keyword, categoryFilter, statusFilter, markFilter]);

  if (announcementsQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64 rounded-lg" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    );
  }

  if (announcementsQuery.isError) {
    return (
      <ErrorState
        title="公告加载失败"
        description={getErrorMessage(announcementsQuery.error)}
        onRetry={() => void announcementsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">公告栏管理</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            管理首页「门店公告栏」的多条动态（最多展示 {MAX_ACTIVE_ANNOUNCEMENTS}{" "}
            条）：置顶活动、分类公告、浏览量、热门与展示状态。
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          新建公告
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "公告总数", value: notices.length, icon: BellRing },
          {
            label: "展示中",
            value: `${enabledCount}/${MAX_ACTIVE_ANNOUNCEMENTS}`,
            icon: Eye,
          },
          { label: "置顶公告", value: pinnedCount, icon: Pin },
        ].map((item) => (
          <div key={item.label} className="ui-card flex items-center gap-3 p-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-flower-rose/10 text-flower-rose">
              <item.icon className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] text-muted-foreground">{item.label}</p>
              <p className="font-display text-xl font-semibold">{item.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="ui-card space-y-3 p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative w-full xl:flex-1">
            <Label htmlFor="admin-announcement-search" className="sr-only">
              搜索公告
            </Label>
            <ListSearch
              id="admin-announcement-search"
              value={keyword}
              onChange={setKeyword}
              placeholder="搜索标题、摘要、正文或分类"
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <Label htmlFor="admin-announcement-category" className="sr-only">
                公告分类
              </Label>
              <CustomSelect
                id="admin-announcement-category"
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={ANNOUNCEMENT_CATEGORY_OPTIONS}
                placeholder="全部分类"
                className={FILTER_SELECT_CLASS}
              />
            </div>
            <div className="w-32">
              <Label htmlFor="admin-announcement-status" className="sr-only">
                展示状态
              </Label>
              <CustomSelect
                id="admin-announcement-status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={STATUS_FILTER_OPTIONS}
                placeholder="全部状态"
                className={FILTER_SELECT_CLASS}
              />
            </div>
            <div className="w-32">
              <Label htmlFor="admin-announcement-mark" className="sr-only">
                公告标记
              </Label>
              <CustomSelect
                id="admin-announcement-mark"
                value={markFilter}
                onChange={setMarkFilter}
                options={MARK_FILTER_OPTIONS}
                placeholder="全部标记"
                className={FILTER_SELECT_CLASS}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={clearFilters}
              disabled={activeFilterCount === 0}
              className="h-9 px-3"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置
            </Button>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">
          共 {notices.length} 条公告
          {activeFilterCount > 0 ? ` · 筛选后 ${filteredNotices.length} 条` : ""}
        </p>
      </div>

      {notices.length === 0 ? (
        <div className="ui-card flex flex-col items-center gap-3 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-flower-rose/10 text-flower-rose">
            <BellRing className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-medium">还没有发布公告</p>
            <p className="mt-1 text-xs text-muted-foreground">
              发布后访客会在首页公告栏看到即时更新。
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            发布第一条公告
          </Button>
        </div>
      ) : filteredNotices.length === 0 ? (
        <div className="ui-card flex flex-col items-center gap-3 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Search className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-medium">没有符合条件的公告</p>
            <p className="mt-1 text-xs text-muted-foreground">
              换个关键词，或调整分类、状态与标记筛选。
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={clearFilters}>
            <RotateCcw className="h-3.5 w-3.5" />
            清除筛选
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {records.map((notice) => {
            const meta = ANNOUNCEMENT_CATEGORY_META[notice.category];
            return (
              <article
                key={notice.id}
                className={cn(
                  "ui-card p-4 transition",
                  !notice.enabled && "opacity-60",
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                          meta?.soft ?? "bg-muted text-muted-foreground",
                        )}
                      >
                        {meta?.label ?? "公告"}
                      </span>
                      {notice.pinned ? (
                        <Badge variant="default">
                          <Pin className="h-3 w-3" /> 置顶
                        </Badge>
                      ) : null}
                      {notice.hot ? (
                        <Badge variant="warning">
                          <Flame className="h-3 w-3" /> 热门
                        </Badge>
                      ) : null}
                      <Badge variant={notice.enabled ? "success" : "secondary"}>
                        {notice.enabled ? "展示中" : "已停用"}
                      </Badge>
                    </div>
                    <h2 className="mt-2.5 text-[15px] font-semibold tracking-tight">
                      {notice.title}
                    </h2>
                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                      {notice.summary || notice.content}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" />
                        {formatDateTime(notice.publishedAt)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3 w-3" />
                        {notice.views} 次浏览
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(notice)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      编辑
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeleteTarget(notice)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      删除
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {records.length > 0 ? (
        <div className="ui-card px-4 py-3">
          <Pagination
            page={page}
            pages={pages}
            total={total}
            pageSize={pageSize}
            pageSizeOptions={PAGE_SIZE_OPTIONS.standard}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      ) : null}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setFormError("");
        }}
        title={editing ? "编辑公告" : "新建公告"}
        description="公告会同步展示在商城首页的门店公告栏。"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={submit} loading={saveMutation.isPending}>
              {editing ? "保存修改" : "发布公告"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="announcement-title">公告标题</Label>
            <Input
              id="announcement-title"
              value={form.title}
              maxLength={120}
              placeholder="例如：五月「玫瑰会员日」满减活动"
              onChange={(event) =>
                setForm((current) => ({ ...current, title: event.target.value }))
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>公告分类</Label>
              <CustomSelect
                options={ANNOUNCEMENT_CATEGORY_OPTIONS}
                value={form.category}
                placeholder="选择分类"
                placeholderSelectable={false}
                onChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    category: value as AnnouncementCategory,
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="announcement-published-at">发布时间</Label>
              <Input
                id="announcement-published-at"
                type="datetime-local"
                value={form.publishedAt}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    publishedAt: event.target.value,
                  }))
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="announcement-summary">摘要</Label>
              <span className="text-[11px] text-muted-foreground">
                {form.summary.length}/255
              </span>
            </div>
            <Textarea
              id="announcement-summary"
              rows={2}
              maxLength={255}
              value={form.summary}
              placeholder="一句话摘要，展示在置顶横幅与列表中。"
              onChange={(event) =>
                setForm((current) => ({ ...current, summary: event.target.value }))
              }
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="announcement-content">公告正文</Label>
              <span className="text-[11px] text-muted-foreground">
                {form.content.length}/2000
              </span>
            </div>
            <Textarea
              id="announcement-content"
              rows={7}
              maxLength={2000}
              value={form.content}
              placeholder="填写公告详情，访客点击公告后可在弹窗中查看完整内容。"
              onChange={(event) =>
                setForm((current) => ({ ...current, content: event.target.value }))
              }
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            <ToggleRow
              label="置顶"
              description="展示为顶部活动横幅"
              checked={form.pinned}
              onChange={(value) =>
                setForm((current) => ({ ...current, pinned: value }))
              }
            />
            <ToggleRow
              label="热门"
              description="列表展示「热门」徽章"
              checked={form.hot}
              onChange={(value) =>
                setForm((current) => ({ ...current, hot: value }))
              }
            />
            <ToggleRow
              label="展示"
              description={
                enableLimited && !form.enabled
                  ? `最多展示 ${MAX_ACTIVE_ANNOUNCEMENTS} 条，已满`
                  : "关闭后首页隐藏"
              }
              checked={form.enabled}
              onChange={(value) =>
                setForm((current) => ({ ...current, enabled: value }))
              }
              disabled={enableLimited && !form.enabled}
            />
          </div>

          {enableLimited && !form.enabled ? (
            <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
              展示公告已达 {MAX_ACTIVE_ANNOUNCEMENTS} 条上限，请先停用其他公告。
            </p>
          ) : null}

          {formError ? (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
            </p>
          ) : null}
        </div>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="删除公告"
        description="删除后将无法恢复，首页公告栏会立即更新。"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              取消
            </Button>
            <Button
              variant="destructive"
              loading={deleteMutation.isPending}
              onClick={() =>
                deleteTarget ? deleteMutation.mutate(deleteTarget.id) : undefined
              }
            >
              确认删除
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          确定要删除公告「
          <span className="font-medium text-foreground">{deleteTarget?.title}</span>
          」吗？
        </p>
      </Dialog>
    </div>
  );
}
