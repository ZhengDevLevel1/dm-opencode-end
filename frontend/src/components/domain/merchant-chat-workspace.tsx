import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Bot,
  Check,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { merchantAiService } from "@/lib/services";
import { queryKeys } from "@/lib/query-keys";
import { getErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { AI_ASSISTANT_LABELS } from "@/lib/ui-copy";
import { toast } from "@/stores/toast";
import { useAuthStore } from "@/stores/auth";
import { createDeltaBuffer, useChatRuntime } from "@/stores/chat-runtime";
import type {
  AiChatUsage,
  AiConversation,
  AiConversationMessage,
  MerchantProductDraft,
  ProductVO,
} from "@/types/api";
import {
  ChatOutlineNav,
  type ChatOutlineItem,
} from "@/components/domain/chat-outline-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import {
  DropdownItem,
  DropdownMenu,
  DropdownSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export interface MerchantChatMessage {
  id: string;
  messageId?: number;
  role: "user" | "assistant";
  content: string;
  suggestedQuestions?: string[];
  usage?: AiChatUsage;
  model?: string;
  degraded?: boolean;
  productDraft?: MerchantProductDraft;
  pending?: boolean;
  error?: string;
  startedAt?: number;
}

export interface MerchantChatActions {
  onDraftConfirmed: (messageId: number, product: ProductVO) => void;
  onDraftDiscarded: (messageId: number) => void;
}

interface MerchantChatWorkspaceProps {
  renderMessage: (message: MerchantChatMessage, actions: MerchantChatActions) => ReactNode;
}

interface ConversationGroup {
  label: string;
  items: AiConversation[];
}

const NEW_CHAT_KEY = "new";
const EMPTY_CHAT_MESSAGES: MerchantChatMessage[] = [];
const MERCHANT_PROMPTS = [
  "新建一个 199 元的春日郁金香花束，库存 20",
  "分析近 7 天销售趋势",
  "哪些商品需要补货？",
  "推荐权重应该怎么调？",
];

function chatStoreKey(conversationId: number) {
  return `conversation-${conversationId}`;
}

function createId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function toChatMessage(message: AiConversationMessage): MerchantChatMessage {
  return {
    id: `db-${message.id}`,
    messageId: message.id,
    role: message.role,
    content: message.content,
    suggestedQuestions: message.suggestedQuestions,
    usage: message.usage,
    model: message.model,
    degraded: message.degraded,
    productDraft: message.productDraft,
    pending: false,
    startedAt: Date.parse(message.createdAt) || Date.now(),
  };
}

function conversationTime(conversation: AiConversation) {
  const value = Date.parse(
    conversation.lastMessageAt ?? conversation.updatedAt ?? conversation.createdAt,
  );
  return Number.isFinite(value) ? value : 0;
}

function startOfDay(value: number) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function groupConversations(conversations: AiConversation[]): ConversationGroup[] {
  const pinned = conversations
    .filter((conversation) => conversation.pinned)
    .sort((left, right) => conversationTime(right) - conversationTime(left));
  const rest = conversations
    .filter((conversation) => !conversation.pinned)
    .sort((left, right) => conversationTime(right) - conversationTime(left));

  const today = startOfDay(Date.now());
  const buckets = new Map<string, AiConversation[]>();
  const day = 24 * 60 * 60 * 1000;

  rest.forEach((conversation) => {
    const value = conversationTime(conversation);
    const diff = Math.floor((today - startOfDay(value)) / day);
    let label: string;
    if (diff <= 0) {
      label = "今天";
    } else if (diff === 1) {
      label = "昨天";
    } else if (diff <= 7) {
      label = "过去 7 天";
    } else if (diff <= 30) {
      label = "过去 30 天";
    } else {
      const date = new Date(value);
      label = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    }
    const items = buckets.get(label) ?? [];
    items.push(conversation);
    buckets.set(label, items);
  });

  const groups: ConversationGroup[] = [];
  if (pinned.length > 0) {
    groups.push({ label: "置顶", items: pinned });
  }
  buckets.forEach((items, label) => groups.push({ label, items }));
  return groups;
}

export function MerchantChatWorkspace({ renderMessage }: MerchantChatWorkspaceProps) {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const {
    runtime,
    activeId,
    messageStores,
    streamingKeys,
    setActiveId,
    setMessageStores,
    setStreamingKeys,
  } = useChatRuntime<MerchantChatMessage>(`merchant:${user?.id ?? "guest"}`);
  const [input, setInput] = useState("");
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<number[] | null>(null);
  const [renameTarget, setRenameTarget] = useState<AiConversation | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [activeOutlineId, setActiveOutlineId] = useState<string | null>(null);
  const [promptNonce, setPromptNonce] = useState(0);
  const activeKey = activeId == null ? NEW_CHAT_KEY : chatStoreKey(activeId);
  const messages = messageStores[activeKey] ?? EMPTY_CHAT_MESSAGES;
  const sending = streamingKeys.has(activeKey);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messageRefs = useRef(new Map<string, HTMLDivElement>());
  const messageRefCallbacks = useRef(new Map<string, (node: HTMLDivElement | null) => void>());
  const scrollStateRef = useRef({ key: "", count: 0, contentLength: 0 });

  const getMessageRef = (id: string) => {
    let callback = messageRefCallbacks.current.get(id);
    if (!callback) {
      callback = (node) => {
        if (node) {
          messageRefs.current.set(id, node);
        } else {
          messageRefs.current.delete(id);
        }
      };
      messageRefCallbacks.current.set(id, callback);
    }
    return callback;
  };

  const conversationsQuery = useQuery({
    queryKey: queryKeys.merchantAiConversations,
    queryFn: merchantAiService.conversations,
    staleTime: 15_000,
  });

  const promptTagsQuery = useQuery({
    queryKey: queryKeys.merchantAiPromptTags,
    queryFn: merchantAiService.promptTags,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const detailQuery = useQuery({
    queryKey: queryKeys.merchantAiConversation(activeId ?? 0),
    queryFn: () => merchantAiService.conversation(activeId as number),
    enabled:
      activeId != null && !streamingKeys.has(chatStoreKey(activeId)),
    staleTime: 10_000,
  });

  const conversations = useMemo(
    () => conversationsQuery.data ?? [],
    [conversationsQuery.data],
  );
  const groups = useMemo(() => groupConversations(conversations), [conversations]);
  const outlineItems = useMemo<ChatOutlineItem[]>(
    () =>
      messages
        .filter((message) => message.role === "user")
        .map((message) => ({ id: message.id, content: message.content })),
    [messages],
  );
  const outlineKey = useMemo(
    () => outlineItems.map((item) => item.id).join("|"),
    [outlineItems],
  );
  const outlineRef = useRef<ChatOutlineItem[]>(outlineItems);
  const newPrompts = useMemo(() => {
    void promptNonce;
    const configured = (promptTagsQuery.data ?? [])
      .map((tag) => tag.word)
      .filter(Boolean);
    return shuffle(configured.length > 0 ? configured : MERCHANT_PROMPTS).slice(0, 4);
  }, [promptNonce, promptTagsQuery.data]);
  const lastAssistantMessage = useMemo(
    () => [...messages].reverse().find((message) => message.role === "assistant"),
    [messages],
  );
  const followUpPrompts = lastAssistantMessage?.suggestedQuestions ?? [];
  const quickPrompts = followUpPrompts.length > 0 ? followUpPrompts : newPrompts;
  const canShufflePrompts = messages.length === 0;
  const showQuickPrompts =
    !sending && input.trim().length === 0 && quickPrompts.length > 0;

  useEffect(() => {
    outlineRef.current = outlineItems;
  }, [outlineItems]);

  useEffect(() => {
    const items = outlineRef.current;
    if (items.length === 0) {
      setActiveOutlineId(null);
      return;
    }
    setActiveOutlineId(items[items.length - 1].id);
  }, [outlineKey]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const items = outlineRef.current;
      if (items.length === 0) return;
      const containerTop = container.getBoundingClientRect().top;
      let current = items[0].id;
      for (const item of items) {
        const node = messageRefs.current.get(item.id);
        if (node && node.getBoundingClientRect().top - containerTop <= 64) {
          current = item.id;
        }
      }
      setActiveOutlineId(current);
    };
    const onScroll = () => {
      if (frame !== 0) return;
      frame = window.requestAnimationFrame(update);
    };
    container.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", onScroll);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, []);

  useLayoutEffect(() => {
    if (activeId == null) return;
    const key = chatStoreKey(activeId);
    if (streamingKeys.has(key) || runtime.localKeys.has(key)) return;
    const detail = detailQuery.data;
    if (!detail || detail.conversation.id !== activeId) return;
    setMessageStores((previous) => ({
      ...previous,
      [key]: detail.messages.map(toChatMessage),
    }));
  }, [activeId, detailQuery.data, runtime.localKeys, setMessageStores, streamingKeys]);

  useEffect(() => {
    const last = messages[messages.length - 1];
    const contentLength = last?.content.length ?? 0;
    const previous = scrollStateRef.current;
    const conversationChanged = previous.key !== activeKey;
    const messageAdded = messages.length > previous.count;
    const contentChanged =
      !conversationChanged &&
      !messageAdded &&
      messages.length === previous.count &&
      contentLength !== previous.contentLength;
    scrollStateRef.current = {
      key: activeKey,
      count: messages.length,
      contentLength,
    };
    if (!conversationChanged && !messageAdded && !contentChanged) return;
    if (conversationChanged || messageAdded) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      return;
    }
    const container = scrollContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    } else {
      bottomRef.current?.scrollIntoView({ block: "end" });
    }
  }, [activeKey, messages]);

  const setActiveConversation = (id: number | null) => {
    runtime.activeIdRef.current = id;
    setActiveId(id);
  };

  const updateMessage = (
    key: string,
    id: string,
    updater: (message: MerchantChatMessage) => MerchantChatMessage,
  ) => {
    setMessageStores((previous) => {
      const current = previous[key];
      if (!current) return previous;
      let changed = false;
      const next = current.map((message) => {
        if (message.id !== id) return message;
        changed = true;
        return updater(message);
      });
      return changed ? { ...previous, [key]: next } : previous;
    });
  };

  const markStreaming = (key: string, active: boolean) => {
    setStreamingKeys((previous) => {
      if (active === previous.has(key)) return previous;
      const next = new Set(previous);
      if (active) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });
  };

  const cancelStream = (key: string) => {
    const controller = runtime.streams.get(key);
    if (!controller) return;
    runtime.streams.delete(key);
    controller.abort();
    markStreaming(key, false);
  };

  const invalidateConversations = (conversationId?: number) => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.merchantAiConversations,
    });
    if (conversationId != null) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.merchantAiConversation(conversationId),
      });
    }
  };

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || sending) return;
    const userMessage: MerchantChatMessage = {
      id: createId("user"),
      role: "user",
      content: text,
    };
    const assistantId = createId("assistant");
    const assistantMessage: MerchantChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      pending: true,
      startedAt: Date.now(),
    };
    const initialKey = activeKey;
    let streamKey = initialKey;
    setMessageStores((previous) => ({
      ...previous,
      [initialKey]: [
        ...(previous[initialKey] ?? []),
        userMessage,
        assistantMessage,
      ],
    }));
    runtime.localKeys.add(initialKey);
    setInput("");

    const controller = new AbortController();
    runtime.streams.set(initialKey, controller);
    markStreaming(initialKey, true);
    let conversationId = activeId;
    const deltaBuffer = createDeltaBuffer((delta) => {
      updateMessage(streamKey, assistantId, (message) => ({
        ...message,
        content: message.content + delta,
        pending: false,
      }));
    });
    try {
      if (conversationId == null) {
        const created = await merchantAiService.createConversation();
        conversationId = created.id;
        if (controller.signal.aborted) {
          throw new DOMException("已停止生成", "AbortError");
        }
        const createdKey = chatStoreKey(created.id);
        setMessageStores((previous) => {
          const current = previous[initialKey];
          if (!current) return previous;
          const next = { ...previous };
          delete next[initialKey];
          next[createdKey] = current;
          return next;
        });
        runtime.localKeys.delete(initialKey);
        runtime.localKeys.add(createdKey);
        const activeController = runtime.streams.get(initialKey);
        if (activeController) {
          runtime.streams.delete(initialKey);
          runtime.streams.set(createdKey, activeController);
        }
        setStreamingKeys((previous) => {
          if (!previous.has(initialKey)) return previous;
          const next = new Set(previous);
          next.delete(initialKey);
          next.add(createdKey);
          return next;
        });
        streamKey = createdKey;
        if (runtime.activeIdRef.current === null) {
          setActiveConversation(created.id);
        }
        void queryClient.invalidateQueries({
          queryKey: queryKeys.merchantAiConversations,
        });
      }
      await merchantAiService.chat(
        { message: text, conversationId },
        {
          onMeta: (meta) => {
            deltaBuffer.flush();
            updateMessage(streamKey, assistantId, (message) => ({
              ...message,
              degraded: Boolean(meta.degraded),
              model: meta.model,
              messageId: meta.messageId ?? message.messageId,
            }));
          },
          onDelta: (delta) => {
            deltaBuffer.push(delta);
          },
          onDraft: ({ messageId, draft }) => {
            deltaBuffer.flush();
            updateMessage(streamKey, assistantId, (message) => ({
              ...message,
              messageId,
              productDraft: draft,
            }));
          },
          onSuggestions: (questions) => {
            deltaBuffer.flush();
            updateMessage(streamKey, assistantId, (message) => ({
              ...message,
              suggestedQuestions: questions,
            }));
          },
          onUsage: (usage) => {
            deltaBuffer.flush();
            updateMessage(streamKey, assistantId, (message) => ({
              ...message,
              usage,
              model: usage.model ?? message.model,
            }));
          },
          onError: (message) => {
            deltaBuffer.flush();
            updateMessage(streamKey, assistantId, (current) => ({
              ...current,
              error: message,
              pending: false,
            }));
          },
          onDone: () => {
            deltaBuffer.flush();
            updateMessage(streamKey, assistantId, (message) => ({
              ...message,
              pending: false,
            }));
          },
        },
        controller.signal,
      );
      if (conversationId != null) {
        const completedId = conversationId;
        invalidateConversations(completedId);
        window.setTimeout(() => invalidateConversations(completedId), 1500);
      } else {
        invalidateConversations();
      }
    } catch (error) {
      deltaBuffer.flush();
      if (error instanceof DOMException && error.name === "AbortError") {
        updateMessage(streamKey, assistantId, (message) => ({
          ...message,
          pending: false,
          content: message.content || "已停止生成。",
        }));
        if (conversationId != null) invalidateConversations(conversationId);
      } else {
        updateMessage(streamKey, assistantId, (message) => ({
          ...message,
          pending: false,
          error: getErrorMessage(error),
        }));
      }
    } finally {
      deltaBuffer.flush();
      if (runtime.streams.get(streamKey) === controller) {
        runtime.streams.delete(streamKey);
      }
      if (!runtime.streams.has(streamKey)) {
        markStreaming(streamKey, false);
      }
    }
  };

  const stop = () => {
    cancelStream(activeKey);
  };

  const startNewChat = () => {
    if (activeId == null && sending) return;
    setActiveConversation(null);
    setInput("");
    setPromptNonce((value) => value + 1);
    setSelectionMode(false);
    setSelectedIds(new Set());
    setMessageStores((previous) => {
      if (!(NEW_CHAT_KEY in previous)) return previous;
      const next = { ...previous };
      delete next[NEW_CHAT_KEY];
      return next;
    });
    runtime.localKeys.delete(NEW_CHAT_KEY);
  };

  const applyPrompt = (prompt: string) => {
    setInput(prompt);
    window.requestAnimationFrame(() => {
      const node = textareaRef.current;
      if (!node) return;
      node.focus();
      node.setSelectionRange(prompt.length, prompt.length);
    });
  };

  const jumpToMessage = useCallback((id: string) => {
    setActiveOutlineId(id);
    const container = scrollContainerRef.current;
    const node = messageRefs.current.get(id);
    if (!container || !node) return;
    const top =
      node.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop -
      16;
    container.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, []);

  const selectConversation = (id: number) => {
    if (selectionMode) {
      toggleSelected(id);
      return;
    }
    if (id === activeId) {
      if (
        !runtime.localKeys.has(chatStoreKey(id)) &&
        detailQuery.data?.conversation.id !== id &&
        !detailQuery.isFetching
      ) {
        void detailQuery.refetch();
      }
      return;
    }
    const cached = queryClient.getQueryData<{
      conversation: AiConversation;
      messages: AiConversationMessage[];
    }>(queryKeys.merchantAiConversation(id));
    setActiveConversation(id);
    const key = chatStoreKey(id);
    setMessageStores((previous) => {
      if (previous[key]) return previous;
      if (!cached || cached.conversation.id !== id) return previous;
      return { ...previous, [key]: cached.messages.map(toChatMessage) };
    });
  };

  const toggleSelected = (id: number) => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const deleteMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      ids.forEach((id) => cancelStream(chatStoreKey(id)));
      return ids.length === 1
        ? merchantAiService.deleteConversation(ids[0])
        : merchantAiService.batchDeleteConversations(ids);
    },
    onSuccess: (_data, ids) => {
      const keys = new Set(ids.map(chatStoreKey));
      setMessageStores((previous) => {
        const next = { ...previous };
        keys.forEach((key) => delete next[key]);
        return next;
      });
      keys.forEach((key) => runtime.localKeys.delete(key));
      if (activeId != null && ids.includes(activeId)) {
        setActiveConversation(null);
      }
      setPendingDelete(null);
      setSelectionMode(false);
      setSelectedIds(new Set());
      invalidateConversations();
      toast.success(ids.length > 1 ? "已删除所选对话" : "对话已删除");
    },
    onError: (error) => toast.error("删除失败", getErrorMessage(error)),
  });

  const pinMutation = useMutation({
    mutationFn: ({ ids, pinned }: { ids: number[]; pinned: boolean }) =>
      merchantAiService.batchPinConversations(ids, pinned),
    onSuccess: (_data, { ids, pinned }) => {
      setSelectionMode(false);
      setSelectedIds(new Set());
      invalidateConversations();
      toast.success(pinned ? `已置顶 ${ids.length} 个对话` : "已取消置顶");
    },
    onError: (error) => toast.error("操作失败", getErrorMessage(error)),
  });

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: number; title: string }) =>
      merchantAiService.renameConversation(id, title),
    onSuccess: (_data, { id }) => {
      setRenameTarget(null);
      invalidateConversations(id);
      toast.success("对话已重命名");
    },
    onError: (error) => toast.error("重命名失败", getErrorMessage(error)),
  });

  const openRename = (conversation: AiConversation) => {
    setRenameTarget(conversation);
    setRenameTitle(conversation.title);
  };

  const submitRename = () => {
    if (!renameTarget) return;
    const title = renameTitle.trim();
    if (!title) {
      toast.error("标题不能为空");
      return;
    }
    renameMutation.mutate({ id: renameTarget.id, title });
  };

  const confirmDelete = () => {
    if (pendingDelete) deleteMutation.mutate(pendingDelete);
  };

  const batchDelete = () => {
    if (selectedIds.size > 0) setPendingDelete([...selectedIds]);
  };

  const batchPin = () => {
    if (selectedIds.size > 0) {
      pinMutation.mutate({ ids: [...selectedIds], pinned: true });
    }
  };

  const togglePin = (conversation: AiConversation) => {
    pinMutation.mutate({ ids: [conversation.id], pinned: !conversation.pinned });
  };

  const handleDraftConfirmed = useCallback((messageId: number, product: ProductVO) => {
    setMessageStores((previous) => {
      const current = previous[activeKey];
      if (!current) return previous;
      return {
        ...previous,
        [activeKey]: current.map((message) =>
          message.messageId === messageId && message.productDraft
            ? {
                ...message,
                productDraft: {
                  ...message.productDraft,
                  draftStatus: "CREATED",
                  productId: product.id,
                },
              }
            : message,
        ),
      };
    });
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminProductsRoot });
    if (activeId != null) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.merchantAiConversation(activeId),
      });
    }
  }, [activeId, activeKey, queryClient, setMessageStores]);

  const handleDraftDiscarded = useCallback((messageId: number) => {
    setMessageStores((previous) => {
      let changed = false;
      const next: typeof previous = { ...previous };
      for (const [key, list] of Object.entries(previous)) {
        if (!list.some((message) => message.messageId === messageId && message.productDraft)) {
          continue;
        }
        changed = true;
        next[key] = list.map((message) =>
          message.messageId === messageId && message.productDraft
            ? {
                ...message,
                productDraft: {
                  ...message.productDraft,
                  draftStatus: "DISCARDED",
                },
              }
            : message,
        );
      }
      return changed ? next : previous;
    });
    if (activeId != null) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchantAiConversation(activeId) });
    }
  }, [activeId, queryClient, setMessageStores]);

  const activeConversation =
    conversations.find((conversation) => conversation.id === activeId) ??
    (detailQuery.data?.conversation.id === activeId
      ? detailQuery.data.conversation
      : undefined);

  const conversationReady =
    activeId == null ||
    messageStores[activeKey] != null ||
    detailQuery.data?.conversation.id === activeId ||
    streamingKeys.has(activeKey);
  const conversationLoading =
    activeId != null && !conversationReady && !detailQuery.isError;
  const conversationLoadError =
    activeId != null &&
    !conversationReady &&
    detailQuery.isError &&
    !detailQuery.isFetching;

  return (
    <div className="grid min-h-0 gap-4 lg:h-[calc(100dvh-11rem)] lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="ui-card flex min-h-0 flex-col overflow-hidden lg:h-full">
        <div className="space-y-2 border-b border-border/60 p-3">
          <Button
            className="w-full justify-start"
            onClick={startNewChat}
            disabled={activeId == null && sending}
          >
            <Plus className="h-4 w-4" />
            新建对话
          </Button>
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
              历史对话
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectionMode((value) => !value);
                setSelectedIds(new Set());
              }}
              disabled={sending || conversations.length === 0}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40",
                selectionMode && "bg-accent text-foreground",
              )}
            >
              <ListChecks className="h-3.5 w-3.5" />
              多选
            </button>
          </div>
          {selectionMode ? (
            <div className="flex items-center justify-between gap-1 rounded-lg bg-muted/50 px-2 py-1.5">
              <span className="text-[11px] text-muted-foreground">
                已选 {selectedIds.size} 项
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-[11px]"
                  disabled={selectedIds.size === 0 || pinMutation.isPending}
                  onClick={batchPin}
                >
                  <Pin className="h-3 w-3" />
                  置顶
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-[11px] text-destructive hover:text-destructive"
                  disabled={selectedIds.size === 0 || deleteMutation.isPending}
                  onClick={batchDelete}
                >
                  <Trash2 className="h-3 w-3" />
                  删除
                </Button>
                <button
                  type="button"
                  aria-label="退出多选"
                  onClick={() => {
                    setSelectionMode(false);
                    setSelectedIds(new Set());
                  }}
                  className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {conversationsQuery.isLoading ? (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
              正在加载对话…
            </p>
          ) : conversationsQuery.isError ? (
            <p className="px-2 py-6 text-center text-xs text-destructive">
              {getErrorMessage(conversationsQuery.error)}
            </p>
          ) : groups.length === 0 ? (
            <div className="px-3 py-10 text-center text-xs text-muted-foreground">
              还没有历史对话，描述一个经营任务就会自动保存。
            </div>
          ) : (
            groups.map((group) => (
              <div key={group.label} className="mb-3">
                <p className="px-2 pb-1 text-[10px] font-medium tracking-wider text-muted-foreground/80">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((conversation) => {
                    const active =
                      !selectionMode && conversation.id === activeId;
                    const checked = selectedIds.has(conversation.id);
                    return (
                      <div
                        key={conversation.id}
                        onClick={(event) => {
                          if (selectionMode) return;
                          if (
                            (event.target as HTMLElement).closest(
                              "button, input, [role='menu']",
                            )
                          ) {
                            return;
                          }
                          selectConversation(conversation.id);
                        }}
                        className={cn(
                          "group flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors",
                          !selectionMode && "cursor-pointer",
                          active
                            ? "bg-primary/10 text-primary hover:bg-primary/10"
                            : "hover:bg-accent/70",
                          selectionMode && checked && "bg-primary/10",
                        )}
                      >
                        {selectionMode ? (
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            aria-label={`选择对话：${conversation.title}`}
                            onClick={() => toggleSelected(conversation.id)}
                            className={cn(
                              "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none",
                              checked
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-background hover:border-primary/60",
                            )}
                          >
                            {checked ? (
                              <Check className="h-2.5 w-2.5" strokeWidth={3} />
                            ) : null}
                          </button>
                        ) : (
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                            {conversation.pinned ? (
                              <Pin className="h-3 w-3 text-primary" />
                            ) : null}
                          </span>
                        )}
                        <button
                          type="button"
                          data-conversation-id={conversation.id}
                          onClick={() => selectConversation(conversation.id)}
                          className="min-w-0 flex-1 truncate text-left text-[13px]"
                          title={conversation.title}
                        >
                          {conversation.title || "新的对话"}
                        </button>
                        {!selectionMode ? (
                          <DropdownMenu
                            trigger={<MoreHorizontal className="h-4 w-4" />}
                            triggerLabel={`对话操作：${conversation.title}`}
                            contentClassName="min-w-40"
                          >
                            <DropdownItem
                              disabled={sending || pinMutation.isPending}
                              onClick={() => togglePin(conversation)}
                            >
                              {conversation.pinned ? (
                                <PinOff className="h-3.5 w-3.5" />
                              ) : (
                                <Pin className="h-3.5 w-3.5" />
                              )}
                              {conversation.pinned ? "取消置顶" : "置顶"}
                            </DropdownItem>
                            <DropdownItem
                              disabled={sending || renameMutation.isPending}
                              onClick={() => openRename(conversation)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              重命名
                            </DropdownItem>
                            <DropdownSeparator />
                            <DropdownItem
                              destructive
                              disabled={sending || deleteMutation.isPending}
                              onClick={() => setPendingDelete([conversation.id])}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              删除
                            </DropdownItem>
                          </DropdownMenu>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      <section className="ui-card flex min-h-[560px] flex-col overflow-hidden lg:h-full lg:min-h-0">
        <header className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3 md:px-6">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 truncate text-sm font-semibold">
              <Bot className="h-4 w-4 text-primary" />
              {activeConversation?.title || AI_ASSISTANT_LABELS.merchant}
            </h1>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              商品创建、经营数据与推荐建议，一站式经营协助
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Badge variant="outline" className="text-[10px]">
              管理员视图
            </Badge>
            {sending ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                生成中
              </span>
            ) : (
              <Badge variant="secondary" className="text-[10px]">
                经营数据已接入
              </Badge>
            )}
          </div>
        </header>

        <div className="relative min-h-0 flex-1 [container-type:size]">
          <div
            ref={scrollContainerRef}
            className={cn(
              "h-full overflow-y-auto px-4 py-5 md:pl-6",
              outlineItems.length > 0
                ? "md:pr-[calc(3.5rem_+_2px)]"
                : "md:pr-6",
            )}
          >
            {messages.length === 0 ? (
              conversationLoadError ? (
                <div className="flex h-full min-h-[380px] flex-col items-center justify-center gap-3 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                    <AlertCircle className="h-6 w-6" />
                  </span>
                  <div>
                    <p className="text-sm font-medium">对话加载失败</p>
                    <p className="mt-1 max-w-md text-xs text-muted-foreground">
                      {getErrorMessage(detailQuery.error)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void detailQuery.refetch()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    重新加载
                  </Button>
                </div>
              ) : conversationLoading ? (
                <div
                  className="flex h-full min-h-[380px] flex-col items-center justify-center gap-3 text-center"
                  aria-busy="true"
                >
                  <span className="h-7 w-7 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
                  <p className="text-xs text-muted-foreground">正在加载对话…</p>
                </div>
              ) : (
                <div className="flex h-full min-h-[380px] flex-col items-center justify-center text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Sparkles className="h-6 w-6" />
                  </span>
                  <h2 className="mt-4 text-xl font-semibold tracking-tight">
                    今天想处理什么经营任务？
                  </h2>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                    可以直接描述要创建的商品，也可以询问销售、库存、履约和推荐效果。信息不全时我会继续追问。
                  </p>
                  <p className="mt-4 text-[11px] text-muted-foreground/80">
                    从下方快捷提问开始，或直接输入你的需求。
                  </p>
                </div>
              )
            ) : (
              <div className="space-y-5">
                {messages.map((message) => (
                  <div key={message.id} ref={getMessageRef(message.id)}>
                    {renderMessage(message, {
                      onDraftConfirmed: handleDraftConfirmed,
                      onDraftDiscarded: handleDraftDiscarded,
                    })}
                  </div>
                ))}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <ChatOutlineNav
            items={outlineItems}
            activeId={activeOutlineId}
            onSelect={jumpToMessage}
          />
        </div>

        <div className="border-t border-border/60 bg-card/95 px-4 py-4 md:px-6">
          <div
            className={cn(
              "grid transition-all duration-300 ease-[var(--ease-out-soft)]",
              showQuickPrompts
                ? "grid-rows-[1fr] opacity-100"
                : "pointer-events-none grid-rows-[0fr] opacity-0",
            )}
            aria-hidden={!showQuickPrompts}
            inert={!showQuickPrompts}
          >
            <div className="overflow-hidden">
              <div className="mb-2 flex items-start gap-2">
                <span className="mt-1.5 shrink-0 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  快捷提问
                </span>
                <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => applyPrompt(prompt)}
                      className="max-w-full truncate rounded-full border border-border/70 bg-card px-3 py-1.5 text-left text-[11px] leading-relaxed text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                      title={prompt}
                    >
                      {prompt}
                    </button>
                  ))}
                  {canShufflePrompts ? (
                    <button
                      type="button"
                      onClick={() => setPromptNonce((value) => value + 1)}
                      className="inline-flex items-center gap-1 rounded-full border border-dashed border-border/80 px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                      aria-label="换一换"
                      title="换一换"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      换一换
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
          >
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  void send(input);
                }
              }}
              rows={2}
              maxLength={500}
              placeholder="描述要创建的商品，或询问经营数据…"
              className="min-h-[52px] resize-none text-sm"
              aria-label={`向${AI_ASSISTANT_LABELS.merchant}提问`}
            />
            {sending ? (
              <Button type="button" variant="outline" onClick={stop} className="h-[52px]">
                <Square className="h-4 w-4" />
                停止
              </Button>
            ) : (
              <Button type="submit" disabled={!input.trim()} className="h-[52px]">
                <Send className="h-4 w-4" />
                发送
              </Button>
            )}
          </form>
          <p className="mt-2 text-[10px] text-muted-foreground">
            Enter 发送，Shift + Enter 换行。商品价格、库存等关键信息请以确认卡为准。
          </p>
        </div>
      </section>

      <ConfirmDialog
        open={pendingDelete != null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={pendingDelete && pendingDelete.length > 1 ? "删除所选对话" : "删除对话"}
        description={
          pendingDelete && pendingDelete.length > 1
            ? `将永久删除选中的 ${pendingDelete.length} 个对话及全部消息，删除后无法恢复。`
            : "将永久删除该对话及全部消息，删除后无法恢复。"
        }
        confirmText="删除"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
      />

      <Dialog
        open={renameTarget != null}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null);
        }}
        title="重命名对话"
        description="标题会显示在左侧历史对话中。"
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setRenameTarget(null)}
              disabled={renameMutation.isPending}
            >
              取消
            </Button>
            <Button
              onClick={submitRename}
              loading={renameMutation.isPending}
              disabled={!renameTitle.trim()}
              data-autofocus
            >
              保存
            </Button>
          </>
        }
      >
        <Input
          value={renameTitle}
          onChange={(event) => setRenameTitle(event.target.value)}
          maxLength={60}
          placeholder="输入对话标题"
          aria-label="对话标题"
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              submitRename();
            }
          }}
        />
      </Dialog>
    </div>
  );
}
