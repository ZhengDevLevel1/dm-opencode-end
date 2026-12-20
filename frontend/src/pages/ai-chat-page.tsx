import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  Copy,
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
import { aiService, staffAiService } from "@/lib/services";
import { getErrorMessage } from "@/lib/api-client";
import { AI_ASSISTANT_LABELS } from "@/lib/ui-copy";
import { formatAiCost } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/cn";
import { toast } from "@/stores/toast";
import { useAuthStore } from "@/stores/auth";
import { useStaffMenuAccess } from "@/hooks/use-staff-menu";
import { createDeltaBuffer, useChatRuntime } from "@/stores/chat-runtime";
import type {
  AiChatCitation,
  AiChatProduct,
  AiChatUsage,
  AiConversation,
  AiConversationDetail,
  AiConversationMessage,
  AiPromptTagBundle,
} from "@/types/api";
import { ChatOutlineNav, type ChatOutlineItem } from "@/components/domain/chat-outline-nav";
import { MarkdownMessage } from "@/components/domain/markdown-message";
import { ProductImage } from "@/components/domain/product-image";
import { Price } from "@/components/domain/price";
import { StemLoader } from "@/components/domain/stem-loader";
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

const DEFAULT_PROMPTS = [
  "送女朋友纪念日，预算 200 元，推荐什么花？",
  "妈妈生日想送一束温柔一点的花？",
  "办公室桌面适合养什么绿植？",
  "玫瑰收到后怎么养护才能开得更久？",
];

interface EmptyStateIntro {
  title: string;
  description: string;
}

const EMPTY_STATE_INTROS: EmptyStateIntro[] = [
  {
    title: "今天想挑什么花？",
    description:
      "告诉我收花人、场合和预算，我会结合真实在售花礼、花语和养护知识帮你挑选。",
  },
  {
    title: "想为谁送上一束心意？",
    description:
      "说说是送恋人、家人还是朋友，再告诉我预算和场合，我来帮你挑到合适的花。",
  },
  {
    title: "不知道送什么花？",
    description:
      "把收花人、想表达的心意和预算告诉我，我从真实在售的花礼里帮你选一束。",
  },
  {
    title: "想找一束刚刚好的花？",
    description:
      "告诉我送给谁、什么时候送、预算多少，我会兼顾花语、配色和养护给出建议。",
  },
  {
    title: "让花替你说话吧。",
    description:
      "说说收花人和想传达的情感，我会结合真实花材、花语与养护知识为你搭配。",
  },
  {
    title: "今天想用花表达什么？",
    description:
      "无论是生日、纪念日还是日常惊喜，告诉我对象和预算，我来帮你选花。",
  },
  {
    title: "从一束花开始心意。",
    description:
      "告诉我收花人、场合和预算，我会推荐正在售卖的花礼，并附上花语和养护小贴士。",
  },
  {
    title: "需要一束花，但还没头绪？",
    description:
      "把收花人、预算和想营造的氛围告诉我，我会从在售花礼中挑出几款给你参考。",
  },
  {
    title: "想送花，却不知道从哪挑？",
    description:
      "告诉我送给谁、什么场合、预算多少，我会结合真实在售花礼与花语帮你缩小选择。",
  },
  {
    title: "一束花的灵感，从这里开始。",
    description:
      "说说收花人和使用场景，再定一个预算，我来帮你找到合适的花礼。",
  },
];

function pickEmptyStateIntro(intros: EmptyStateIntro[], previous?: number) {
  if (intros.length <= 1) return 0;
  if (previous == null) {
    return Math.floor(Math.random() * intros.length);
  }
  const next = Math.floor(Math.random() * (intros.length - 1));
  return next >= previous ? next + 1 : next;
}

const NEW_CHAT_KEY = "new";
const EMPTY_CHAT_MESSAGES: ChatMessage[] = [];

function chatStoreKey(conversationId: number) {
  return `conversation:${conversationId}`;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  products?: AiChatProduct[];
  citations?: AiChatCitation[];
  suggestedQuestions?: string[];
  usage?: AiChatUsage;
  model?: string;
  degraded?: boolean;
  error?: string;
  pending?: boolean;
  startedAt?: number;
  status?: string;
}

interface PromptCandidate {
  text: string;
  group: "scene" | "audience" | "need" | "fallback";
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function nthWeekdayOfMonth(year: number, month: number, weekday: number, nth: number) {
  const first = new Date(year, month, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  return new Date(year, month, 1 + offset + (nth - 1) * 7);
}

function upcomingFestival(now = new Date()): string | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const events: Array<{ label: string; date: Date }> = [];
  for (const year of [today.getFullYear(), today.getFullYear() + 1]) {
    events.push(
      { label: "情人节", date: new Date(year, 1, 14) },
      { label: "母亲节", date: nthWeekdayOfMonth(year, 4, 0, 2) },
      { label: "520", date: new Date(year, 4, 20) },
      { label: "教师节", date: new Date(year, 8, 10) },
      { label: "国庆节", date: new Date(year, 9, 1) },
      { label: "圣诞节", date: new Date(year, 11, 25) },
    );
  }
  for (const event of events) {
    const diff = Math.round(
      (event.date.getTime() - today.getTime()) / (24 * 60 * 60 * 1000),
    );
    if (diff >= 0 && diff <= 7) {
      return event.label;
    }
  }
  return null;
}

function buildPromptCandidates(bundle?: AiPromptTagBundle): PromptCandidate[] {
  const festival = upcomingFestival();
  const scenes = [...(festival ? [festival] : []), ...(bundle?.scenes ?? [])];
  const audiences = bundle?.audiences ?? [];
  const needs = bundle?.needs ?? [];
  const candidates: PromptCandidate[] = [];
  scenes.forEach((scene) => {
    candidates.push({ text: `${scene}送什么花比较合适？`, group: "scene" });
    candidates.push({ text: `${scene}花束怎么搭配更有氛围？`, group: "scene" });
  });
  audiences.forEach((audience) => {
    candidates.push({ text: `${audience}，推荐什么花？`, group: "audience" });
    candidates.push({ text: `${audience}预算 200 元怎么搭配？`, group: "audience" });
  });
  needs.forEach((need) => {
    candidates.push({ text: `想要${need}的花，有什么推荐？`, group: "need" });
    candidates.push({ text: `预算 200 元，${need}怎么选？`, group: "need" });
  });
  return candidates;
}

function pickPromptTexts(candidates: PromptCandidate[]): string[] {
  const unique = new Map<string, PromptCandidate>();
  candidates.forEach((candidate) => unique.set(candidate.text, candidate));
  if (unique.size < 4) {
    return DEFAULT_PROMPTS;
  }
  const selected: string[] = [];
  const take = (group: PromptCandidate["group"], limit: number) => {
    let taken = 0;
    const pool = shuffle([...unique.values()].filter((item) => item.group === group));
    for (const item of pool) {
      if (selected.length >= 4 || taken >= limit) break;
      if (selected.includes(item.text)) continue;
      selected.push(item.text);
      taken += 1;
    }
  };
  take("scene", 2);
  take("audience", 1);
  take("need", 1);
  if (selected.length < 4) {
    const rest = shuffle([...unique.values()]);
    for (const item of rest) {
      if (selected.length >= 4) break;
      if (!selected.includes(item.text)) selected.push(item.text);
    }
  }
  return selected;
}

function buildNewPrompts(bundle?: AiPromptTagBundle): string[] {
  const prompts = pickPromptTexts(buildPromptCandidates(bundle));
  return prompts.length >= 4 ? prompts.slice(0, 4) : DEFAULT_PROMPTS;
}

const FULFILLMENT_PROMPTS = [
  "玫瑰到店后怎么养护才能开得更久？",
  "花束打包时怎么避免压花和变形？",
  "配送途中花材脱水了怎么补救？",
  "订单临近配送时间还没做好，怎么安排？",
];

const FULFILLMENT_INTROS: EmptyStateIntro[] = [
  {
    title: "今天履约顺利吗？",
    description:
      "花材养护、制作打包、配送异常，我会结合履约知识库帮你处理。",
  },
  {
    title: "有需要处理的履约问题？",
    description:
      "告诉我花材状态、订单节点或配送情况，我会给出具体可执行的处理建议。",
  },
  {
    title: "从花材到送达，都可以问我。",
    description:
      "养护、修剪、包装、配送、售后异常，我会按门店履约流程帮你梳理。",
  },
  {
    title: "需要一份履约处理方案？",
    description:
      "描述当前订单和遇到的问题，我会结合知识库给出处理步骤和注意事项。",
  },
];

type ChatService = Pick<
  typeof aiService,
  | "conversations"
  | "createConversation"
  | "conversation"
  | "renameConversation"
  | "deleteConversation"
  | "batchDeleteConversations"
  | "batchPinConversations"
  | "chat"
>;

interface AiChatVariant {
  id: string;
  service: ChatService;
  conversationsKey: readonly unknown[];
  conversationKey: (id: number) => readonly unknown[];
  promptTagsKey: readonly unknown[];
  promptTags?: () => Promise<AiPromptTagBundle>;
  buildPrompts: (bundle?: AiPromptTagBundle) => string[];
  emptyStateIntros: EmptyStateIntro[];
  title: string;
  subtitle: string;
  emptyHint: string;
  placeholder: string;
  disclaimer: string;
  scene: string;
  showProductCards: boolean;
  showCitations: boolean;
}

const SHOP_CHAT_VARIANT: AiChatVariant = {
  id: "shop",
  service: aiService,
  conversationsKey: queryKeys.aiConversations,
  conversationKey: queryKeys.aiConversation,
  promptTagsKey: queryKeys.aiPromptTags,
  promptTags: aiService.promptTags,
  buildPrompts: buildNewPrompts,
  emptyStateIntros: EMPTY_STATE_INTROS,
  title: AI_ASSISTANT_LABELS.shop,
  subtitle: "选花、搭配、养护，一站式花艺解答",
  emptyHint: "从下方快捷提问开始，或直接输入你的需求。",
  placeholder: "例如：送妈妈生日花束，预算 150 元，喜欢淡雅一点",
  disclaimer: "AI 推荐仅供挑选参考，库存与价格以商品详情页为准。",
  scene: "chat",
  showProductCards: true,
  showCitations: false,
};

const STAFF_CHAT_VARIANT: AiChatVariant = {
  id: "staff",
  service: staffAiService,
  conversationsKey: queryKeys.staffAiConversations,
  conversationKey: queryKeys.staffAiConversation,
  promptTagsKey: queryKeys.staffAiPromptTags,
  promptTags: staffAiService.promptTags,
  buildPrompts: (bundle) => {
    const configured = (bundle?.prompts ?? []).filter(Boolean);
    return shuffle(configured.length > 0 ? configured : FULFILLMENT_PROMPTS).slice(0, 4);
  },
  emptyStateIntros: FULFILLMENT_INTROS,
  title: AI_ASSISTANT_LABELS.fulfillment,
  subtitle: "花材养护、制作配送、异常处理，一站式履约解答",
  emptyHint: "从下方快捷提问开始，或直接输入履约问题。",
  placeholder: "例如：玫瑰到货后怎么养护？配送时怎么避免压花？",
  disclaimer: "AI 回答仅供履约参考，具体处理以门店流程和订单实际情况为准。",
  scene: "fulfillment",
  showProductCards: false,
  showCitations: true,
};

interface ConversationGroup {
  label: string;
  items: AiConversation[];
}

function createId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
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
    .sort((a, b) => conversationTime(b) - conversationTime(a));
  const rest = conversations
    .filter((conversation) => !conversation.pinned)
    .sort((a, b) => conversationTime(b) - conversationTime(a));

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

function toChatMessage(message: AiConversationMessage): ChatMessage {
  return {
    id: `db-${message.id}`,
    role: message.role,
    content: message.content,
    products: message.products,
    citations: message.citations,
    suggestedQuestions: message.suggestedQuestions,
    usage: message.usage,
    model: message.model,
    degraded: message.degraded,
    status: message.status,
  };
}

interface ChatCapabilities {
  canView: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canExecute: boolean;
}

const FULL_CHAT_CAPABILITIES: ChatCapabilities = {
  canView: true,
  canCreate: true,
  canUpdate: true,
  canDelete: true,
  canExecute: true,
};

export function AiChatPage() {
  return (
    <AiChatWorkspace variant={SHOP_CHAT_VARIANT} capabilities={FULL_CHAT_CAPABILITIES} />
  );
}

export function StaffAiChatPage() {
  const access = useStaffMenuAccess("staff.ai");
  return (
    <AiChatWorkspace
      variant={STAFF_CHAT_VARIANT}
      capabilities={{
        canView: access.canView,
        canCreate: access.can("CREATE"),
        canUpdate: access.can("UPDATE"),
        canDelete: access.can("DELETE"),
        canExecute: access.can("EXECUTE"),
      }}
    />
  );
}

function AiChatWorkspace({
  variant,
  capabilities,
}: {
  variant: AiChatVariant;
  capabilities: ChatCapabilities;
}) {
  const { canView, canCreate, canUpdate, canDelete, canExecute } = capabilities;
  const service = variant.service;
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "ADMIN";
  const userKey = user?.id ?? "guest";
  const queryClient = useQueryClient();
  const {
    runtime,
    activeId,
    messageStores,
    streamingKeys,
    setActiveId,
    setMessageStores,
    setStreamingKeys,
  } = useChatRuntime<ChatMessage>(`${variant.id}:${userKey}`);
  const [input, setInput] = useState("");
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<number[] | null>(null);
  const [renameTarget, setRenameTarget] = useState<AiConversation | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [activeOutlineId, setActiveOutlineId] = useState<string | null>(null);
  const [promptNonce, setPromptNonce] = useState(0);
  const [emptyStateIntroIndex, setEmptyStateIntroIndex] = useState(() =>
    pickEmptyStateIntro(variant.emptyStateIntros),
  );
  const emptyStateIntro =
    variant.emptyStateIntros[emptyStateIntroIndex] ??
    variant.emptyStateIntros[0];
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

  const conversationDetailKey = (id: number) =>
    [...variant.conversationKey(id), userKey] as const;

  const conversationsQuery = useQuery({
    queryKey: [...variant.conversationsKey, userKey],
    queryFn: service.conversations,
    enabled: canView,
    staleTime: 15_000,
  });

  const promptTagsQuery = useQuery({
    queryKey: variant.promptTagsKey,
    queryFn: () => variant.promptTags?.() ?? Promise.resolve(undefined),
    enabled: canView && Boolean(variant.promptTags),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const detailQuery = useQuery({
    queryKey: conversationDetailKey(activeId ?? 0),
    queryFn: () => service.conversation(activeId as number),
    enabled:
      canView && activeId != null && !streamingKeys.has(chatStoreKey(activeId)),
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
    return variant.buildPrompts(promptTagsQuery.data);
  }, [variant, promptTagsQuery.data, promptNonce]);
  const lastAssistantMessage = useMemo(
    () => [...messages].reverse().find((message) => message.role === "assistant"),
    [messages],
  );
  const followUpPrompts = lastAssistantMessage?.suggestedQuestions ?? [];
  const quickPrompts = followUpPrompts.length > 0 ? followUpPrompts : newPrompts;
  const canShufflePrompts = messages.length === 0;
  const showQuickPrompts =
    canExecute && !sending && input.trim().length === 0 && quickPrompts.length > 0;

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
    updater: (message: ChatMessage) => ChatMessage,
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
    void queryClient.invalidateQueries({ queryKey: variant.conversationsKey });
    if (conversationId != null) {
      void queryClient.invalidateQueries({
        queryKey: variant.conversationKey(conversationId),
      });
    }
  };

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || sending || !canExecute) return;
    if (activeId == null && !canCreate) return;
    const userMessage: ChatMessage = {
      id: createId("user"),
      role: "user",
      content: text,
    };
    const assistantId = createId("assistant");
    const assistantMessage: ChatMessage = {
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
        const created = await service.createConversation();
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
        void queryClient.invalidateQueries({ queryKey: variant.conversationsKey });
      }
      await service.chat(
        { message: text, scene: variant.scene, conversationId },
        {
          onMeta: (meta) => {
            deltaBuffer.flush();
            updateMessage(streamKey, assistantId, (message) => ({
              ...message,
              degraded: Boolean(meta.degraded),
              model: meta.model,
            }));
          },
          onDelta: (delta) => {
            deltaBuffer.push(delta);
          },
          onProducts: (products) => {
            deltaBuffer.flush();
            updateMessage(streamKey, assistantId, (message) => ({
              ...message,
              products,
            }));
          },
          onCitations: (citations) => {
            deltaBuffer.flush();
            updateMessage(streamKey, assistantId, (message) => ({
              ...message,
              citations,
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
    if (!canCreate) return;
    if (activeId == null && sending) return;
    setActiveConversation(null);
    setInput("");
    setPromptNonce((value) => value + 1);
    setEmptyStateIntroIndex((previous) =>
      pickEmptyStateIntro(variant.emptyStateIntros, previous),
    );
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
    if (!canView) return;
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
    const cached = queryClient.getQueryData<AiConversationDetail>(
      conversationDetailKey(id),
    );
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
        ? service.deleteConversation(ids[0])
        : service.batchDeleteConversations(ids);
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
      service.batchPinConversations(ids, pinned),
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
      service.renameConversation(id, title),
    onSuccess: (_data, { id }) => {
      setRenameTarget(null);
      invalidateConversations(id);
      toast.success("对话已重命名");
    },
    onError: (error) => toast.error("重命名失败", getErrorMessage(error)),
  });

  const openRename = (conversation: AiConversation) => {
    if (!canUpdate) return;
    setRenameTarget(conversation);
    setRenameTitle(conversation.title);
  };

  const submitRename = () => {
    if (!renameTarget || !canUpdate) return;
    const title = renameTitle.trim();
    if (!title) {
      toast.error("标题不能为空");
      return;
    }
    renameMutation.mutate({ id: renameTarget.id, title });
  };

  const confirmDelete = () => {
    if (pendingDelete && canDelete) deleteMutation.mutate(pendingDelete);
  };

  const batchDelete = () => {
    if (canDelete && selectedIds.size > 0) setPendingDelete([...selectedIds]);
  };

  const batchPin = () => {
    if (canUpdate && selectedIds.size > 0) {
      pinMutation.mutate({ ids: [...selectedIds], pinned: true });
    }
  };

  const togglePin = (conversation: AiConversation) => {
    if (!canUpdate) return;
    pinMutation.mutate({ ids: [conversation.id], pinned: !conversation.pinned });
  };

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
    <div className="grid min-h-0 gap-4 lg:h-[calc(100dvh-7rem)] lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="ui-card flex min-h-0 flex-col overflow-hidden lg:h-full">
        <div className="space-y-2 border-b border-border/60 p-3">
          <Button
            className="w-full justify-start"
            onClick={startNewChat}
            disabled={!canCreate || (activeId == null && sending)}
            title={!canCreate ? "当前账号没有新建对话权限" : undefined}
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
                if (!canUpdate && !canDelete) return;
                setSelectionMode((value) => !value);
                setSelectedIds(new Set());
              }}
              disabled={
                sending ||
                conversations.length === 0 ||
                (!canUpdate && !canDelete)
              }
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
                  disabled={
                    !canUpdate || selectedIds.size === 0 || pinMutation.isPending
                  }
                  onClick={batchPin}
                >
                  <Pin className="h-3 w-3" />
                  置顶
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-[11px] text-destructive hover:text-destructive"
                  disabled={
                    !canDelete || selectedIds.size === 0 || deleteMutation.isPending
                  }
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
              还没有历史对话，问一个问题就会自动保存。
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
                        {!selectionMode && (canUpdate || canDelete) ? (
                          <DropdownMenu
                            trigger={<MoreHorizontal className="h-4 w-4" />}
                            triggerLabel={`对话操作：${conversation.title}`}
                            contentClassName="min-w-40"
                          >
                            {canUpdate ? (
                              <>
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
                              </>
                            ) : null}
                            {canUpdate && canDelete ? <DropdownSeparator /> : null}
                            {canDelete ? (
                              <DropdownItem
                                destructive
                                disabled={sending || deleteMutation.isPending}
                                onClick={() => setPendingDelete([conversation.id])}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                删除
                              </DropdownItem>
                            ) : null}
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
              {activeConversation?.title || variant.title}
            </h1>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {variant.subtitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {isAdmin ? (
              <Badge variant="outline" className="text-[10px]">
                管理员视图
              </Badge>
            ) : null}
            {sending ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                生成中
              </span>
            ) : null}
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
                    {emptyStateIntro.title}
                  </h2>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                    {emptyStateIntro.description}
                  </p>
                  <p className="mt-4 text-[11px] text-muted-foreground/80">
                    {variant.emptyHint}
                  </p>
                </div>
              )
            ) : (
              <div className="space-y-5">
                {messages.map((message) => (
                  <div key={message.id} ref={getMessageRef(message.id)}>
                    <MemoChatBubble
                      message={message}
                      showProductCards={variant.showProductCards}
                      showCitations={variant.showCitations || isAdmin}
                      showUsage={isAdmin}
                    />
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
              placeholder={canExecute ? variant.placeholder : "当前账号没有 AI 问答权限"}
              disabled={!canExecute}
              className="min-h-[52px] resize-none text-sm"
              aria-label={`向 ${variant.title} 提问`}
            />
            {sending ? (
              <Button type="button" variant="outline" onClick={stop} className="h-[52px]">
                <Square className="h-4 w-4" />
                停止
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={!canExecute || !input.trim() || (activeId == null && !canCreate)}
                title={!canExecute ? "当前账号没有 AI 问答权限" : undefined}
                className="h-[52px]"
              >
                <Send className="h-4 w-4" />
                发送
              </Button>
            )}
          </form>
          <p className="mt-2 text-[10px] text-muted-foreground">
            Enter 发送，Shift + Enter 换行
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground">
            {variant.disclaimer}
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

function ChatBubble({
  message,
  showProductCards,
  showCitations,
  showUsage,
}: {
  message: ChatMessage;
  showProductCards: boolean;
  showCitations: boolean;
  showUsage: boolean;
}) {
  if (message.role === "user") {
    return <UserBubble message={message} />;
  }

  return (
    <AssistantBubble
      message={message}
      showProductCards={showProductCards}
      showCitations={showCitations}
      showUsage={showUsage}
    />
  );
}

const MemoChatBubble = memo(ChatBubble);

function UserBubble({ message }: { message: ChatMessage }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      toast.success("已复制");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("复制失败", "请手动选择文本复制。");
    }
  };

  return (
    <div className="group flex justify-end">
      <div className="flex max-w-[85%] flex-col items-end">
        <div className="rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground">
          {message.content}
        </div>
        <div className="pointer-events-none mt-2 flex h-5 translate-y-0.5 items-center gap-2 pr-0.5 opacity-0 transition-all duration-300 ease-[var(--ease-out-soft)] group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100">
          <button
            type="button"
            onClick={() => void copy()}
            aria-label="复制这条消息"
            title="复制"
            className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}

function AssistantBubble({
  message,
  showProductCards,
  showCitations,
  showUsage,
}: {
  message: ChatMessage;
  showProductCards: boolean;
  showCitations: boolean;
  showUsage: boolean;
}) {
  const [showProducts, setShowProducts] = useState(false);
  const [copied, setCopied] = useState(false);
  const fallbackStartRef = useRef(Date.now());
  const waiting = Boolean(message.pending) && !message.content;
  const avatar = (
    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
      <Sparkles className="h-4 w-4" />
    </span>
  );

  const copy = async () => {
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      toast.success("已复制");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("复制失败", "请手动选择文本复制。");
    }
  };

  if (waiting) {
    return (
      <div className="flex items-start gap-2.5">
        {avatar}
        <div className="min-w-0 flex-1">
          <StemLoader startedAt={message.startedAt ?? fallbackStartRef.current} />
        </div>
      </div>
    );
  }

  return (
    <div className="group/assistant flex items-start gap-2.5">
      {avatar}
      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="rounded-2xl rounded-tl-md border border-border/60 bg-muted/35 px-4 py-3 text-sm leading-relaxed">
          {message.content ? (
            <MarkdownMessage content={message.content} />
          ) : (
            "已停止生成。"
          )}
          {message.pending && message.content ? (
            <span
              aria-hidden="true"
              className="mt-1.5 block h-1 w-6 animate-pulse rounded-full bg-primary/70"
            />
          ) : null}
        </div>

        {message.error ? (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/[0.05] px-3 py-2 text-xs text-destructive">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {message.error}
          </div>
        ) : null}

        {showProductCards && message.products && message.products.length > 0 ? (
          <div className="rounded-xl border border-border/60 bg-card">
            <button
              type="button"
              onClick={() => setShowProducts((value) => !value)}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
              aria-expanded={showProducts}
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                推荐商品 {message.products.length} 件
              </span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  showProducts && "rotate-180",
                )}
              />
            </button>
            {showProducts ? (
              <div className="grid gap-2 border-t border-border/60 p-2 sm:grid-cols-2">
                {message.products.slice(0, 6).map((product) => (
                  <Link
                    key={product.productId}
                    to={`/products/${product.productId}`}
                    className="group flex gap-3 rounded-xl border border-border/60 bg-card p-2.5 transition-colors hover:border-primary/40"
                  >
                    <ProductImage
                      alt={product.name}
                      seed={product.name}
                      className="h-20 w-20 shrink-0 rounded-lg"
                      iconClassName="h-7 w-7"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium group-hover:text-primary">
                        {product.name}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[10px] text-muted-foreground">
                        {product.reason || product.category}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <Price amount={product.price} size="sm" />
                        <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground transition-colors group-hover:text-primary" />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {showCitations && message.citations && message.citations.length > 0 ? (
          <details className="rounded-lg border border-border/60 bg-card px-3 py-2">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <BookOpen className="h-3.5 w-3.5" />
              参考知识库 {message.citations.length} 条
            </summary>
            <div className="mt-2 space-y-2">
              {message.citations.map((citation) => (
                <div
                  key={citation.documentId}
                  className="rounded-md bg-muted/40 px-2.5 py-2 text-[11px]"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium">{citation.title}</span>
                    <Badge variant="outline" className="text-[9px]">
                      {citation.category}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-3 text-muted-foreground">
                    {citation.snippet}
                  </p>
                </div>
              ))}
            </div>
          </details>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          {message.content ? (
            <button
              type="button"
              onClick={() => void copy()}
              aria-label="复制这条回复"
              title="复制"
              className="pointer-events-none flex h-5 w-5 shrink-0 translate-y-0.5 items-center justify-center rounded-md text-muted-foreground/70 opacity-0 transition-all duration-300 ease-[var(--ease-out-soft)] group-hover/assistant:pointer-events-auto group-hover/assistant:translate-y-0 group-hover/assistant:opacity-100 group-focus-within/assistant:pointer-events-auto group-focus-within/assistant:translate-y-0 group-focus-within/assistant:opacity-100 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </button>
          ) : null}
          {showUsage && message.degraded ? (
            <Badge variant="warning" className="text-[9px]">
              降级回答
            </Badge>
          ) : null}
          {!showUsage && message.degraded ? (
            <span className="text-[10px] text-muted-foreground">
              本次回答可能不完整，建议稍后重试。
            </span>
          ) : null}
          {message.status === "ABORTED" ? (
            <Badge variant="outline" className="text-[9px]">
              已停止
            </Badge>
          ) : null}
          {showUsage && message.usage && message.usage.totalTokens > 0 ? (
            <span className="text-[10px] text-muted-foreground">
              {message.usage.totalTokens} tokens ·{" "}
              {formatAiCost(message.usage.estimatedCost)}
            </span>
          ) : null}
          {showUsage && message.model ? (
            <span className="text-[10px] text-muted-foreground">{message.model}</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
