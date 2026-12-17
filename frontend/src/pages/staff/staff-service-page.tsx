import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Headset, Send, ShieldCheck, UserCheck } from "lucide-react";
import { ChatImagePicker } from "@/components/domain/chat-image-picker";
import { ChatScrollControls } from "@/components/domain/chat-scroll-controls";
import { ServiceMessageBubble } from "@/components/domain/service-chat";
import { UserAvatar } from "@/components/domain/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { ListSearch } from "@/components/ui/list-search";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useChatScroll } from "@/hooks/use-chat-scroll";
import { useStaffServiceConversationsQuery } from "@/hooks/queries";
import { useStaffMenuAccess } from "@/hooks/use-staff-menu";
import { ApiError, getErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { groupServiceConversations } from "@/lib/service-chat";
import { staffCustomerService } from "@/lib/services";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/toast";
import { useUiStore } from "@/stores/ui";
import type { ServiceMessageRequest } from "@/types/api";

const HEARTBEAT_INTERVAL = 60_000;
const POLL_INTERVAL = 3000;

export function StaffServicePage() {
  const queryClient = useQueryClient();
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");
  const serviceAccess = useStaffMenuAccess("staff.service");
  const canReply = serviceAccess.can("CREATE");
  const [keyword, setKeyword] = useState("");
  const [activeId, setActiveId] = useState<number | null>(null);
  const [lockedId, setLockedId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const staffChatScrollCollapsed = useUiStore((state) => state.staffChatScrollCollapsed);
  const setStaffChatScrollCollapsed = useUiStore(
    (state) => state.setStaffChatScrollCollapsed,
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const conversationsQuery = useStaffServiceConversationsQuery(keyword.trim() || undefined);
  const conversations = useMemo(
    () => conversationsQuery.data ?? [],
    [conversationsQuery.data],
  );
  const groups = useMemo(() => groupServiceConversations(conversations), [conversations]);

  const detailQuery = useQuery({
    queryKey: queryKeys.staffServiceConversation(activeId ?? 0),
    queryFn: () => staffCustomerService.conversation(activeId as number),
    enabled: activeId != null && lockedId === activeId,
    retry: false,
    staleTime: 0,
    refetchInterval: POLL_INTERVAL,
  });

  const viewQuery = useQuery({
    queryKey: queryKeys.staffServiceConversationView(activeId ?? 0),
    queryFn: () => staffCustomerService.view(activeId as number),
    enabled: activeId != null && lockedId !== activeId,
    retry: false,
    staleTime: 0,
    refetchInterval: POLL_INTERVAL,
  });

  const activeDetailQuery = lockedId === activeId ? detailQuery : viewQuery;

  const lockMutation = useMutation({
    mutationFn: staffCustomerService.lock,
    onSuccess: (data, id) => {
      queryClient.setQueryData(queryKeys.staffServiceConversation(id), data);
      setActiveId(id);
      setLockedId(id);
      setInput("");
      setImageUrl("");
      void queryClient.invalidateQueries({
        queryKey: queryKeys.staffServiceConversationRoot,
      });
    },
    onError: (error, id) => {
      if (error instanceof ApiError && error.status === 409) {
        setActiveId(id);
        setLockedId(null);
        toast.info("只读查看", getErrorMessage(error));
        return;
      }
      toast.error("无法进入会话", getErrorMessage(error));
      if (error instanceof ApiError && error.status === 404) {
        setActiveId(null);
        setLockedId(null);
      }
    },
  });

  const takeoverMutation = useMutation({
    mutationFn: (id: number) => staffCustomerService.takeover(id),
    onSuccess: (data, id) => {
      queryClient.setQueryData(queryKeys.staffServiceConversation(id), data);
      setActiveId(id);
      setLockedId(id);
      setInput("");
      setImageUrl("");
      toast.success("已接管会话");
      void queryClient.invalidateQueries({
        queryKey: queryKeys.staffServiceConversationRoot,
      });
    },
    onError: (error) => toast.error("接管失败", getErrorMessage(error)),
  });

  const sendMutation = useMutation({
    mutationFn: (body: ServiceMessageRequest) =>
      staffCustomerService.sendMessage(activeId as number, body),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.staffServiceConversation(data.conversation.id), data);
      setInput("");
      setImageUrl("");
      void queryClient.invalidateQueries({
        queryKey: queryKeys.staffServiceConversationRoot,
      });
    },
    onError: (error) => toast.error("回复失败", getErrorMessage(error)),
  });

  useEffect(() => {
    const error = detailQuery.error;
    if (!(error instanceof ApiError) || error.status !== 409) return;
    toast.error("接待已结束", getErrorMessage(error));
    setActiveId(null);
    setLockedId(null);
  }, [detailQuery.error]);

  useEffect(() => {
    if (lockedId == null) return;
    const id = lockedId;
    const timer = window.setInterval(() => {
      staffCustomerService
        .heartbeat(id)
        .then((data) => {
          queryClient.setQueryData(queryKeys.staffServiceConversation(id), data);
        })
        .catch((error) => {
          if (error instanceof ApiError && error.status === 409) {
            toast.error("接待已失效", getErrorMessage(error));
            setActiveId(null);
            setLockedId(null);
          }
        });
    }, HEARTBEAT_INTERVAL);
    return () => {
      window.clearInterval(timer);
      void staffCustomerService.unlock(id).catch(() => undefined);
    };
  }, [lockedId, queryClient]);

  useEffect(() => {
    if (activeId == null || lockedId !== activeId) return;
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 80);
    return () => window.clearTimeout(timer);
  }, [activeId, lockedId]);

  const openConversation = (id: number) => {
    if (lockMutation.isPending) return;
    if (id === activeId && lockedId === id) return;
    setActiveId(id);
    setLockedId(null);
    setInput("");
    setImageUrl("");
    if (canReply) lockMutation.mutate(id);
  };

  const submit = () => {
    const content = input.trim();
    if (
      (!content && !imageUrl) ||
      activeId == null ||
      lockedId !== activeId ||
      sendMutation.isPending ||
      imageUploading
    ) {
      return;
    }
    sendMutation.mutate({
      content: content || undefined,
      imageUrl: imageUrl || undefined,
    });
  };

  const detail = activeDetailQuery.data;
  const activeConversation =
    detail?.conversation ?? conversations.find((item) => item.id === activeId);
  const messages = detail?.messages ?? [];
  const { scrollRef, scrollState, updateScrollState, scrollTo } = useChatScroll({
    conversationKey: activeId,
    messageCount: messages.length,
    loading: activeDetailQuery.isLoading,
    sending: sendMutation.isPending,
  });
  const lockLost = detailQuery.error instanceof ApiError && detailQuery.error.status === 409;
  const readOnly = activeId != null && (!canReply || lockedId !== activeId);
  const lockPending = lockMutation.isPending;
  const otherLocked = Boolean(activeConversation?.locked && !activeConversation.lockedByMe);
  const showReadOnlyBanner = readOnly && !lockPending && activeId != null;

  return (
    <div className="grid min-h-0 gap-4 lg:h-[calc(100dvh-7rem)] lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="ui-card flex min-h-0 flex-col overflow-hidden lg:h-full">
        <div className="space-y-3 border-b border-border/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">客服接待</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                所有店员共享，同一客户仅一人回复，其他人可查看
              </p>
            </div>
            <Badge variant="outline" className="shrink-0 text-[10px]">
              {conversations.length} 个会话
            </Badge>
          </div>
          <div className="relative">
            <ListSearch
              value={keyword}
              onChange={setKeyword}
              placeholder="搜索客户、手机号或消息"
              className="h-9 pl-9"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {conversationsQuery.isLoading ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : conversationsQuery.isError ? (
            <ErrorState
              compact
              title="会话列表加载失败"
              description={getErrorMessage(conversationsQuery.error)}
              onRetry={() => conversationsQuery.refetch()}
            />
          ) : groups.length === 0 ? (
            <EmptyState
              bare
              icon={Headset}
              title={keyword ? "没有匹配的会话" : "暂无客户咨询"}
              description={keyword ? "换个关键词试试。" : "客户发送商品或订单咨询后会出现在这里。"}
            />
          ) : (
            groups.map((group) => {
              const groupUnread = group.items.reduce(
                (total, conversation) => total + conversation.staffUnread,
                0,
              );
              return (
                <div key={group.label} className="mb-3">
                  <p className="flex items-center justify-between gap-2 px-2 pb-1 text-[10px] font-medium tracking-wider text-muted-foreground/80">
                    <span>{group.label}</span>
                    {groupUnread > 0 ? (
                      <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-semibold text-destructive-foreground tabular">
                        {groupUnread > 99 ? "99+" : groupUnread}
                      </span>
                    ) : null}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((conversation) => {
                      const active = conversation.id === activeId;
                      return (
                        <button
                          key={conversation.id}
                          type="button"
                          onClick={() => openConversation(conversation.id)}
                          disabled={lockMutation.isPending}
                          className={cn(
                            "flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent disabled:cursor-wait",
                            active && "bg-primary/10 hover:bg-primary/10",
                          )}
                        >
                          <UserAvatar
                            name={conversation.userNickname}
                            src={conversation.userAvatarUrl}
                            size="sm"
                            className="mt-0.5"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-medium">
                                {conversation.userNickname}
                              </span>
                              <span className="shrink-0 text-[10px] text-muted-foreground">
                                {formatRelative(conversation.lastMessageAt)}
                              </span>
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                              {conversation.lastMessagePreview ?? "暂无消息"}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              {conversation.locked ? (
                                <Badge
                                  variant={conversation.lockedByMe ? "success" : "warning"}
                                  className="text-[9px]"
                                >
                                  {conversation.lockedByMe
                                    ? "我接待中"
                                    : `${conversation.lockedByName ?? "其他客服"}接待中`}
                                </Badge>
                              ) : null}
                              {conversation.staffUnread > 0 ? (
                                <Badge variant="destructive" className="text-[9px]">
                                  {conversation.staffUnread} 条未读
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      <section className="ui-card flex min-h-[520px] min-w-0 flex-col overflow-hidden lg:h-full">
        {activeId == null ? (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState
              bare
              icon={Headset}
              title="选择一个客户会话"
              description="进入会话后会锁定该客户，其他店员可查看但暂时无法回复。"
            />
          </div>
        ) : (
          <>
            <header className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar
                  name={activeConversation?.userNickname}
                  src={activeConversation?.userAvatarUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {activeConversation?.userNickname ?? "客户"}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {activeConversation?.userUsername}
                    {activeConversation?.userPhone ? ` · ${activeConversation.userPhone}` : ""}
                  </p>
                </div>
              </div>
              {lockedId === activeId ? (
                <Badge variant="success" className="shrink-0 gap-1 text-[10px]">
                  <ShieldCheck className="h-3 w-3" />
                  我接待中
                </Badge>
              ) : (
                <Badge
                  variant={lockPending ? "secondary" : "warning"}
                  className="shrink-0 gap-1 text-[10px]"
                >
                  <Eye className="h-3 w-3" />
                  {lockPending ? "正在进入" : "只读查看"}
                </Badge>
              )}
            </header>

            {showReadOnlyBanner ? (
              <div className="flex items-center justify-between gap-3 border-b border-border/60 bg-warning/10 px-4 py-2 text-[11px] text-warning">
                <span className="flex min-w-0 items-center gap-1.5">
                  <Eye className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {!canReply
                      ? "当前账号仅有查看权限，无法锁定会话或回复。"
                      : otherLocked
                        ? `该客户正在由 ${activeConversation?.lockedByName ?? "其他客服"} 接待，你当前只能查看。`
                        : "当前为只读查看。"}
                  </span>
                </span>
                {isAdmin && canReply ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0 text-[11px]"
                    loading={takeoverMutation.isPending}
                    onClick={() => activeId != null && takeoverMutation.mutate(activeId)}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    接管会话
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div className="relative min-h-0 flex-1">
              <div
                ref={scrollRef}
                onScroll={updateScrollState}
                className={cn(
                  "h-full space-y-4 overflow-y-auto px-4 pt-4",
                  scrollState.canScroll
                    ? staffChatScrollCollapsed
                      ? "pb-16"
                      : "pb-36"
                    : "pb-4",
                )}
              >
                {activeDetailQuery.isLoading ? (
                  <div className="space-y-3">
                    <Skeleton className="h-14 w-2/3 rounded-xl" />
                    <Skeleton className="ml-auto h-14 w-1/2 rounded-xl" />
                    <Skeleton className="h-20 w-3/4 rounded-xl" />
                  </div>
                ) : activeDetailQuery.isError && !lockLost ? (
                  <ErrorState
                    compact
                    title="会话加载失败"
                    description={getErrorMessage(activeDetailQuery.error)}
                    onRetry={() => activeDetailQuery.refetch()}
                  />
                ) : messages.length === 0 ? (
                  <EmptyState
                    bare
                    icon={Headset}
                    title="开始接待"
                    description="客户还没有发送消息，可以先问候一句。"
                  />
                ) : (
                  messages.map((message) => (
                    <ServiceMessageBubble
                      key={message.id}
                      message={message}
                      ownRole="STAFF"
                    />
                  ))
                )}
              </div>
              <ChatScrollControls
                state={scrollState}
                collapsed={staffChatScrollCollapsed}
                onCollapsedChange={setStaffChatScrollCollapsed}
                onScrollTo={scrollTo}
              />
            </div>

            <div className="border-t border-border/60 p-3">
              <div className="flex items-end gap-2">
                <Textarea
                  ref={textareaRef}
                  rows={2}
                  value={input}
                  maxLength={1000}
                  placeholder={
                    lockPending
                      ? "正在进入会话..."
                      : !canReply
                        ? "当前账号仅有查看权限"
                        : readOnly
                          ? "对方接待中，暂不可回复"
                          : "回复客户，Enter 发送，Shift + Enter 换行"
                  }
                  className="max-h-28 min-h-16 resize-none"
                  disabled={
                    readOnly || lockPending || activeDetailQuery.isError || lockLost
                  }
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      submit();
                    }
                  }}
                />
                <ChatImagePicker
                  value={imageUrl}
                  onChange={setImageUrl}
                  disabled={
                    readOnly || lockPending || activeDetailQuery.isError || lockLost
                  }
                  onUploadingChange={setImageUploading}
                />
                <Button
                  size="icon"
                  aria-label="发送回复"
                  disabled={
                    (!input.trim() && !imageUrl) ||
                    sendMutation.isPending ||
                    imageUploading ||
                    readOnly ||
                    lockPending ||
                    activeDetailQuery.isError ||
                    lockLost
                  }
                  onClick={submit}
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
              <p className="mt-1.5 text-[10px] text-muted-foreground">
                {lockPending
                  ? "正在进入会话..."
                  : !canReply
                    ? "当前账号仅有查看权限。"
                    : readOnly
                      ? "当前为只读查看，无法发送回复。"
                      : "接待锁会在离开页面后自动释放；异常断线时 5 分钟后释放。"}
              </p>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
