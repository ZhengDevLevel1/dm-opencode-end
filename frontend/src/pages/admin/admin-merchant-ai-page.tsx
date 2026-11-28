import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Gauge,
  Sparkles,
  WandSparkles,
} from "lucide-react";
import { adminService, aiService, merchantAiService } from "@/lib/services";
import { queryKeys } from "@/lib/query-keys";
import { getErrorMessage } from "@/lib/api-client";
import { formatAiCost, formatPercent } from "@/lib/format";
import { toast } from "@/stores/toast";
import type {
  AiWeightAdviceVO,
  MerchantProductDraft,
  ProductSaveRequest,
  ProductStatus,
  ProductVO,
  RecommendationSceneWeightVO,
  SeasonSuitability,
} from "@/types/api";
import {
  MerchantChatWorkspace,
  type MerchantChatMessage,
} from "@/components/domain/merchant-chat-workspace";
import { MarkdownMessage } from "@/components/domain/markdown-message";
import { StemLoader } from "@/components/domain/stem-loader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/custom-select";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

export function AdminMerchantAiPage() {
  const [tab, setTab] = useState("chat");

  return (
    <div className="space-y-3">
      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold tracking-tight">商家 AI 助手</h1>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              用自然语言创建商品、询问经营数据；推荐权重调参在独立页签中完成。
            </p>
          </div>
          <TabsList>
            <TabsTrigger value="chat">
              <span className="inline-flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5" />
                商家 AI 助手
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
        <ChatBubble
          message={message}
          onDraftConfirmed={actions.onDraftConfirmed}
        />
      )}
    />
  );
}

function ChatBubble({
  message,
  onDraftConfirmed,
}: {
  message: MerchantChatMessage;
  onDraftConfirmed: (messageId: number, product: ProductVO) => void;
}) {
  if (message.role === "user") {
    return <UserBubble message={message} />;
  }

  return (
    <AssistantBubble message={message} onDraftConfirmed={onDraftConfirmed} />
  );
}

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
        <div className="pointer-events-none mt-2 flex h-5 translate-y-0.5 items-center gap-2 pr-0.5 opacity-0 transition-all duration-200 ease-out group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100">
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
}: {
  message: MerchantChatMessage;
  onDraftConfirmed: (messageId: number, product: ProductVO) => void;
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
          />
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          {message.content ? (
            <button
              type="button"
              onClick={() => void copy()}
              aria-label="复制这条回复"
              title="复制"
              className="pointer-events-none flex h-5 w-5 shrink-0 translate-y-0.5 items-center justify-center rounded-md text-muted-foreground/70 opacity-0 transition-all duration-200 ease-out group-hover/assistant:pointer-events-auto group-hover/assistant:translate-y-0 group-hover/assistant:opacity-100 group-focus-within/assistant:pointer-events-auto group-focus-within/assistant:translate-y-0 group-focus-within/assistant:opacity-100 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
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

interface DraftForm {
  name: string;
  category: string;
  flowerMeaning: string;
  occasionTags: string;
  festivalTags: string;
  price: string;
  originalPrice: string;
  stock: string;
  imageUrl: string;
  description: string;
  giftAccessories: string;
  careGuide: string;
  seasonSuitability: SeasonSuitability;
  productStatus: ProductStatus;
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
    imageUrl: draft.imageUrl ?? "",
    description: draft.description ?? "",
    giftAccessories: draft.giftAccessories ?? "",
    careGuide: draft.careGuide ?? "",
    seasonSuitability: draft.seasonSuitability ?? "ALL",
    productStatus: draft.productStatus ?? "ON_SALE",
  };
}

function ProductDraftCard({
  messageId,
  draft,
  onConfirmed,
}: {
  messageId: number;
  draft: MerchantProductDraft;
  onConfirmed: (product: ProductVO) => void;
}) {
  const [form, setForm] = useState<DraftForm>(() => toDraftForm(draft));
  const [createdProductId, setCreatedProductId] = useState<number | undefined>(draft.productId);
  const created = draft.draftStatus === "CREATED" || createdProductId != null;

  const confirm = useMutation({
    mutationFn: () => merchantAiService.confirmProduct(messageId, toRequest(form)),
    onSuccess: (product) => {
      setCreatedProductId(product.id);
      toast.success("商品已创建", `「${product.name}」已写入商品库。`);
      onConfirmed(product);
    },
    onError: (error) => toast.error("创建商品失败", getErrorMessage(error)),
  });

  const update = (patch: Partial<DraftForm>) => {
    setForm((current) => ({ ...current, ...patch }));
  };

  const price = Number(form.price);
  const stock = Number(form.stock);
  const canConfirm =
    form.name.trim().length > 0 &&
    form.category.trim().length > 0 &&
    Number.isFinite(price) &&
    price > 0 &&
    Number.isFinite(stock) &&
    stock >= 0;

  return (
    <div className="max-w-[540px] overflow-hidden rounded-xl border border-primary/25 bg-primary/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/15 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-primary" />
          <span className="text-xs font-semibold">商品确认卡</span>
        </div>
        <Badge variant={created ? "success" : "warning"}>
          {created ? "已创建" : "待确认"}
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
              <Input
                id={`draft-category-${messageId}`}
                value={form.category}
                onChange={(event) => update({ category: event.target.value })}
                maxLength={30}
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
              <Input
                id={`draft-meaning-${messageId}`}
                value={form.flowerMeaning}
                onChange={(event) => update({ flowerMeaning: event.target.value })}
                maxLength={200}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`draft-occasion-${messageId}`}>场景标签（可选）</Label>
              <Input
                id={`draft-occasion-${messageId}`}
                value={form.occasionTags}
                onChange={(event) => update({ occasionTags: event.target.value })}
                maxLength={200}
                placeholder="表白,纪念日"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`draft-festival-${messageId}`}>节日标签（可选）</Label>
              <Input
                id={`draft-festival-${messageId}`}
                value={form.festivalTags}
                onChange={(event) => update({ festivalTags: event.target.value })}
                maxLength={200}
                placeholder="情人节,母亲节"
              />
            </div>
          </div>

          <details className="rounded-lg border border-border/60 bg-card/60 p-3">
            <summary className="cursor-pointer text-xs font-medium">
              更多商品信息（可选）
            </summary>
            <div className="mt-3 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor={`draft-image-${messageId}`}>商品图片 URL</Label>
                <Input
                  id={`draft-image-${messageId}`}
                  value={form.imageUrl}
                  onChange={(event) => update({ imageUrl: event.target.value })}
                  placeholder="https://…"
                />
              </div>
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
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`draft-gift-${messageId}`}>随赠配件</Label>
                  <Textarea
                    id={`draft-gift-${messageId}`}
                    value={form.giftAccessories}
                    onChange={(event) => update({ giftAccessories: event.target.value })}
                    rows={2}
                    maxLength={500}
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`draft-care-${messageId}`}>养护指南</Label>
                  <Textarea
                    id={`draft-care-${messageId}`}
                    value={form.careGuide}
                    onChange={(event) => update({ careGuide: event.target.value })}
                    rows={2}
                    maxLength={2000}
                    className="text-xs"
                  />
                </div>
              </div>
            </div>
          </details>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] text-muted-foreground">
              确认后会按当前字段创建商品，提交成功后不能再次确认。
            </p>
            <Button
              size="sm"
              onClick={() => confirm.mutate()}
              loading={confirm.isPending}
              disabled={!canConfirm}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              确认创建商品
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function toRequest(form: DraftForm): ProductSaveRequest {
  const originalPrice = Number(form.originalPrice);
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
    imageUrl: form.imageUrl.trim() || undefined,
    description: form.description.trim() || undefined,
    giftAccessories: form.giftAccessories.trim() || undefined,
    careGuide: form.careGuide.trim() || undefined,
    seasonSuitability: form.seasonSuitability,
    status: form.productStatus,
  };
}

function AdviceSection() {
  const queryClient = useQueryClient();
  const [scene, setScene] = useState("");
  const [days, setDays] = useState("30");
  const [result, setResult] = useState<AiWeightAdviceVO | null>(null);
  const [weights, setWeights] = useState<Record<string, number> | null>(null);

  const scenes = useQuery({
    queryKey: queryKeys.adminRecommendationSceneWeights,
    queryFn: adminService.sceneWeights,
    staleTime: 60_000,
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
        days: Number(days) || 30,
      }),
    onSuccess: (data: AiWeightAdviceVO) => {
      setResult(data);
      setWeights({ ...data.suggestedWeights });
      toast.success(
        data.degraded ? "已生成启发式草稿" : "调参建议已生成",
        "请人工确认权重后应用。",
      );
    },
    onError: (error) => toast.error("调参建议生成失败", getErrorMessage(error)),
  });

  const apply = useMutation({
    mutationFn: () =>
      aiService.applyRecommendationAdvice({
        scene: result?.scene ?? scene,
        weights: weights ?? {},
      }),
    onSuccess: () => {
      toast.success("推荐权重已更新", "新的场景权重已生效。");
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminRecommendationSceneWeights });
    },
    onError: (error) => toast.error("权重应用失败", getErrorMessage(error)),
  });

  const weightTotal = weights
    ? Object.values(weights).reduce((sum, value) => sum + value, 0)
    : 0;
  const canApply = Boolean(result) && Boolean(weights) && weightTotal > 0;

  const updateWeight = (key: string, raw: string) => {
    const value = Number(raw);
    setWeights((current) => ({
      ...(current ?? {}),
      [key]: Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0,
    }));
  };

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[420px_1fr]">
      <section className="ui-card p-4 md:p-5">
        <h2 className="text-sm font-semibold tracking-tight">推荐权重调参建议</h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          AI 会基于当前场景权重和观察窗口给出保守调整建议，应用前可手动微调。
        </p>
        <div className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="merchant-advice-scene">推荐场景</Label>
            <CustomSelect
              id="merchant-advice-scene"
              value={scene}
              onChange={setScene}
              options={sceneOptions}
              placeholder={scenes.isLoading ? "加载场景中…" : "选择场景"}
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
          <Button
            className="w-full"
            onClick={() => generate.mutate()}
            loading={generate.isPending}
            disabled={!scene}
          >
            <WandSparkles className="h-4 w-4" />
            生成建议
          </Button>
          {scenes.isError ? (
            <p className="text-[11px] text-destructive">{getErrorMessage(scenes.error)}</p>
          ) : null}
          <p className="rounded-md bg-muted/60 px-3 py-2 text-[10px] leading-relaxed text-muted-foreground">
            建议先小流量观察 3-7 天，确认 CTR、加购率与降级率没有明显恶化后再应用。
          </p>
        </div>
      </section>

      <section className="ui-card min-h-80 p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">建议草稿</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              四项权重会自动归一化，应用后立即覆盖该场景配置。
            </p>
          </div>
          {result ? (
            <Badge variant={result.degraded ? "warning" : "success"}>
              置信度 {formatPercent(result.confidence)}
            </Badge>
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
              <p className="text-xs leading-relaxed text-muted-foreground">{result.reason}</p>
              {result.fallbackReason ? (
                <p className="mt-2 text-[10px] text-warning">{result.fallbackReason}</p>
              ) : null}
            </div>

            <div className="space-y-3">
              {WEIGHT_LABELS.map(([key, label]) => {
                const current = result.currentWeights[key] ?? 0;
                const suggested = weights[key] ?? 0;
                return (
                  <div key={key} className="rounded-lg border border-border/60 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium">{label}</span>
                      <span className="text-[11px] text-muted-foreground tabular">
                        当前 {formatPercent(current)} → 建议 {formatPercent(suggested)}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <Progress value={current * 100} className="flex-1" />
                      <span className="w-12 text-right text-[10px] text-muted-foreground tabular">
                        {current.toFixed(3)}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <Progress value={suggested * 100} className="flex-1" />
                      <Input
                        aria-label={`${label}建议权重`}
                        type="number"
                        min={0}
                        max={1}
                        step={0.01}
                        value={suggested}
                        onChange={(event) => updateWeight(key, event.target.value)}
                        className="h-8 w-24 text-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-muted-foreground">
                权重合计 {weightTotal.toFixed(3)}，保存时按比例归一化。
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link to="/admin/recommendations">
                    <Gauge className="h-3.5 w-3.5" />
                    查看权重配置
                  </Link>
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
                  {result.guardrails.map((item) => (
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
    </div>
  );
}
