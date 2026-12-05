import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowDown, ArrowUp, Headset, Send, Trash2 } from "lucide-react";
import { ChatImagePicker } from "@/components/domain/chat-image-picker";
import { ServiceMessageBubble } from "@/components/domain/service-chat";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Textarea } from "@/components/ui/textarea";
import { useServiceConversationQuery } from "@/hooks/queries";
import { getErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { queryKeys } from "@/lib/query-keys";
import { customerService } from "@/lib/services";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/toast";
import type {
  ServiceContextRequest,
  ServiceConversationDetail,
  ServiceMessageRequest,
} from "@/types/api";

interface CustomerServiceThreadProps {
  context?: ServiceContextRequest | null;
  className?: string;
  padded?: boolean;
  autoFocus?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  showScrollControls?: boolean;
  allowClear?: boolean;
}

export function CustomerServiceThread({
  context,
  className,
  padded = false,
  autoFocus = false,
  emptyTitle = "有什么可以帮您？",
  emptyDescription = "发送商品或订单信息后，在这里描述您的问题即可。",
  showScrollControls = false,
  allowClear = false,
}: CustomerServiceThreadProps) {
  const userId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [contextSettled, setContextSettled] = useState(!context);
  const [contextError, setContextError] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [scrollState, setScrollState] = useState({
    canScroll: false,
    atTop: true,
    atBottom: true,
  });
  const handledContextRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const conversationQuery = useServiceConversationQuery(contextSettled);
  const conversation = conversationQuery.data;
  const messages = conversation?.messages ?? [];

  const contextMutation = useMutation({
    mutationFn: customerService.sendContext,
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.serviceConversation(userId), data);
      setContextSettled(true);
      setContextError(null);
    },
    onError: (error) => {
      setContextSettled(true);
      setContextError(getErrorMessage(error));
    },
  });

  const sendMutation = useMutation({
    mutationFn: (body: ServiceMessageRequest) => customerService.sendMessage(body),
    onSuccess: (data: ServiceConversationDetail) => {
      queryClient.setQueryData(queryKeys.serviceConversation(userId), data);
      setInput("");
      setImageUrl("");
    },
    onError: (error) => toast.error("发送失败", getErrorMessage(error)),
  });

  const clearMutation = useMutation({
    mutationFn: customerService.clearConversation,
    onSuccess: (data: ServiceConversationDetail) => {
      queryClient.setQueryData(queryKeys.serviceConversation(userId), data);
      queryClient.invalidateQueries({ queryKey: queryKeys.staffServiceConversationRoot });
      setClearOpen(false);
      toast.success("对话记录已清除");
    },
    onError: (error) => toast.error("清除失败", getErrorMessage(error)),
  });

  const updateScrollState = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const maxScroll = element.scrollHeight - element.clientHeight;
    setScrollState({
      canScroll: maxScroll > 4,
      atTop: element.scrollTop <= 4,
      atBottom: maxScroll - element.scrollTop <= 4,
    });
  }, []);

  const scrollTo = (position: "top" | "bottom") => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTo({
      top: position === "top" ? 0 : element.scrollHeight,
      behavior: "smooth",
    });
  };

  const contextPending = !contextSettled || contextMutation.isPending;
  const loading = contextPending || conversationQuery.isLoading;
  const queryError = conversationQuery.isError;

  useEffect(() => {
    if (!context) {
      setContextSettled(true);
      return;
    }
    const key = JSON.stringify(context);
    if (handledContextRef.current === key) return;
    handledContextRef.current = key;
    setContextSettled(false);
    setContextError(null);
    contextMutation.mutate(context);
  }, [context, contextMutation]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element || messages.length === 0) return;
    element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
  }, [messages.length, sendMutation.isPending]);

  useEffect(() => {
    if (!conversationQuery.data) return;
    queryClient.setQueryData(queryKeys.serviceUnread, 0);
  }, [conversationQuery.data, conversationQuery.dataUpdatedAt, queryClient]);

  useEffect(() => {
    updateScrollState();
  }, [messages.length, loading, updateScrollState]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(element);
    return () => observer.disconnect();
  }, [updateScrollState]);

  useEffect(() => {
    if (!autoFocus) return;
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 80);
    return () => window.clearTimeout(timer);
  }, [autoFocus]);

  const submit = () => {
    const content = input.trim();
    if ((!content && !imageUrl) || sendMutation.isPending || contextPending || imageUploading) {
      return;
    }
    sendMutation.mutate({
      content: content || undefined,
      imageUrl: imageUrl || undefined,
    });
  };

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={updateScrollState}
          className={cn(
            "h-full space-y-4 overflow-y-auto",
            padded ? "px-4 py-4" : "pr-1",
          )}
        >
          {contextError ? (
            <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
              咨询信息发送失败：{contextError}，您仍可以直接留言。
            </p>
          ) : null}
          {loading ? (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              正在连接客服…
            </div>
          ) : queryError ? (
            <EmptyState
              bare
              icon={AlertCircle}
              title="客服会话加载失败"
              description={getErrorMessage(conversationQuery.error)}
              action={
                <Button size="sm" variant="outline" onClick={() => conversationQuery.refetch()}>
                  重新加载
                </Button>
              }
            />
          ) : messages.length === 0 ? (
            <EmptyState
              bare
              icon={Headset}
              title={emptyTitle}
              description={emptyDescription}
            />
          ) : (
            messages.map((message) => (
              <ServiceMessageBubble
                key={message.id}
                message={message}
                ownRole="CUSTOMER"
              />
            ))
          )}
        </div>

        {showScrollControls && scrollState.canScroll ? (
          <div className="pointer-events-none absolute bottom-3 right-3 z-10 flex flex-col gap-1.5">
            <Button
              variant="outline"
              size="icon-sm"
              className="pointer-events-auto rounded-full bg-card/95 shadow-sm backdrop-blur"
              aria-label="回到顶部"
              title="回到顶部"
              disabled={scrollState.atTop}
              onClick={() => scrollTo("top")}
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              className="pointer-events-auto rounded-full bg-card/95 shadow-sm backdrop-blur"
              aria-label="回到底部"
              title="回到底部"
              disabled={scrollState.atBottom}
              onClick={() => scrollTo("bottom")}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
          </div>
        ) : null}
      </div>

      <div className={cn("mt-3 border-t border-border/60 pt-3", padded && "px-4 pb-4")}>
        <div className="flex items-end gap-2">
          <Textarea
            ref={textareaRef}
            rows={2}
            value={input}
            maxLength={1000}
            placeholder="请输入您想咨询的问题，Enter 发送，Shift + Enter 换行"
            className="max-h-28 min-h-16 resize-none"
            disabled={contextPending}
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
            disabled={contextPending || sendMutation.isPending}
            onUploadingChange={setImageUploading}
          />
          <Button
            size="icon"
            aria-label="发送消息"
            disabled={
              (!input.trim() && !imageUrl) ||
              sendMutation.isPending ||
              contextPending ||
              imageUploading
            }
            onClick={submit}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <p className="text-[10px] text-muted-foreground">
            客服在线时间以店铺营业时间为准，非营业时间留言后会尽快回复。
          </p>
          {allowClear && messages.length > 0 ? (
            <Button
              variant="ghost"
              className="h-6 gap-1 px-1.5 text-[10px] font-normal text-muted-foreground hover:text-destructive"
              disabled={clearMutation.isPending}
              onClick={() => setClearOpen(true)}
            >
              <Trash2 className="h-3 w-3" />
              清除记录
            </Button>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="清除对话记录"
        description="将删除本会话中的全部消息，且无法恢复。正在接待的客服会被释放。"
        confirmText="清除"
        destructive
        loading={clearMutation.isPending}
        onConfirm={() => clearMutation.mutate()}
      />
    </div>
  );
}
