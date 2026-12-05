import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Info, Megaphone, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { getErrorMessage } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { adminService } from "@/lib/services";
import { toast } from "@/stores/toast";

const MAX_LENGTH = 500;

export function AdminAnnouncementPage() {
  const queryClient = useQueryClient();
  const announcementQuery = useQuery({
    queryKey: queryKeys.adminAnnouncement,
    queryFn: adminService.announcement,
  });
  const [content, setContent] = useState("");
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!announcementQuery.data) return;
    setContent(announcementQuery.data.content ?? "");
    setEnabled(announcementQuery.data.enabled);
  }, [announcementQuery.data]);

  const dirty = useMemo(() => {
    const current = announcementQuery.data;
    if (!current) return content.trim().length > 0 || enabled;
    return content !== (current.content ?? "") || enabled !== current.enabled;
  }, [announcementQuery.data, content, enabled]);

  const saveMutation = useMutation({
    mutationFn: () =>
      adminService.updateAnnouncement({ content: content.trim(), enabled }),
    onSuccess: (data) => {
      toast.success("公告已保存", data.enabled ? "首页公告栏已同步更新。" : "公告栏已关闭。");
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminAnnouncement });
      void queryClient.invalidateQueries({ queryKey: queryKeys.announcement });
    },
    onError: (error) => toast.error("公告保存失败", getErrorMessage(error)),
  });

  if (announcementQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64 rounded-lg" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (announcementQuery.isError) {
    return (
      <ErrorState
        title="公告加载失败"
        description={getErrorMessage(announcementQuery.error)}
        onRetry={() => void announcementQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">公告栏管理</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            编辑首页顶部的公告内容，可随时开启或关闭展示。
          </p>
        </div>
        <Button
          onClick={() => saveMutation.mutate()}
          loading={saveMutation.isPending}
          disabled={!dirty}
        >
          <Save className="h-4 w-4" />
          保存公告
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="ui-card p-4">
          <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Megaphone className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-medium">公告内容</p>
                <p className="text-[11px] text-muted-foreground">
                  展示在商城首页最顶部，建议控制在 80 字以内。
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted-foreground">
                {enabled ? "展示中" : "已关闭"}
              </span>
              <Switch checked={enabled} onCheckedChange={setEnabled} label="公告展示开关" />
            </div>
          </div>
          <div className="space-y-2 pt-3">
            <Label htmlFor="announcement-content">公告正文</Label>
            <Textarea
              id="announcement-content"
              rows={6}
              value={content}
              maxLength={MAX_LENGTH}
              placeholder="例如：本周末鲜花全场 9 折，满 199 元加赠花瓶，数量有限，先到先得。"
              onChange={(event) => setContent(event.target.value)}
            />
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>换行会按原样展示。</span>
              <span className="tabular">
                {content.length}/{MAX_LENGTH}
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="ui-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-muted-foreground" />
                <p className="text-sm font-medium">首页效果预览</p>
              </div>
              <Badge variant={enabled ? "success" : "secondary"}>
                {enabled ? "展示中" : "已关闭"}
              </Badge>
            </div>
            <div className="mt-3 space-y-2">
              {enabled && content.trim() ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/[0.055] px-4 py-3 text-xs leading-relaxed text-foreground/85">
                  <Megaphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <p className="min-w-0 flex-1 whitespace-pre-wrap">{content}</p>
                </div>
              ) : (
                <div className="flex h-20 items-center justify-center rounded-xl border border-dashed border-border/70 text-[11px] text-muted-foreground">
                  开启并填写内容后，首页将显示公告栏。
                </div>
              )}
              <p className="text-[11px] text-muted-foreground">
                最后更新：
                {announcementQuery.data?.updatedAt
                  ? formatDateTime(announcementQuery.data.updatedAt)
                  : "尚未保存"}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 text-[11px] leading-relaxed text-muted-foreground">
            <p className="flex items-center gap-1.5 font-medium text-foreground">
              <Info className="h-3.5 w-3.5" />
              使用建议
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              <li>公告适用于配送范围、营业时间、节日活动等临时通知。</li>
              <li>关闭后首页立即隐藏公告，内容仍会保留，方便下次启用。</li>
              <li>避免填写手机号、邮箱等个人联系方式。</li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
