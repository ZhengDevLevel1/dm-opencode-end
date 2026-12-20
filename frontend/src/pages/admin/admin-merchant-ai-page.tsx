import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Ban,
  BarChart3,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Flower2,
  Gauge,
  History,
  Plus,
  Scale,
  Sparkles,
  Trash2,
  WandSparkles,
} from "lucide-react";
import { adminService, aiService, merchantAiService } from "@/lib/services";
import { queryKeys } from "@/lib/query-keys";
import { getErrorMessage } from "@/lib/api-client";
import { AI_ASSISTANT_LABELS } from "@/lib/ui-copy";
import { formatAiCost, formatCurrency, formatDateTime, formatPercent } from "@/lib/format";
import {
  joinLocalizedAdviceTexts,
  localizeAdviceText,
  localizeAdviceTexts,
} from "@/lib/advice-text";
import { cn } from "@/lib/cn";
import { PAGE_SIZE_OPTIONS } from "@/lib/page-size-options";
import { DEFAULT_CARE_GUIDE, DEFAULT_GIFT_ACCESSORIES } from "@/lib/product-defaults";
import { productImageLabel } from "@/lib/product-images";
import { useDict, useFlowerMaterialsQuery } from "@/hooks/queries";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/toast";
import type {
  AiWeightAdviceVO,
  MerchantProductDraft,
  ProductSaveRequest,
  ProductSpecSaveRequest,
  ProductStatus,
  ProductVO,
  RecommendationAdviceHistoryVO,
  RecommendationSceneWeightVO,
  SeasonSuitability,
} from "@/types/api";
import {
  MerchantChatWorkspace,
  type MerchantChatMessage,
} from "@/components/domain/merchant-chat-workspace";
import { MarkdownMessage } from "@/components/domain/markdown-message";
import { MultiImageUpload } from "@/components/domain/multi-image-upload";
import { StemLoader } from "@/components/domain/stem-loader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { DateRangeFilter } from "@/components/ui/date-range-filter";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import { Progress } from "@/components/ui/progress";
import { RefreshButton } from "@/components/ui/refresh-button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TagPicker } from "@/components/ui/tag-picker";
import { Textarea } from "@/components/ui/textarea";

const SEASON_OPTIONS: Array<{ value: SeasonSuitability; label: string }> = [
  { value: "SPRING", label: "春季" },
  { value: "SUMMER", label: "夏季" },
  { value: "AUTUMN", label: "秋季" },
  { value: "WINTER", label: "冬季" },
  { value: "ALL", label: "四季" },
];

const PRODUCT_STATUS_OPTIONS: Array<{ value: ProductStatus; label: string }> = [
  { value: "ON_SALE", label: "上架" },
  { value: "OFF_SHELF", label: "下架" },
];

const WEIGHT_LABELS: Array<[string, string]> = [
  ["content", "内容相似度"],
  ["popularity", "销量热度"],
  ["festival", "节日季节"],
  ["rating", "评分表现"],
];

const DATA_QUALITY_LABELS: Record<string, string> = {
  HIGH: "数据充足",
  MEDIUM: "数据一般",
  LOW: "数据偏少",
};

const HISTORY_PAGE_SIZE = 8;
const ADVICE_DRAFT_STORAGE_VERSION = 1;
const ADVICE_HISTORY_CHART_KEY = "flower.merchant-advice.history-chart";

function qualityVariant(quality?: string) {
  if (quality === "HIGH") return "success" as const;
  if (quality === "MEDIUM") return "warning" as const;
  return "destructive" as const;
}

function adviceDraftStorageKey(userId?: number) {
  return `flower.merchant-advice.draft.${userId ?? "guest"}`;
}

interface AdviceDraftSnapshot {
  result: AiWeightAdviceVO;
  weights: Record<string, number>;
}

function readAdviceDraft(key: string): AdviceDraftSnapshot | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as
      | { version?: number; result?: AiWeightAdviceVO; weights?: Record<string, number> }
      | null;
    if (
      !parsed ||
      parsed.version !== ADVICE_DRAFT_STORAGE_VERSION ||
      !parsed.result ||
      !parsed.weights
    ) {
      return null;
    }
    return { result: parsed.result, weights: parsed.weights };
  } catch {
    return null;
  }
}

function readHistoryChartPreference() {
  try {
    const raw = window.localStorage.getItem(ADVICE_HISTORY_CHART_KEY);
    return raw == null ? true : raw === "1";
  } catch {
    return true;
  }
}

function AdviceMetric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-md border border-border/50 bg-muted/30 px-2.5 py-2">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xs font-semibold tabular">{value}</p>
      {hint ? <p className="mt-0.5 text-[9px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function AdviceWeightCard({
  label,
  current,
  suggested,
  editable = false,
  onChange,
}: {
  label: string;
  current: number;
  suggested: number;
  editable?: boolean;
  onChange?: (value: string) => void;
}) {
  return (
    <div className="rounded-lg border border-border/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium">{label}</span>
        <span className="text-[11px] text-muted-foreground tabular">
          当前 {formatPercent(current)} → 建议 {formatPercent(suggested)}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="w-8 shrink-0 text-[9px] text-muted-foreground">当前</span>
        <Progress value={current * 100} className="flex-1" />
        <span className="w-10 shrink-0 text-right text-[10px] text-muted-foreground tabular">
          {current.toFixed(3)}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="w-8 shrink-0 text-[9px] text-muted-foreground">建议</span>
        <Progress value={suggested * 100} className="flex-1" />
        {editable ? (
          <Input
            aria-label={`${label}建议权重`}
            type="number"
            min={0}
            max={1}
            step={0.01}
            value={suggested}
            onChange={(event) => onChange?.(event.target.value)}
            className="h-8 w-20 shrink-0 text-xs"
          />
        ) : (
          <span className="flex h-8 w-20 shrink-0 items-center justify-center rounded-md border border-border bg-card text-xs tabular">
            {suggested.toFixed(3)}
          </span>
        )}
      </div>
    </div>
  );
}

export function AdminMerchantAiPage() {
  const [tab, setTab] = useState("chat");

  return (
    <div className="space-y-3">
      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold tracking-tight">{AI_ASSISTANT_LABELS.merchant}</h1>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              用自然语言创建商品、询问经营数据；推荐权重调参在独立页签中完成。
            </p>
          </div>
          <TabsList>
            <TabsTrigger value="chat">
              <span className="inline-flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5" />
                {AI_ASSISTANT_LABELS.merchant}
              </span>
            </TabsTrigger>
            <TabsTrigger value="advice">
              <span className="inline-flex items-center gap-1.5">
                <WandSparkles className="h-3.5 w-3.5" />
                推荐调参
              </span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="chat" className="mt-3">
          <ChatSection />
        </TabsContent>
        <TabsContent value="advice" className="mt-3">
          <AdviceSection />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ChatSection() {
  return (
    <MerchantChatWorkspace
      renderMessage={(message, actions) => (
        <MemoChatBubble
          message={message}
          onDraftConfirmed={actions.onDraftConfirmed}
          onDraftDiscarded={actions.onDraftDiscarded}
        />
      )}
    />
  );
}

function ChatBubble({
  message,
  onDraftConfirmed,
  onDraftDiscarded,
}: {
  message: MerchantChatMessage;
  onDraftConfirmed: (messageId: number, product: ProductVO) => void;
  onDraftDiscarded: (messageId: number) => void;
}) {
  if (message.role === "user") {
    return <UserBubble message={message} />;
  }

  return (
    <AssistantBubble
      message={message}
      onDraftConfirmed={onDraftConfirmed}
      onDraftDiscarded={onDraftDiscarded}
    />
  );
}

const MemoChatBubble = memo(ChatBubble);

function UserBubble({ message }: { message: MerchantChatMessage }) {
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
        <div className="rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground whitespace-pre-wrap">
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
  onDraftConfirmed,
  onDraftDiscarded,
}: {
  message: MerchantChatMessage;
  onDraftConfirmed: (messageId: number, product: ProductVO) => void;
  onDraftDiscarded: (messageId: number) => void;
}) {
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

        {message.productDraft && message.messageId ? (
          <ProductDraftCard
            key={message.messageId}
            messageId={message.messageId}
            draft={message.productDraft}
            onConfirmed={(product) =>
              onDraftConfirmed(message.messageId as number, product)
            }
            onDiscarded={() => onDraftDiscarded(message.messageId as number)}
          />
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
          {message.degraded ? (
            <Badge variant="warning" className="text-[9px]">
              降级回答
            </Badge>
          ) : null}
          {message.usage && message.usage.totalTokens > 0 ? (
            <span className="text-[10px] text-muted-foreground">
              {message.usage.totalTokens} tokens ·{" "}
              {formatAiCost(message.usage.estimatedCost)}
            </span>
          ) : null}
          {message.model ? (
            <span className="text-[10px] text-muted-foreground">{message.model}</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

interface DraftSpec {
  key: string;
  name: string;
  description: string;
  price: string;
  originalPrice: string;
  flowers: Record<number, string>;
}

interface DraftForm {
  name: string;
  category: string;
  flowerMeaning: string;
  occasionTags: string;
  festivalTags: string;
  price: string;
  originalPrice: string;
  stock: string;
  imageUrls: string[];
  description: string;
  giftAccessories: string;
  careGuide: string;
  seasonSuitability: SeasonSuitability;
  productStatus: ProductStatus;
  materialIds: number[];
  specs: DraftSpec[];
}

function createSpec(key?: string): DraftSpec {
  return {
    key: key ?? `spec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name: "",
    description: "",
    price: "",
    originalPrice: "",
    flowers: {},
  };
}

function toDraftForm(draft: MerchantProductDraft): DraftForm {
  return {
    name: draft.name ?? "",
    category: draft.category ?? "",
    flowerMeaning: draft.flowerMeaning ?? "",
    occasionTags: draft.occasionTags ?? "",
    festivalTags: draft.festivalTags ?? "",
    price: draft.price == null ? "" : String(draft.price),
    originalPrice: draft.originalPrice == null ? "" : String(draft.originalPrice),
    stock: draft.stock == null ? "" : String(draft.stock),
    imageUrls: draft.imageUrls?.length
      ? draft.imageUrls
      : draft.imageUrl
        ? [draft.imageUrl]
        : [],
    description: draft.description ?? "",
    giftAccessories: draft.giftAccessories?.trim() || DEFAULT_GIFT_ACCESSORIES,
    careGuide: draft.careGuide?.trim() || DEFAULT_CARE_GUIDE,
    seasonSuitability: draft.seasonSuitability ?? "ALL",
    productStatus: draft.productStatus ?? "ON_SALE",
    materialIds: draft.flowerMaterialIds ?? [],
    specs: (draft.specs ?? []).map((spec, index) => ({
      key: spec.id ? `draft-spec-${spec.id}` : `draft-spec-${index}`,
      name: spec.name ?? "",
      description: spec.description ?? "",
      price: spec.price == null ? "" : String(spec.price),
      originalPrice: spec.originalPrice == null ? "" : String(spec.originalPrice),
      flowers: Object.fromEntries(
        (spec.flowers ?? []).map((flower) => [
          flower.materialId,
          String(flower.quantity),
        ]),
      ),
    })),
  };
}

function ProductDraftCard({
  messageId,
  draft,
  onConfirmed,
  onDiscarded,
}: {
  messageId: number;
  draft: MerchantProductDraft;
  onConfirmed: (product: ProductVO) => void;
  onDiscarded: () => void;
}) {
  const dict = useDict();
  const flowerMaterials = useFlowerMaterialsQuery();
  const userId = useAuthStore((state) => state.user?.id);
  const storageKey = draftStorageKey(userId, messageId);
  const [form, setForm] = useState<DraftForm>(
    () => readStoredDraft(storageKey) ?? toDraftForm(draft),
  );
  const [createdProductId, setCreatedProductId] = useState<number | undefined>(draft.productId);
  const [discardOpen, setDiscardOpen] = useState(false);
  const created = draft.draftStatus === "CREATED" || createdProductId != null;
  const discarded = draft.draftStatus === "DISCARDED";

  useEffect(() => {
    if (discarded || created) {
      window.localStorage.removeItem(storageKey);
      return;
    }
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ version: DRAFT_STORAGE_VERSION, form }),
    );
  }, [created, discarded, form, storageKey]);

  useEffect(() => {
    const options = dict.data;
    if (!options) return;
    setForm((current) => ({
      ...current,
      category: options.categories.includes(current.category) ? current.category : "",
      flowerMeaning: filterDraftTags(
        current.flowerMeaning,
        options.flowerMeanings,
        options.tagMaxCounts.flowerMeanings,
      ),
      occasionTags: filterDraftTags(
        current.occasionTags,
        options.occasions,
        options.tagMaxCounts.occasions,
      ),
      festivalTags: filterDraftTags(
        current.festivalTags,
        options.festivals,
        options.tagMaxCounts.festivals,
      ),
    }));
  }, [dict.data]);

  const update = (patch: Partial<DraftForm>) => {
    setForm((current) => ({ ...current, ...patch }));
  };

  const confirm = useMutation({
    mutationFn: () => merchantAiService.confirmProduct(messageId, toRequest(form)),
    onSuccess: (product) => {
      setCreatedProductId(product.id);
      window.localStorage.removeItem(storageKey);
      toast.success("商品已创建", `「${product.name}」已写入商品库。`);
      onConfirmed(product);
    },
    onError: (error) => toast.error("创建商品失败", getErrorMessage(error)),
  });

  const discard = useMutation({
    mutationFn: () => merchantAiService.discardProductDraft(messageId),
    onSuccess: () => {
      setDiscardOpen(false);
      window.localStorage.removeItem(storageKey);
      toast.success("已放弃草稿", "该草稿不会再带入后续对话。");
      onDiscarded();
    },
    onError: (error) => toast.error("放弃草稿失败", getErrorMessage(error)),
  });

  const materialOptions = flowerMaterials.data ?? [];
  const selectedMaterials = materialOptions.filter((material) =>
    form.materialIds.includes(material.id),
  );
  const meaningOptions = dict.data?.flowerMeanings ?? [];
  const occasionOptions = dict.data?.occasions ?? [];
  const festivalOptions = dict.data?.festivals ?? [];
  const categoryOptions = (dict.data?.categories ?? []).map((category) => ({
    value: category,
    label: category,
  }));

  const toggleMaterial = (materialId: number) => {
    const active = form.materialIds.includes(materialId);
    setForm((current) => {
      const materialIds = active
        ? current.materialIds.filter((id) => id !== materialId)
        : [...current.materialIds, materialId];
      return {
        ...current,
        materialIds,
        specs: active
          ? current.specs
          : current.specs.map((spec) => ({
              ...spec,
              flowers: {
                ...spec.flowers,
                [materialId]: spec.flowers[materialId] ?? "1",
              },
            })),
      };
    });
  };

  const addSpec = () => {
    const spec = createSpec();
    spec.flowers = Object.fromEntries(
      form.materialIds.map((materialId) => [materialId, "1"]),
    );
    setForm((current) => ({ ...current, specs: [...current.specs, spec] }));
  };

  const updateSpec = (index: number, patch: Partial<DraftSpec>) => {
    setForm((current) => ({
      ...current,
      specs: current.specs.map((spec, currentIndex) =>
        currentIndex === index ? { ...spec, ...patch } : spec,
      ),
    }));
  };

  const updateSpecFlower = (index: number, materialId: number, value: string) => {
    setForm((current) => ({
      ...current,
      specs: current.specs.map((spec, currentIndex) =>
        currentIndex === index
          ? { ...spec, flowers: { ...spec.flowers, [materialId]: value } }
          : spec,
      ),
    }));
  };

  const removeSpec = (index: number) => {
    setForm((current) => ({
      ...current,
      specs: current.specs.filter((_, currentIndex) => currentIndex !== index),
    }));
  };

  const specError = (() => {
    if (form.specs.length === 0) return "请至少添加一个规格后再确认。";
    for (const [index, spec] of form.specs.entries()) {
      if (!spec.name.trim()) return `请填写规格 ${index + 1} 的名称。`;
      if (spec.name.trim().length > 60) return `规格 ${index + 1} 的名称不能超过 60 个字。`;
      if (!(Number(spec.price) > 0)) return `规格 ${index + 1} 的售价必须大于 0。`;
      const originalPrice = Number(spec.originalPrice);
      if (!(spec.originalPrice.trim() && originalPrice > 0)) {
        return `规格 ${index + 1} 的划线价必须大于 0。`;
      }
      if (originalPrice < Number(spec.price)) {
        return `规格 ${index + 1} 的划线价不能低于售价。`;
      }
      for (const material of selectedMaterials) {
        const quantity = Number(spec.flowers[material.id]);
        if (!Number.isInteger(quantity) || quantity < 1) {
          return `规格 ${index + 1} 中「${material.name}」的枝数至少为 1。`;
        }
      }
    }
    return null;
  })();

  const price = Number(form.price);
  const stock = Number(form.stock);
  const canConfirm =
    form.name.trim().length > 0 &&
    form.category.trim().length > 0 &&
    Number.isFinite(price) &&
    price > 0 &&
    Number.isFinite(stock) &&
    stock >= 0 &&
    !specError;

  return (
    <div className="max-w-[540px] overflow-hidden rounded-xl border border-primary/25 bg-primary/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/15 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-primary" />
          <span className="text-xs font-semibold">商品确认卡</span>
        </div>
        <Badge variant={created ? "success" : discarded ? "secondary" : "warning"}>
          {created ? "已创建" : discarded ? "已放弃" : "待确认"}
        </Badge>
      </div>

      {created ? (
        <div className="space-y-2 px-3 py-4">
          <div className="flex items-start gap-2 rounded-lg border border-success/25 bg-success/[0.06] px-3 py-2.5 text-[11px] text-success">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              商品已创建，商品 ID 为 {createdProductId}。该确认卡不能重复提交。
            </span>
          </div>
          {createdProductId ? (
            <Button variant="outline" size="sm" asChild>
              <Link to={`/products/${createdProductId}/preview`}>
                查看商品
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          ) : null}
        </div>
      ) : discarded ? (
        <div className="space-y-2 px-3 py-4">
          <div className="flex items-start gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2.5 text-[11px] text-muted-foreground">
            <Ban className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              该草稿已放弃，不会带入后续对话或重复生成确认卡。如需创建商品，请重新描述需求。
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-3 px-3 py-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`draft-name-${messageId}`}>商品名称</Label>
              <Input
                id={`draft-name-${messageId}`}
                value={form.name}
                onChange={(event) => update({ name: event.target.value })}
                maxLength={100}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`draft-category-${messageId}`}>分类</Label>
              <CustomSelect
                id={`draft-category-${messageId}`}
                value={form.category}
                onChange={(value) => update({ category: value })}
                options={categoryOptions}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`draft-price-${messageId}`}>售价</Label>
              <Input
                id={`draft-price-${messageId}`}
                type="number"
                min={0.01}
                step={0.01}
                value={form.price}
                onChange={(event) => update({ price: event.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`draft-stock-${messageId}`}>库存</Label>
              <Input
                id={`draft-stock-${messageId}`}
                type="number"
                min={0}
                step={1}
                value={form.stock}
                onChange={(event) => update({ stock: event.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`draft-original-price-${messageId}`}>原价（可选）</Label>
              <Input
                id={`draft-original-price-${messageId}`}
                type="number"
                min={0}
                step={0.01}
                value={form.originalPrice}
                onChange={(event) => update({ originalPrice: event.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`draft-season-${messageId}`}>适用季节</Label>
              <CustomSelect
                id={`draft-season-${messageId}`}
                value={form.seasonSuitability}
                onChange={(value) => update({ seasonSuitability: value as SeasonSuitability })}
                options={SEASON_OPTIONS}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`draft-status-${messageId}`}>上架状态</Label>
              <CustomSelect
                id={`draft-status-${messageId}`}
                value={form.productStatus}
                onChange={(value) => update({ productStatus: value as ProductStatus })}
                options={PRODUCT_STATUS_OPTIONS}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`draft-meaning-${messageId}`}>花语（可选）</Label>
              <TagPicker
                id={`draft-meaning-${messageId}`}
                value={form.flowerMeaning}
                onChange={(value) => update({ flowerMeaning: value })}
                options={meaningOptions}
                joinWith="，"
                maxSelected={dict.data?.tagMaxCounts?.flowerMeanings}
                placeholder="选择花语短语"
                maxLength={200}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`draft-occasion-${messageId}`}>场景标签（可选）</Label>
              <TagPicker
                id={`draft-occasion-${messageId}`}
                value={form.occasionTags}
                onChange={(value) => update({ occasionTags: value })}
                options={occasionOptions}
                joinWith="，"
                maxSelected={dict.data?.tagMaxCounts?.occasions}
                placeholder="选择场景标签"
                maxLength={200}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`draft-festival-${messageId}`}>节日标签（可选）</Label>
              <TagPicker
                id={`draft-festival-${messageId}`}
                value={form.festivalTags}
                onChange={(value) => update({ festivalTags: value })}
                options={festivalOptions}
                joinWith="，"
                maxSelected={dict.data?.tagMaxCounts?.festivals}
                placeholder="选择节日标签"
                maxLength={200}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label>商品图片</Label>
              <span className="text-[10px] text-muted-foreground">
                最多 8 张，长按拖动排序
              </span>
            </div>
            <MultiImageUpload
              value={form.imageUrls}
              onChange={(imageUrls) => update({ imageUrls })}
              category="product"
              max={8}
              sortable
              imageLabel={productImageLabel}
              cropAspect={4 / 5}
            />
          </div>

          <div className="space-y-3 rounded-lg border border-border/60 bg-card/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Flower2 className="h-3.5 w-3.5 text-primary" />
                <span className="text-xs font-medium">花材与规格</span>
              </div>
              <span className="text-[10px] text-muted-foreground">
                已选 {selectedMaterials.length} 种花材
              </span>
            </div>

            {flowerMaterials.isLoading ? (
              <p className="text-[11px] text-muted-foreground">花材加载中…</p>
            ) : materialOptions.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">暂无可用花材，请先在花材库配置。</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {materialOptions.map((material) => {
                  const active = form.materialIds.includes(material.id);
                  return (
                    <button
                      key={material.id}
                      type="button"
                      onClick={() => toggleMaterial(material.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-colors",
                        active
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border bg-background/60 text-muted-foreground hover:border-primary/30 hover:text-foreground",
                      )}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/10"
                        style={{ backgroundColor: material.colorHex || "var(--primary)" }}
                      />
                      {material.name}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-2 border-t border-border/50 pt-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium">规格设置</p>
                  <p className="text-[10px] text-muted-foreground">
                    必填，每个规格需填写名称、售价与划线价后再确认。
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addSpec}
                  disabled={form.specs.length >= 10}
                >
                  <Plus className="h-3.5 w-3.5" />
                  新增规格
                </Button>
              </div>

              {form.specs.map((spec, index) => (
                <div
                  key={spec.key}
                  className="space-y-2 rounded-lg border border-border/60 bg-background/50 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium">规格 {index + 1}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-destructive hover:text-destructive"
                      onClick={() => removeSpec(index)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      删除
                    </Button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      value={spec.name}
                      onChange={(event) => updateSpec(index, { name: event.target.value })}
                      placeholder="规格名称，如 11 枝红玫瑰"
                      maxLength={60}
                    />
                    <Input
                      value={spec.description}
                      onChange={(event) =>
                        updateSpec(index, { description: event.target.value })
                      }
                      placeholder="规格说明（可选）"
                      maxLength={200}
                    />
                    <Input
                      type="number"
                      min={0.01}
                      step={0.01}
                      value={spec.price}
                      onChange={(event) => updateSpec(index, { price: event.target.value })}
                      placeholder="售价"
                    />
                    <Input
                      type="number"
                      min={0.01}
                      step={0.01}
                      value={spec.originalPrice}
                      onChange={(event) =>
                        updateSpec(index, { originalPrice: event.target.value })
                      }
                      placeholder="划线价"
                    />
                  </div>
                  {selectedMaterials.length > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {selectedMaterials.map((material) => (
                        <label
                          key={material.id}
                          className="flex items-center gap-2 text-[11px] text-muted-foreground"
                        >
                          <span className="min-w-0 flex-1 truncate">{material.name}</span>
                          <Input
                            type="number"
                            min={1}
                            step={1}
                            value={spec.flowers[material.id] ?? "1"}
                            onChange={(event) =>
                              updateSpecFlower(index, material.id, event.target.value)
                            }
                            className="h-8 w-16 text-right"
                            aria-label={`${material.name}枝数`}
                          />
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px] text-muted-foreground">
                      选择花材后可为每个规格填写枝数。
                    </p>
                  )}
                </div>
              ))}
              {specError ? <p className="text-[11px] text-destructive">{specError}</p> : null}
            </div>
          </div>

          <details className="rounded-lg border border-border/60 bg-card/60 p-3">
            <summary className="cursor-pointer text-xs font-medium">
              描述、养护与随赠（已填默认值）
            </summary>
            <div className="mt-3 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor={`draft-description-${messageId}`}>商品描述</Label>
                <Textarea
                  id={`draft-description-${messageId}`}
                  value={form.description}
                  onChange={(event) => update({ description: event.target.value })}
                  rows={3}
                  maxLength={2000}
                  className="text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`draft-care-${messageId}`}>养护指南</Label>
                <Textarea
                  id={`draft-care-${messageId}`}
                  value={form.careGuide}
                  onChange={(event) => update({ careGuide: event.target.value })}
                  rows={7}
                  maxLength={2000}
                  className="text-xs"
                />
                <p className="text-[10px] text-muted-foreground">
                  AI 会按“01 斜剪根 / 02 去叶入水 / 03 浅水养护 / 04 避开风口 / 常见小状况”模板生成，可直接修改。
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`draft-gift-${messageId}`}>随赠配件</Label>
                <Textarea
                  id={`draft-gift-${messageId}`}
                  value={form.giftAccessories}
                  onChange={(event) => update({ giftAccessories: event.target.value })}
                  rows={2}
                  maxLength={200}
                  className="text-xs"
                />
                <p className="text-[10px] text-muted-foreground">
                  留空提交时自动使用默认赠品。
                </p>
              </div>
            </div>
          </details>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] text-muted-foreground">
              确认后会按当前字段创建商品，提交成功后不能再次确认。
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDiscardOpen(true)}
                disabled={confirm.isPending || discard.isPending}
              >
                <Ban className="h-3.5 w-3.5" />
                放弃草稿
              </Button>
              <Button
                size="sm"
                onClick={() => confirm.mutate()}
                loading={confirm.isPending}
                disabled={!canConfirm || discard.isPending}
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                确认创建商品
              </Button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="放弃当前草稿？"
        description="放弃后该草稿不会再用于后续对话，已填写的本地调整也会清除；对话记录仍会保留。"
        confirmText="放弃草稿"
        destructive
        loading={discard.isPending}
        onConfirm={() => discard.mutate()}
      />
    </div>
  );
}

const DRAFT_STORAGE_VERSION = 1;
const TAG_SEPARATOR = /[,，、;；/|\s]+/;

function filterDraftTags(value: string, allowed: readonly string[], max: number) {
  const selected = Array.from(
    new Set(
      value
        .split(TAG_SEPARATOR)
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ).filter((tag) => allowed.includes(tag));
  return selected.slice(0, max).join("，");
}

function draftStorageKey(userId: number | undefined, messageId: number) {
  return `flower.merchant-draft.${userId ?? "guest"}.${messageId}`;
}

function readStoredDraft(key: string): DraftForm | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: number; form?: DraftForm } | null;
    if (!parsed || parsed.version !== DRAFT_STORAGE_VERSION || !parsed.form) return null;
    return parsed.form;
  } catch {
    return null;
  }
}

function toRequest(form: DraftForm): ProductSaveRequest {
  const originalPrice = Number(form.originalPrice);
  const specs: ProductSpecSaveRequest[] = form.specs.map((spec, index) => {
    const specOriginalPrice = Number(spec.originalPrice);
    return {
      name: spec.name.trim(),
      description: spec.description.trim() || undefined,
      price: Number(spec.price),
      originalPrice:
        spec.originalPrice.trim() &&
        Number.isFinite(specOriginalPrice) &&
        specOriginalPrice > 0
          ? specOriginalPrice
          : undefined,
      sortOrder: index * 10,
      enabled: 1,
      flowers: form.materialIds.map((materialId) => ({
        materialId,
        quantity: Number(spec.flowers[materialId] ?? 1),
      })),
    };
  });
  return {
    name: form.name.trim(),
    category: form.category.trim(),
    flowerMeaning: form.flowerMeaning.trim() || undefined,
    occasionTags: form.occasionTags.trim() || undefined,
    festivalTags: form.festivalTags.trim() || undefined,
    price: Number(form.price),
    originalPrice:
      form.originalPrice.trim() && Number.isFinite(originalPrice) && originalPrice > 0
        ? originalPrice
        : undefined,
    stock: Number(form.stock),
    imageUrl: form.imageUrls[0] || undefined,
    imageUrls: form.imageUrls.length ? form.imageUrls : undefined,
    flowerMaterialIds: form.materialIds.length ? form.materialIds : undefined,
    specs: specs.length ? specs : undefined,
    description: form.description.trim() || undefined,
    giftAccessories: form.giftAccessories.trim() || DEFAULT_GIFT_ACCESSORIES,
    careGuide: form.careGuide.trim() || DEFAULT_CARE_GUIDE,
    seasonSuitability: form.seasonSuitability,
    status: form.productStatus,
  };
}

function AdviceSection() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const storageKey = adviceDraftStorageKey(userId);
  const [scene, setScene] = useState("");
  const [days, setDays] = useState("7");
  const [result, setResult] = useState<AiWeightAdviceVO | null>(
    () => readAdviceDraft(storageKey)?.result ?? null,
  );
  const [weights, setWeights] = useState<Record<string, number> | null>(
    () => readAdviceDraft(storageKey)?.weights ?? null,
  );
  const [historyScene, setHistoryScene] = useState("");
  const [historyStart, setHistoryStart] = useState("");
  const [historyEnd, setHistoryEnd] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(HISTORY_PAGE_SIZE);
  const [historyChart, setHistoryChart] = useState(readHistoryChartPreference);
  const [clearOpen, setClearOpen] = useState(false);

  useEffect(() => {
    const stored = readAdviceDraft(storageKey);
    setResult(stored?.result ?? null);
    setWeights(stored?.weights ?? null);
  }, [storageKey]);

  useEffect(() => {
    try {
      if (!result || !weights) {
        window.localStorage.removeItem(storageKey);
        return;
      }
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ version: ADVICE_DRAFT_STORAGE_VERSION, result, weights }),
      );
    } catch {
      /* storage unavailable */
    }
  }, [result, weights, storageKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ADVICE_HISTORY_CHART_KEY, historyChart ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  }, [historyChart]);

  const scenes = useQuery({
    queryKey: queryKeys.adminRecommendationSceneWeights,
    queryFn: adminService.sceneWeights,
    staleTime: 60_000,
  });

  const historyParams = useMemo(
    () => ({
      page: historyPage,
      size: historyPageSize,
      scene: historyScene || undefined,
      start: historyStart || undefined,
      end: historyEnd || undefined,
    }),
    [historyPage, historyPageSize, historyScene, historyStart, historyEnd],
  );

  const history = useQuery({
    queryKey: [...queryKeys.adminRecommendationAdviceHistory, historyParams],
    queryFn: () => aiService.recommendationAdviceHistory(historyParams),
    staleTime: 30_000,
  });

  const sceneOptions = useMemo(
    () =>
      (scenes.data ?? []).map((item: RecommendationSceneWeightVO) => ({
        value: item.scene,
        label: item.sceneLabel,
      })),
    [scenes.data],
  );

  const generate = useMutation({
    mutationFn: () =>
      aiService.recommendationAdvice({
        scene,
        days: Number(days) || 7,
      }),
    onSuccess: (data: AiWeightAdviceVO) => {
      setResult(data);
      setWeights({ ...data.suggestedWeights });
      setHistoryPage(1);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.adminRecommendationAdviceHistory,
      });
      toast.success(
        data.degraded ? "已生成数据启发式草稿" : "调参建议已生成",
        "请结合数据依据人工确认权重后应用。",
      );
    },
    onError: (error) => toast.error("调参建议生成失败", getErrorMessage(error)),
  });

  const apply = useMutation({
    mutationFn: () =>
      aiService.applyRecommendationAdvice({
        scene: result?.scene ?? scene,
        weights: weights ?? {},
        adviceId: result?.adviceId,
      }),
    onSuccess: () => {
      toast.success(
        "推荐权重已更新",
        result?.adviceId
          ? "该建议已标记为已应用，其他同类建议已标记为未应用。"
          : "新的场景权重已生效。",
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminRecommendationSceneWeights });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.adminRecommendationAdviceHistory,
      });
    },
    onError: (error) => toast.error("权重应用失败", getErrorMessage(error)),
  });

  const applyHistory = useMutation({
    mutationFn: (item: RecommendationAdviceHistoryVO) =>
      aiService.applyRecommendationAdvice({
        scene: item.scene,
        weights: item.suggestedWeights,
        adviceId: item.id,
      }),
    onSuccess: (_data, item) => {
      toast.success(
        "历史建议已应用",
        `${item.sceneLabel} 的推荐权重已更新，其他同类建议已标记为未应用。`,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminRecommendationSceneWeights });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.adminRecommendationAdviceHistory,
      });
    },
    onError: (error) => toast.error("历史建议应用失败", getErrorMessage(error)),
  });

  const clearHistory = useMutation({
    mutationFn: () =>
      aiService.clearRecommendationAdviceHistory({
        scene: historyScene || undefined,
        start: historyStart || undefined,
        end: historyEnd || undefined,
      }),
    onSuccess: (count) => {
      setClearOpen(false);
      setHistoryPage(1);
      toast.success("历史建议已清空", `已删除 ${count} 条历史记录。`);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.adminRecommendationAdviceHistory,
      });
    },
    onError: (error) => toast.error("清空历史建议失败", getErrorMessage(error)),
  });

  const weightTotal = weights
    ? Object.values(weights).reduce((sum, value) => sum + value, 0)
    : 0;
  const canApply =
    Boolean(result) && Boolean(weights) && Math.abs(weightTotal - 1) <= 0.0005;
  const hasHistoryFilter = Boolean(historyScene || historyStart || historyEnd);

  const updateWeight = (key: string, raw: string) => {
    const value = Number(raw);
    setWeights((current) => ({
      ...(current ?? {}),
      [key]: Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0,
    }));
  };

  const normalizeWeights = () => {
    if (!weights) return;
    const entries = Object.entries(weights);
    const total = entries.reduce((sum, [, value]) => sum + value, 0);
    if (total <= 0) {
      toast.error("无法按比例配平", "权重合计为 0，请先填写建议权重。");
      return;
    }
    const scaled = entries.map(([key, value]) => ({
      key,
      value: Math.round((value / total) * 1000),
    }));
    const roundedTotal = scaled.reduce((sum, item) => sum + item.value, 0);
    const remainder = 1000 - roundedTotal;
    if (remainder !== 0) {
      const largest = scaled.reduce((best, item) =>
        item.value > best.value ? item : best,
      );
      largest.value += remainder;
    }
    setWeights(
      Object.fromEntries(scaled.map((item) => [item.key, item.value / 1000])),
    );
    toast.success("权重已按比例配平", "四项权重合计已调整为 1.000。");
  };

  const clearDraft = () => {
    setResult(null);
    setWeights(null);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      /* storage unavailable */
    }
    toast.success("建议草稿已清除");
  };

  return (
    <div className="space-y-4">
      <section className="ui-card overflow-hidden">
        <div className="grid gap-5 p-4 md:p-5 xl:grid-cols-[minmax(0,1fr)_430px] xl:items-center">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
              <WandSparkles className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight">推荐权重调参建议</h2>
              <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted-foreground">
                AI 会读取观察窗口内的订单、行为、推荐日志与库存数据，给出保守调整建议；应用前可手动微调。
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-medium text-muted-foreground">数据来源</span>
                {["订单成交", "浏览点击", "推荐日志", "库存分布"].map((label) => (
                  <span
                    key={label}
                    className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] text-muted-foreground"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border/60 bg-muted/25 p-3">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_116px]">
              <div className="space-y-1.5">
                <Label htmlFor="merchant-advice-scene">推荐场景</Label>
                <CustomSelect
                  id="merchant-advice-scene"
                  value={scene}
                  onChange={setScene}
                  options={sceneOptions}
                  placeholder={scenes.isLoading ? "加载场景中…" : "选择场景"}
                  placeholderSelectable={false}
                  disabled={scenes.isLoading}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="merchant-advice-days">观察窗口（天）</Label>
                <Input
                  id="merchant-advice-days"
                  type="number"
                  min={1}
                  max={90}
                  value={days}
                  onChange={(event) => setDays(event.target.value)}
                />
              </div>
            </div>
            <Button
              className="mt-3 w-full"
              onClick={() => generate.mutate()}
              loading={generate.isPending}
              disabled={!scene}
            >
              <WandSparkles className="h-4 w-4" />
              生成建议
            </Button>
            {scenes.isError ? (
              <p className="mt-2 text-[11px] text-destructive">{getErrorMessage(scenes.error)}</p>
            ) : null}
          </div>
        </div>
        <div className="border-t border-border/60 bg-muted/20 px-4 py-2.5 md:px-5">
          <p className="border-l-2 border-primary/40 pl-3 text-[10px] leading-relaxed text-muted-foreground">
            建议先小流量观察 3-7 天，确认点击率、加购率与降级率没有明显恶化后再应用。
          </p>
        </div>
      </section>

      <section className="ui-card min-h-80 p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">建议草稿</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              四项权重合计须为 1.000；可点击「按比例配平」调整后再应用。
            </p>
          </div>
          {result ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={result.degraded ? "warning" : "success"}>
                置信度 {formatPercent(result.confidence)}
              </Badge>
              <Button variant="outline" size="sm" onClick={clearDraft}>
                <Trash2 className="h-3.5 w-3.5" />
                清除草稿
              </Button>
            </div>
          ) : null}
        </div>
        {!result || !weights ? (
          <EmptyState
            className="mt-6"
            icon={WandSparkles}
            title="还没有调参建议"
            description="选择场景与观察窗口后生成草稿。"
          />
        ) : (
          <div className="mt-4 space-y-4">
            <div className="rounded-lg border border-border/60 p-3">
              <p className="text-xs leading-relaxed text-muted-foreground">
                {localizeAdviceText(result.reason)}
              </p>
              {result.fallbackReason ? (
                <p className="mt-2 text-[10px] text-warning">
                  {localizeAdviceText(result.fallbackReason)}
                </p>
              ) : null}
            </div>

            {result.signals ? (
              <div className="rounded-lg border border-border/60 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xs font-semibold">数据依据</h3>
                  <Badge variant={qualityVariant(result.signals.dataQuality)} className="text-[9px]">
                    {DATA_QUALITY_LABELS[result.signals.dataQuality] ?? result.signals.dataQuality}
                  </Badge>
                  <span className="text-[10px] text-muted-foreground">
                    {result.signals.windowStart} ~ {result.signals.windowEnd} ·{" "}
                    {result.signals.days} 天
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    日志来源{" "}
                    {result.signals.exposure.source === "SCENE"
                      ? "当前场景"
                      : result.signals.exposure.source === "ALL_SCENES"
                        ? "全部场景"
                        : "暂无日志"}
                  </span>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <AdviceMetric
                    label="订单"
                    value={`${result.signals.business.orderCount} 笔`}
                    hint={`已支付 ${result.signals.business.paidOrderCount} 笔`}
                  />
                  <AdviceMetric
                    label="成交额"
                    value={formatCurrency(result.signals.business.gmv)}
                    hint={`客单价 ${formatCurrency(result.signals.business.avgOrderValue)}`}
                  />
                  <AdviceMetric
                    label="浏览 / 点击"
                    value={`${result.signals.engagement.views} / ${result.signals.engagement.clicks}`}
                    hint={`点击率 ${formatPercent(result.signals.engagement.clickViewRate)}`}
                  />
                  <AdviceMetric
                    label="推荐日志"
                    value={`${result.signals.exposure.requests} 次`}
                    hint={`覆盖 ${formatPercent(result.signals.exposure.coverage)}`}
                  />
                </div>
                {Object.keys(result.signals.exposure.averageFactorScores).length > 0 ? (
                  <p className="mt-2 text-[10px] text-muted-foreground">
                    推荐日志商品平均分：内容{" "}
                    {(result.signals.exposure.averageFactorScores.content ?? 0).toFixed(2)} /
                    热度{" "}
                    {(result.signals.exposure.averageFactorScores.popularity ?? 0).toFixed(2)} /
                    节日{" "}
                    {(result.signals.exposure.averageFactorScores.festival ?? 0).toFixed(2)} /
                    评分{" "}
                    {(result.signals.exposure.averageFactorScores.rating ?? 0).toFixed(2)}
                  </p>
                ) : null}
                {result.signals.exposure.topProducts.length > 0 ? (
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    高频推荐商品：
                    {result.signals.exposure.topProducts
                      .map((item) => `${item.productName}（${item.count}）`)
                      .join("、")}
                  </p>
                ) : null}
                {result.evidence.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-[10px] text-muted-foreground">
                    {localizeAdviceTexts(result.evidence).map((item) => (
                      <li key={item} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-success" />
                        {item}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {result.signals.dataNotes.length > 0 ? (
                  <div className="mt-2 space-y-1">
                    {localizeAdviceTexts(result.signals.dataNotes).map((note) => (
                      <p
                        key={note}
                        className="flex items-start gap-1.5 text-[10px] text-muted-foreground"
                      >
                        <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-warning" />
                        {note}
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="grid gap-3 xl:grid-cols-2">
              {WEIGHT_LABELS.map(([key, label]) => (
                <AdviceWeightCard
                  key={key}
                  label={label}
                  current={result.currentWeights[key] ?? 0}
                  suggested={weights[key] ?? 0}
                  editable
                  onChange={(value) => updateWeight(key, value)}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p
                className={cn(
                  "text-[11px]",
                  canApply ? "text-muted-foreground" : "text-warning",
                )}
              >
                权重合计 {weightTotal.toFixed(3)}
                {canApply ? "，可以应用。" : "，需按比例配平到 1.000 后才能应用。"}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link to="/admin/recommendations">
                    <Gauge className="h-3.5 w-3.5" />
                    查看权重配置
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={normalizeWeights}
                  disabled={!weights || weightTotal <= 0}
                >
                  <Scale className="h-3.5 w-3.5" />
                  按比例配平
                </Button>
                <Button
                  size="sm"
                  onClick={() => apply.mutate()}
                  loading={apply.isPending}
                  disabled={!canApply}
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  应用权重
                </Button>
              </div>
            </div>

            {result.guardrails.length > 0 ? (
              <div className="rounded-lg border border-border/60 p-3">
                <h3 className="text-xs font-semibold">注意事项</h3>
                <ul className="mt-2 space-y-1 text-[11px] text-muted-foreground">
                  {localizeAdviceTexts(result.guardrails).map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-warning" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section className="ui-card p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-semibold tracking-tight">
              <History className="h-3.5 w-3.5" />
              历史建议
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              每次生成都会保存当时的订单、行为、推荐日志数据快照；应用后标记为已应用。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-md border border-border/60 px-2 py-1">
              <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-[10px] text-muted-foreground">图表显示</span>
              <Switch
                checked={historyChart}
                onCheckedChange={setHistoryChart}
                label="历史建议图表显示"
              />
            </div>
            {history.data ? (
              <span className="text-[10px] text-muted-foreground tabular">
                共 {history.data.total} 条
              </span>
            ) : null}
            <RefreshButton
              variant="outline"
              size="sm"
              onRefresh={() => history.refetch()}
              refreshing={history.isFetching}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setClearOpen(true)}
              disabled={!history.data?.total || clearHistory.isPending}
            >
              <Trash2 className="h-3.5 w-3.5" />
              清空历史
            </Button>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
          <DateRangeFilter
            start={historyStart}
            end={historyEnd}
            onChange={(start, end) => {
              setHistoryStart(start);
              setHistoryEnd(end);
              setHistoryPage(1);
            }}
          />
          <div className="flex items-center gap-2 xl:justify-end">
            <Label htmlFor="merchant-advice-history-scene" className="shrink-0 text-[11px]">
              历史场景
            </Label>
            <CustomSelect
              id="merchant-advice-history-scene"
              value={historyScene}
              onChange={(value) => {
                setHistoryScene(value);
                setHistoryPage(1);
              }}
              options={sceneOptions}
              placeholder="全部场景"
              disabled={scenes.isLoading}
              className="h-9 w-full text-xs sm:w-44"
            />
          </div>
        </div>

        {history.isLoading ? (
          <p className="mt-4 text-xs text-muted-foreground">历史建议加载中…</p>
        ) : null}
        {history.isError ? (
          <p className="mt-4 text-xs text-destructive">{getErrorMessage(history.error)}</p>
        ) : null}
        {!history.isLoading && !history.isError && !history.data?.records.length ? (
          <EmptyState
            className="mt-4"
            icon={History}
            title="暂无历史建议"
            description={
              historyScene || historyStart || historyEnd
                ? "当前筛选条件下暂无历史建议，试试调整日期或场景。"
                : "生成调参建议后会自动保存数据快照。"
            }
          />
        ) : null}
        {history.data?.records.length ? (
          <div className="mt-3 space-y-2">
            {history.data.records.map((item: RecommendationAdviceHistoryVO) => (
              <div key={item.id} className="rounded-lg border border-border/60 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium">{item.sceneLabel}</span>
                  <Badge variant={qualityVariant(item.dataQuality)} className="text-[9px]">
                    {DATA_QUALITY_LABELS[item.dataQuality ?? ""] ??
                      item.dataQuality ??
                      "数据未知"}
                  </Badge>
                  <Badge
                    variant={item.applied ? "success" : "outline"}
                    className="text-[9px]"
                  >
                    {item.applied ? "已应用" : "未应用"}
                  </Badge>
                  {item.degraded ? (
                    <Badge variant="warning" className="text-[9px]">
                      降级建议
                    </Badge>
                  ) : null}
                  <span className="text-[10px] text-muted-foreground">
                    {formatDateTime(item.createdAt)}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {item.windowStart} ~ {item.windowEnd} · {item.days ?? 7} 天
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {localizeAdviceText(item.reason)}
                </p>
                {historyChart ? (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2 2xl:grid-cols-4">
                    {WEIGHT_LABELS.map(([key, label]) => (
                      <AdviceWeightCard
                        key={key}
                        label={label}
                        current={item.currentWeights[key] ?? 0}
                        suggested={item.suggestedWeights[key] ?? 0}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground tabular">
                    {WEIGHT_LABELS.map(([key, label]) => (
                      <span key={key}>
                        {label} {(item.currentWeights[key] ?? 0).toFixed(3)} →{" "}
                        {(item.suggestedWeights[key] ?? 0).toFixed(3)}
                      </span>
                    ))}
                  </div>
                )}
                {item.evidence.length > 0 ? (
                  <p className="mt-1.5 line-clamp-2 text-[10px] text-muted-foreground">
                    {joinLocalizedAdviceTexts(item.evidence)}
                  </p>
                ) : null}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] text-muted-foreground">
                    {item.applied && item.appliedAt
                      ? `最近应用：${formatDateTime(item.appliedAt)}`
                      : "该建议尚未应用"}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => applyHistory.mutate(item)}
                    loading={applyHistory.isPending && applyHistory.variables?.id === item.id}
                    disabled={applyHistory.isPending}
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    {item.applied ? "再次应用" : "应用建议"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {history.data && history.data.total > 0 ? (
          <div className="mt-3 border-t border-border/60 pt-3">
            <Pagination
              page={historyPage}
              pages={history.data.pages}
              total={history.data.total}
              pageSize={historyPageSize}
              pageSizeOptions={PAGE_SIZE_OPTIONS.pendingReview}
              onPageChange={setHistoryPage}
              onPageSizeChange={(next) => {
                setHistoryPageSize(next);
                setHistoryPage(1);
              }}
            />
          </div>
        ) : null}
      </section>

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="清空历史建议"
        description={`确定清空${hasHistoryFilter ? "当前筛选下的" : "全部"} ${history.data?.total ?? 0} 条历史建议吗？清空后无法恢复，已应用记录也会一并删除。`}
        confirmText="清空"
        destructive
        loading={clearHistory.isPending}
        onConfirm={() => clearHistory.mutate()}
      />
    </div>
  );
}
