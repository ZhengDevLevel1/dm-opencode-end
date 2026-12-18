import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  Eye,
  Pin,
  Sparkles,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ANNOUNCEMENT_CATEGORY_META as CATEGORY_META } from "@/lib/announcements";
import { cn } from "@/lib/cn";
import {
  formatCompactCount,
  formatMonthDayTime,
  formatNoticeRelative,
} from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { announcementService } from "@/lib/services";
import { toast } from "@/stores/toast";
import type { AnnouncementCategory, AnnouncementVO } from "@/types/api";

const READ_KEY = "flower.announcement-read-ids";

const TABS: { key: AnnouncementCategory | "all"; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "activity", label: "活动" },
  { key: "new", label: "上新" },
  { key: "holiday", label: "节日" },
  { key: "delivery", label: "配送" },
  { key: "store", label: "门店" },
];

function loadReadIds(): Set<number> | null {
  try {
    const raw = window.localStorage.getItem(READ_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return new Set(parsed.filter((value): value is number => typeof value === "number"));
  } catch {
    return null;
  }
}

function saveReadIds(ids: Set<number>) {
  try {
    window.localStorage.setItem(READ_KEY, JSON.stringify([...ids]));
  } catch {
    return;
  }
}

export function AnnouncementBoard({ notices }: { notices: AnnouncementVO[] }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AnnouncementCategory | "all">("all");
  const [expanded, setExpanded] = useState(false);
  const [readIds, setReadIds] = useState<Set<number> | null>(() => loadReadIds());
  const [activeNotice, setActiveNotice] = useState<AnnouncementVO | null>(null);

  const viewMutation = useMutation({
    mutationFn: announcementService.view,
    onSuccess: (views, id) => {
      queryClient.setQueryData<AnnouncementVO[]>(
        queryKeys.announcements,
        (previous) =>
          previous?.map((notice) =>
            notice.id === id ? { ...notice, views } : notice,
          ),
      );
      setActiveNotice((current) =>
        current && current.id === id ? { ...current, views } : current,
      );
    },
  });

  useEffect(() => {
    if (readIds !== null || notices.length === 0) return;
    const all = new Set(notices.map((notice) => notice.id));
    setReadIds(all);
    saveReadIds(all);
  }, [notices, readIds]);

  const sorted = useMemo(
    () =>
      [...notices].sort(
        (a, b) =>
          Number(b.views ?? 0) - Number(a.views ?? 0) ||
          +new Date(b.publishedAt ?? 0) - +new Date(a.publishedAt ?? 0),
      ),
    [notices],
  );

  const pinned = sorted.filter((notice) => notice.pinned);
  const filtered = sorted.filter(
    (notice) => !notice.pinned && (tab === "all" || notice.category === tab),
  );
  const visible = expanded ? filtered : filtered.slice(0, 4);
  const unreadCount = readIds
    ? sorted.filter((notice) => !readIds.has(notice.id)).length
    : 0;

  const countOf = (key: AnnouncementCategory | "all") =>
    key === "all"
      ? sorted.length
      : sorted.filter((notice) => notice.category === key && !notice.pinned).length;

  const markAllRead = () => {
    const all = new Set(notices.map((notice) => notice.id));
    setReadIds(all);
    saveReadIds(all);
    toast.success("全部公告已标记为已读");
  };

  const openNotice = (notice: AnnouncementVO) => {
    setActiveNotice(notice);
    if (readIds && !readIds.has(notice.id)) {
      const next = new Set(readIds);
      next.add(notice.id);
      setReadIds(next);
      saveReadIds(next);
    }
    viewMutation.mutate(notice.id);
  };

  return (
    <>
      <div className="motion-reveal flex h-full flex-col rounded-3xl border border-flower-rose/20 bg-card/95 p-5 shadow-[var(--shadow-card)] backdrop-blur sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-flower-rose to-flower-rose/70 text-white shadow-sm">
              <Bell className="motion-icon-float h-5 w-5" />
              {unreadCount > 0 ? (
                <span className="motion-badge-in absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-card bg-flower-amber px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              ) : null}
            </span>
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                店铺公告栏
              </h2>
              <p className="mt-0.5 text-[11px] tracking-[0.28em] text-flower-rose/60 uppercase">
                Announcements
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={markAllRead}
            className="motion-pop inline-flex items-center gap-1.5 rounded-full border border-flower-rose/25 bg-flower-rose/5 px-3 py-1.5 text-xs font-medium text-flower-rose transition-[color,background-color,border-color,transform,scale] hover:border-flower-rose/45 hover:bg-flower-rose/10 active:scale-95"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            全部已读
          </button>
        </div>

        {pinned.map((notice, index) => (
          <button
            key={notice.id}
            type="button"
            onClick={() => openNotice(notice)}
            className="notice-paper group motion-reveal mt-5 flex w-full items-center gap-3 rounded-2xl p-4 text-left text-[#6b2434] shadow-sm transition-transform duration-300 hover:-translate-y-0.5 sm:gap-4 sm:p-5"
            style={{ animationDelay: `${index * 60}ms` }}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/55 text-[#6b2434] transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
              <Sparkles className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/60 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#6b2434]">
                  <Pin className="h-3 w-3" /> 置顶
                </span>
                <span className="text-[11px] text-[#7d4350]">
                  {formatNoticeRelative(notice.publishedAt)}
                </span>
              </div>
              <p className="mt-1.5 truncate text-[15px] font-semibold text-[#5b1c2b]">
                {notice.title}
              </p>
              <p className="mt-1 truncate text-xs text-[#7d4350]">
                {notice.summary}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#7d4350]/70 transition group-hover:translate-x-1 group-hover:text-[#5b1c2b]" />
          </button>
        ))}

        <div className="mt-5 flex flex-wrap gap-2">
          {TABS.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setExpanded(false);
                }}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-medium transition-[color,background-color,transform,scale,box-shadow] duration-300 active:scale-95",
                  active
                    ? "bg-foreground text-background shadow-sm"
                    : "bg-muted/60 text-muted-foreground hover:bg-flower-rose/10 hover:text-flower-rose",
                )}
              >
                {item.label}
                <span
                  className={cn(
                    "ml-1.5 text-[10px]",
                    active ? "text-background/60" : "text-muted-foreground/60",
                  )}
                >
                  {countOf(item.key)}
                </span>
              </button>
            );
          })}
        </div>

        <ul className="mt-3 divide-y divide-flower-rose/10">
          {visible.map((notice, index) => {
            const isNew =
              Date.now() - +new Date(notice.publishedAt ?? 0) < 36 * 3600 * 1000;
            const read = readIds === null || readIds.has(notice.id);
            return (
              <li
                key={notice.id}
                className="motion-item-in"
                style={{ animationDelay: `${Math.min(index, 8) * 36}ms` }}
              >
                <button
                  type="button"
                  onClick={() => openNotice(notice)}
                  className="group flex w-full items-center gap-3 rounded-xl px-2 py-3.5 text-left transition hover:bg-flower-rose/[0.04] sm:gap-4 sm:px-3"
                >
                  <span
                    className={cn(
                      "hidden w-16 shrink-0 rounded-lg py-1 text-center text-[11px] font-semibold sm:block",
                      CATEGORY_META[notice.category]?.soft ??
                        "bg-muted text-muted-foreground",
                    )}
                  >
                    {CATEGORY_META[notice.category]?.label ?? "公告"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      {!read ? (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-flower-rose" />
                      ) : null}
                      <span
                        className={cn(
                          "truncate text-sm transition group-hover:text-flower-rose sm:text-[15px]",
                          read ? "text-foreground/80" : "font-semibold text-foreground",
                        )}
                      >
                        {notice.title}
                      </span>
                      {isNew ? (
                        <span className="motion-badge-in shrink-0 rounded bg-flower-rose px-1.5 py-0.5 text-[10px] font-bold text-white">
                          NEW
                        </span>
                      ) : null}
                      {notice.hot ? (
                        <span className="hidden shrink-0 rounded bg-flower-amber/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 sm:inline">
                          HOT
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 flex items-center gap-3 text-[11px] text-muted-foreground/80">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" />
                        {formatMonthDayTime(notice.publishedAt)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3 w-3" />
                        {formatCompactCount(notice.views)}
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-flower-rose/40 transition group-hover:translate-x-1 group-hover:text-flower-rose" />
                </button>
              </li>
            );
          })}
          {visible.length === 0 ? (
            <li className="py-10 text-center text-sm text-muted-foreground">
              该分类下暂时没有更多公告
            </li>
          ) : null}
        </ul>

        {filtered.length > 4 ? (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="mt-4 w-full rounded-xl border border-dashed border-flower-rose/30 py-2.5 text-xs font-medium text-flower-rose transition-[color,background-color,transform,scale] duration-300 hover:bg-flower-rose/5 active:scale-[0.99]"
          >
            {expanded ? "收起公告列表" : `展开全部 ${filtered.length} 条公告`}
          </button>
        ) : null}
      </div>

      <Dialog
        open={activeNotice !== null}
        onOpenChange={(open) => {
          if (!open) setActiveNotice(null);
        }}
        title={activeNotice?.title ?? "公告详情"}
        description={
          activeNotice
            ? `发布于 ${formatMonthDayTime(activeNotice.publishedAt)} · ${formatCompactCount(activeNotice.views)} 次浏览`
            : undefined
        }
        footer={
          <Button variant="outline" onClick={() => setActiveNotice(null)}>
            我知道了
          </Button>
        }
      >
        {activeNotice ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                  CATEGORY_META[activeNotice.category]?.soft ??
                    "bg-muted text-muted-foreground",
                )}
              >
                {CATEGORY_META[activeNotice.category]?.label ?? "公告"}
              </span>
              {activeNotice.pinned ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-flower-rose px-2.5 py-1 text-[11px] font-semibold text-white">
                  <Pin className="h-3 w-3" /> 置顶公告
                </span>
              ) : null}
              {Date.now() - +new Date(activeNotice.publishedAt ?? 0) <
              36 * 3600 * 1000 ? (
                <span className="rounded-full bg-flower-rose px-2.5 py-1 text-[11px] font-semibold text-white">
                  NEW
                </span>
              ) : null}
              {activeNotice.hot ? (
                <span className="rounded-full bg-flower-amber/20 px-2.5 py-1 text-[11px] font-semibold text-amber-600">
                  HOT
                </span>
              ) : null}
            </div>
            {activeNotice.summary ? (
              <p className="rounded-xl bg-muted/40 px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
                {activeNotice.summary}
              </p>
            ) : null}
            <div className="space-y-3 text-[15px] leading-[1.9] text-foreground/80">
              {activeNotice.content
                .split(/\n+/)
                .map((paragraph) => paragraph.trim())
                .filter(Boolean)
                .map((paragraph, index) => (
                  <p
                    key={`${activeNotice.id}-${index}`}
                    className={cn(
                      "motion-reveal",
                      index === 0 && "font-medium text-foreground",
                    )}
                    style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
                  >
                    {paragraph}
                  </p>
                ))}
            </div>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
