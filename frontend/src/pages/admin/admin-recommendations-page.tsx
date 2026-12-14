import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  BarChart3,
  Info,
  Layers,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Target,
  UserRound,
  WandSparkles,
} from "lucide-react";
import { adminService } from "@/lib/services";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/api-client";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/format";
import { PAGE_SIZE_OPTIONS } from "@/lib/page-size-options";
import { toast } from "@/stores/toast";
import type {
  RecommendationLogQuery,
  RecommendationLogVO,
  RecommendationScene,
  RecommendationSceneWeightRequest,
  RecommendationSceneWeightVO,
  RecommendationWeightRequest,
  RecommendationWeightsVO,
} from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CsvExportButton } from "@/components/ui/csv-export-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import { Progress } from "@/components/ui/progress";
import { RangeSlider } from "@/components/ui/range-slider";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableWrap, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { TableCard } from "@/components/ui/table-toolbar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const LOG_PAGE_SIZE = 10;

const LOG_SCENE_OPTIONS = [
  { value: "home", label: "首页推荐" },
  { value: "catalog", label: "全部花礼" },
  { value: "recommendations", label: "智能推荐" },
  { value: "product", label: "商品详情" },
];

const chartTooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--popover-foreground)",
  boxShadow: "0 8px 24px rgb(15 23 42 / 0.08)",
};

const defaultWeights: RecommendationWeightRequest = {
  contentWeight: 0.4,
  popularityWeight: 0.2,
  festivalWeight: 0.25,
  ratingWeight: 0.15,
};

const weightFields: Array<{
  key: keyof RecommendationWeightRequest;
  label: string;
  description: string;
}> = [
  {
    key: "contentWeight",
    label: "内容相似度",
    description: "用户偏好与商品品类、花语、场景标签的匹配程度。",
  },
  {
    key: "popularityWeight",
    label: "热度",
    description: "销量与近期受欢迎程度。",
  },
  {
    key: "festivalWeight",
    label: "节日 / 季节",
    description: "当前节日与当季花材的适配程度。",
  },
  {
    key: "ratingWeight",
    label: "评分",
    description: "商品平均评分与评价数量。",
  },
];

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function updatedByLabel(name?: string, userId?: number): string {
  if (name) return name;
  return userId ? `#${userId}` : "—";
}

const sceneDescriptions: Record<RecommendationScene, string> = {
  home: "首页首屏与推荐卡片，兼顾当季节日氛围。",
  catalog: "全部花礼默认综合排序，突出内容、热度与评分平衡。",
  recommendations: "智能推荐页，更侧重用户长期行为与收藏偏好。",
  product: "商品详情相似推荐，以当前商品为种子并排除自身。",
};

function weightsSum(weights: RecommendationWeightRequest): number {
  return round3(
    weights.contentWeight +
      weights.popularityWeight +
      weights.festivalWeight +
      weights.ratingWeight,
  );
}

function roundedWeightsSum(weights: RecommendationWeightRequest): number {
  return round3(
    round3(weights.contentWeight) +
      round3(weights.popularityWeight) +
      round3(weights.festivalWeight) +
      round3(weights.ratingWeight),
  );
}

function weightsValid(weights: RecommendationWeightRequest): boolean {
  const rawSum =
    weights.contentWeight +
    weights.popularityWeight +
    weights.festivalWeight +
    weights.ratingWeight;
  return Math.abs(rawSum - 1) <= 0.001 && roundedWeightsSum(weights) === 1;
}

function toWeightRequest(weights: RecommendationWeightsVO): RecommendationWeightRequest {
  return {
    contentWeight: weights.contentWeight,
    popularityWeight: weights.popularityWeight,
    festivalWeight: weights.festivalWeight,
    ratingWeight: weights.ratingWeight,
  };
}

function normalizeWeights(weights: RecommendationWeightRequest): RecommendationWeightRequest {
  const keys = weightFields.map((field) => field.key);
  const sum = keys.reduce((total, key) => total + weights[key], 0);
  if (sum <= 0) return { ...defaultWeights };
  const normalized = { ...weights };
  let allocated = 0;
  let cumulative = 0;
  keys.forEach((key, index) => {
    cumulative += weights[key] / sum;
    const boundary = index === keys.length - 1 ? 1 : round3(cumulative);
    normalized[key] = round3(boundary - allocated);
    allocated = round3(allocated + normalized[key]);
  });
  return normalized;
}

export function AdminRecommendationsPage() {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(() =>
    searchParams.get("keyword") ? "logs" : "scene-weights",
  );
  const keywordParam = searchParams.get("keyword");

  useEffect(() => {
    if (keywordParam) setTab("logs");
  }, [keywordParam]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">推荐运营</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          按场景调整推荐权重、查看效果评估与覆盖率统计，并追踪最近推荐日志。每个场景的四项权重之和必须严格等于 1。
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="scene-weights">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" />
              场景权重
            </span>
          </TabsTrigger>
          <TabsTrigger value="weights">
            <span className="inline-flex items-center gap-1.5">
              <WandSparkles className="h-3.5 w-3.5" />
              兜底权重
            </span>
          </TabsTrigger>
          <TabsTrigger value="evaluation">
            <span className="inline-flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5" />
              效果评估
            </span>
          </TabsTrigger>
          <TabsTrigger value="stats">
            <span className="inline-flex items-center gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" />
              覆盖率统计
            </span>
          </TabsTrigger>
          <TabsTrigger value="logs">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5" />
              推荐日志
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="scene-weights" className="mt-4">
          <SceneWeightsSection />
        </TabsContent>
        <TabsContent value="weights" className="mt-4">
          <WeightsSection />
        </TabsContent>
        <TabsContent value="evaluation" className="mt-4">
          <EvaluationSection />
        </TabsContent>
        <TabsContent value="stats" className="mt-4">
          <StatsSection />
        </TabsContent>
        <TabsContent value="logs" className="mt-4">
          <LogsSection />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SceneWeightsSection() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Record<string, RecommendationSceneWeightRequest>>({});
  const sceneQuery = useQuery({
    queryKey: queryKeys.adminRecommendationSceneWeights,
    queryFn: adminService.sceneWeights,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!sceneQuery.data) return;
    const next: Record<string, RecommendationSceneWeightRequest> = {};
    sceneQuery.data.forEach((scene) => {
      next[scene.scene] = {
        scene: scene.scene,
        contentWeight: scene.contentWeight,
        popularityWeight: scene.popularityWeight,
        festivalWeight: scene.festivalWeight,
        ratingWeight: scene.ratingWeight,
        enabled: scene.enabled,
      };
    });
    setDraft(next);
  }, [sceneQuery.data]);

  const mutation = useMutation({
    mutationFn: adminService.saveSceneWeights,
    onSuccess: (saved) => {
      toast.success("场景权重已保存", "后续各入口推荐请求会使用对应场景权重。");
      const next: Record<string, RecommendationSceneWeightRequest> = {};
      saved.forEach((scene) => {
        next[scene.scene] = {
          scene: scene.scene,
          contentWeight: scene.contentWeight,
          popularityWeight: scene.popularityWeight,
          festivalWeight: scene.festivalWeight,
          ratingWeight: scene.ratingWeight,
          enabled: scene.enabled,
        };
      });
      setDraft(next);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.adminRecommendationSceneWeights,
      });
    },
    onError: (error) => toast.error("场景权重保存失败", getErrorMessage(error)),
  });

  const scenes = sceneQuery.data ?? [];
  const currentFor = (scene: RecommendationSceneWeightVO) => draft[scene.scene] ?? scene;
  const valid = scenes.every((scene) => weightsValid(currentFor(scene)));
  const dirty = scenes.some((scene) => {
    const current = draft[scene.scene];
    if (!current) return false;
    return (
      round3(current.contentWeight) !== round3(scene.contentWeight) ||
      round3(current.popularityWeight) !== round3(scene.popularityWeight) ||
      round3(current.festivalWeight) !== round3(scene.festivalWeight) ||
      round3(current.ratingWeight) !== round3(scene.ratingWeight) ||
      (current.enabled ?? true) !== scene.enabled
    );
  });

  const updateField = (
    scene: RecommendationSceneWeightVO,
    patch: Partial<RecommendationSceneWeightRequest>,
  ) => {
    setDraft((previous) => ({
      ...previous,
      [scene.scene]: {
        ...(previous[scene.scene] ?? scene),
        ...patch,
        scene: scene.scene,
      },
    }));
  };

  if (sceneQuery.isLoading) {
    return (
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-80 w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  if (sceneQuery.isError) {
    return (
      <ErrorState
        title="场景权重没送到"
        description={getErrorMessage(sceneQuery.error)}
        onRetry={() => void sceneQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <section className="ui-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">场景权重配置</h2>
            <p className="mt-1 max-w-3xl text-[11px] leading-relaxed text-muted-foreground">
              首页、全部花礼、智能推荐与商品详情分别使用独立权重；关闭某个场景后会回退到兜底权重。
              商品详情以当前商品为种子，不会重复推荐当前商品。
            </p>
          </div>
          <Badge variant={valid ? "success" : "destructive"}>
            {valid ? "全部场景和 = 1" : "存在权重和不为 1 的场景"}
          </Badge>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        {scenes.map((scene) => {
          const current = currentFor(scene);
          const sum = weightsSum(current);
          const sceneValid = weightsValid(current);
          return (
            <article key={scene.scene} className="ui-card p-4 md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold tracking-tight">{scene.sceneLabel}</h3>
                    <Badge variant={current.enabled ? "secondary" : "outline"}>
                      {current.enabled ? "启用" : "已关闭"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {sceneDescriptions[scene.scene] ?? scene.scene}
                  </p>
                </div>
                <Switch
                  checked={current.enabled ?? true}
                  onCheckedChange={(checked) => updateField(scene, { enabled: checked })}
                  label={`${scene.sceneLabel}启用状态`}
                />
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {weightFields.map((field) => {
                  const value = current[field.key];
                  return (
                    <div key={field.key} className="rounded-lg border border-border/60 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <Label
                          htmlFor={`scene-${scene.scene}-${field.key}`}
                          className="text-[11px]"
                        >
                          {field.label}
                        </Label>
                        <Input
                          id={`scene-${scene.scene}-${field.key}`}
                          type="number"
                          min={0}
                          max={1}
                          step={0.001}
                          value={value}
                          onChange={(event) => {
                            const next = Number(event.target.value);
                            updateField(scene, {
                              [field.key]: Number.isFinite(next)
                                ? Math.min(1, Math.max(0, next))
                                : 0,
                            });
                          }}
                          className="h-7 w-20 text-right font-mono-ui text-[11px]"
                        />
                      </div>
                      <RangeSlider
                        min={0}
                        max={1}
                        step={0.001}
                        value={value}
                        onChange={(next) => updateField(scene, { [field.key]: next })}
                        className="mt-2 w-full"
                        aria-label={`${scene.sceneLabel}${field.label}权重`}
                      />
                      <p className="mt-1 text-[10px] text-muted-foreground">{field.description}</p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateField(scene, normalizeWeights(current))
                  }
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  归一化
                </Button>
                <span className={sceneValid ? "text-[11px] text-muted-foreground" : "text-[11px] text-destructive"}>
                  当前总和 {sum.toFixed(3)}
                  {scene.seedRequired ? " · 需要种子商品" : ""}
                  {scene.maxPerCategory > 0 ? ` · 每类最多 ${scene.maxPerCategory} 件` : ""}
                </span>
              </div>
              {!sceneValid ? (
                <p className="mt-2 rounded-md border border-destructive/30 bg-destructive/[0.04] px-3 py-2 text-[11px] text-destructive">
                  该场景权重之和需要等于 1，可点击「归一化」自动调整。
                </p>
              ) : null}
              {scene.updatedAt ? (
                <p className="mt-2 text-[10px] text-muted-foreground">
                  最近更新 {formatDateTime(scene.updatedAt)}
                  {scene.updatedBy
                    ? ` · 操作人 ${updatedByLabel(scene.updatedByName, scene.updatedBy)}`
                    : ""}
                </p>
              ) : null}
            </article>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Button
          size="sm"
          onClick={() =>
            mutation.mutate({
              scenes: scenes.map((scene) => {
                const current = currentFor(scene);
                return {
                  scene: scene.scene,
                  contentWeight: current.contentWeight,
                  popularityWeight: current.popularityWeight,
                  festivalWeight: current.festivalWeight,
                  ratingWeight: current.ratingWeight,
                  enabled: current.enabled,
                };
              }),
            })
          }
          loading={mutation.isPending}
          disabled={!valid || !dirty}
        >
          <Save className="h-3.5 w-3.5" />
          保存全部场景
        </Button>
      </div>
    </div>
  );
}

function WeightsSection() {
  const queryClient = useQueryClient();
  const [weights, setWeights] = useState<RecommendationWeightRequest | null>(null);
  const weightsQuery = useQuery({
    queryKey: queryKeys.adminRecommendationWeights,
    queryFn: adminService.weights,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!weightsQuery.data) return;
    const data = weightsQuery.data;
    setWeights({
      contentWeight: data.contentWeight,
      popularityWeight: data.popularityWeight,
      festivalWeight: data.festivalWeight,
      ratingWeight: data.ratingWeight,
    });
  }, [weightsQuery.data]);

  const mutation = useMutation({
    mutationFn: (body: RecommendationWeightRequest) => adminService.saveWeights(body),
    onSuccess: (saved) => {
      toast.success("推荐权重已保存", "后续推荐请求会使用新权重。");
      setWeights({
        contentWeight: saved.contentWeight,
        popularityWeight: saved.popularityWeight,
        festivalWeight: saved.festivalWeight,
        ratingWeight: saved.ratingWeight,
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.adminRecommendationWeights,
      });
    },
    onError: (error) => toast.error("权重保存失败", getErrorMessage(error)),
  });

  const current = weights ?? weightsQuery.data ?? defaultWeights;
  const sum = weightsSum(current);
  const valid = weightsValid(current);
  const changed =
    weightsQuery.data &&
    (round3(weightsQuery.data.contentWeight) !== round3(current.contentWeight) ||
      round3(weightsQuery.data.popularityWeight) !== round3(current.popularityWeight) ||
      round3(weightsQuery.data.festivalWeight) !== round3(current.festivalWeight) ||
      round3(weightsQuery.data.ratingWeight) !== round3(current.ratingWeight));

  if (weightsQuery.isLoading) {
    return (
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Skeleton className="h-80 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  if (weightsQuery.isError) {
    return (
      <ErrorState
        title="推荐权重没送到"
        description={getErrorMessage(weightsQuery.error)}
        onRetry={() => void weightsQuery.refetch()}
      />
    );
  }

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1fr_320px]">
      <section className="ui-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight">推荐权重</h2>
          <Badge variant={valid ? "success" : "destructive"}>
            当前总和 {sum.toFixed(3)}
          </Badge>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          四项权重各取 0-1，四舍五入到 3 位小数后必须严格等于 1；原始和偏差也不能超过 0.001。
        </p>

        <div className="mt-5 space-y-5">
          {weightFields.map((field) => {
            const value = current[field.key];
            return (
              <div key={field.key}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Label htmlFor={`weight-${field.key}`} className="text-xs">
                      {field.label}
                    </Label>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {field.description}
                    </p>
                  </div>
                  <Input
                    id={`weight-${field.key}`}
                    type="number"
                    min={0}
                    max={1}
                    step={0.001}
                    value={value}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      setWeights((previous) => ({
                        ...(previous ?? current),
                        [field.key]: Number.isFinite(next)
                          ? Math.min(1, Math.max(0, next))
                          : 0,
                      }));
                    }}
                    className="h-8 w-24 text-right font-mono-ui text-xs"
                  />
                </div>
                <RangeSlider
                  min={0}
                  max={1}
                  step={0.001}
                  value={value}
                  onChange={(next) => {
                    setWeights((previous) => ({
                      ...(previous ?? current),
                      [field.key]: next,
                    }));
                  }}
                  className="mt-2 w-full"
                  aria-label={`${field.label}权重`}
                />
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setWeights(normalizeWeights(current))}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              归一化
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setWeights({ ...defaultWeights })}
            >
              填入默认值
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (weightsQuery.data) setWeights(toWeightRequest(weightsQuery.data));
              }}
              disabled={!changed}
            >
              还原修改
            </Button>
          </div>
          <Button
            size="sm"
            onClick={() => mutation.mutate(current)}
            loading={mutation.isPending}
            disabled={!valid || !changed}
          >
            <Save className="h-3.5 w-3.5" />
            保存权重
          </Button>
        </div>

        {!valid ? (
          <p className="mt-3 rounded-md border border-destructive/30 bg-destructive/[0.04] px-3 py-2 text-xs text-destructive">
            权重之和需要等于 1。当前为 {sum.toFixed(3)}，可以点击「归一化」自动调整。
          </p>
        ) : null}
      </section>

      <aside className="space-y-4">
        <section className="ui-card p-4">
          <h2 className="text-sm font-semibold tracking-tight">权重说明</h2>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            推荐分数由内容相似度、热度、节日季节匹配与评分加权得到。修改只影响后续请求，
            历史推荐日志不会变化。
          </p>
          <div className="mt-3 space-y-2">
            {weightFields.map((field) => (
              <div key={field.key} className="flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">{field.label}</span>
                <span className="font-medium tabular">{formatPercent(current[field.key])}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="ui-card p-4">
          <h2 className="text-sm font-semibold tracking-tight">最近更新</h2>
          {weightsQuery.data ? (
            <dl className="mt-2 space-y-2 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">操作人</dt>
                <dd>
                  {updatedByLabel(weightsQuery.data.updatedByName, weightsQuery.data.updatedBy)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">更新时间</dt>
                <dd className="tabular">
                  {formatDateTime(weightsQuery.data.updatedAt)}
                </dd>
              </div>
            </dl>
          ) : null}
          <p className="mt-3 rounded-md bg-muted/60 px-2.5 py-2 text-[11px] text-muted-foreground">
            默认权重：内容 0.4 · 热度 0.2 · 节日 0.25 · 评分 0.15
          </p>
        </section>
      </aside>
    </div>
  );
}

function EvaluationSection() {
  const [selectedScene, setSelectedScene] = useState<RecommendationScene>("home");
  const evaluation = useQuery({
    queryKey: queryKeys.adminRecommendationEvaluation,
    queryFn: adminService.evaluation,
    staleTime: 60_000,
  });

  if (evaluation.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  if (evaluation.isError) {
    return (
      <ErrorState
        title="推荐评估没送到"
        description={getErrorMessage(evaluation.error)}
        onRetry={() => void evaluation.refetch()}
      />
    );
  }

  const evalData = evaluation.data;
  const scenes = evalData?.scenes ?? [];
  const activeScene = scenes.find((scene) => scene.scene === selectedScene) ?? scenes[0];

  return (
    <div className="space-y-4">
      <section className="ui-card p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">四场景 × 五画像离线评估</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              共 {formatNumber(evalData?.totalProducts)} 件在售商品；每个场景使用当前保存的场景权重，
              评估同一组五类画像。
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            loading={evaluation.isFetching}
            onClick={() => void evaluation.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            重新评估
          </Button>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5 text-[10px] leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <dl className="grid flex-1 grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="font-medium text-foreground">命中率</dt>
            <dd>前10个推荐中至少有一个相关商品即命中；当前每个画像只有1个案例，所以画像命中率为 0% 或 100%，场景命中率是5个画像命中率的平均值。</dd>
            <dt className="font-medium text-foreground">精确率</dt>
            <dd>前10个推荐中相关商品数 / 实际推荐商品数，越高说明推荐越准。</dd>
            <dt className="font-medium text-foreground">召回率</dt>
            <dd>前10个推荐中相关商品数 / 全站在售相关商品数，越高说明相关商品找得越全。</dd>
            <dt className="font-medium text-foreground">覆盖率</dt>
            <dd>该场景五画像前10推荐并集 / 在售商品数；仅表示推荐广度，需与精确率/召回率一起看。</dd>
          </dl>
        </div>

        {scenes.length > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {scenes.map((scene) => {
              const active = activeScene?.scene === scene.scene;
              return (
                <button
                  key={scene.scene}
                  type="button"
                  onClick={() => setSelectedScene(scene.scene)}
                  className={cn(
                    "rounded-lg border p-3.5 text-left transition-colors",
                    active
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border/60 hover:bg-muted/25",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold">{scene.sceneLabel}</h3>
                      <p className="mt-0.5 line-clamp-2 text-[10px] text-muted-foreground">
                        {sceneDescriptions[scene.scene] ?? scene.scene}
                      </p>
                    </div>
                    {scene.seedRequired ? (
                      <Badge variant="outline">种子</Badge>
                    ) : null}
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-1.5 text-center">
                    <div className="rounded-md bg-muted/50 px-1.5 py-1.5">
                      <dt className="text-[9px] text-muted-foreground">精确率</dt>
                      <dd className="mt-0.5 text-[11px] font-medium tabular">
                        {formatPercent(scene.precisionAt10)}
                      </dd>
                    </div>
                    <div className="rounded-md bg-muted/50 px-1.5 py-1.5">
                      <dt className="text-[9px] text-muted-foreground">召回率</dt>
                      <dd className="mt-0.5 text-[11px] font-medium tabular">
                        {formatPercent(scene.recallAt10)}
                      </dd>
                    </div>
                    <div className="rounded-md bg-muted/50 px-1.5 py-1.5">
                      <dt className="text-[9px] text-muted-foreground">覆盖</dt>
                      <dd className="mt-0.5 text-[11px] font-medium tabular">
                        {formatPercent(scene.coverage)}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-2 text-[10px] text-muted-foreground">
                    {formatNumber(scene.cases)} 个案例 · 命中率 {formatPercent(scene.hitRate)}
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState title="暂无可评估场景" description="请检查推荐配置后重试。" />
        )}

        {activeScene ? (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
              <span className="font-medium text-foreground">{activeScene.sceneLabel}</span>
              <span>内容 {formatPercent(activeScene.weights.contentWeight)}</span>
              <span>热度 {formatPercent(activeScene.weights.popularityWeight)}</span>
              <span>节日 {formatPercent(activeScene.weights.festivalWeight)}</span>
              <span>评分 {formatPercent(activeScene.weights.ratingWeight)}</span>
              <span>
                每类上限{" "}
                {activeScene.maxPerCategory === 0 ? "不限" : activeScene.maxPerCategory}
              </span>
              {activeScene.seedRequired ? (
                <span>每个画像使用首个相关商品作为种子，无匹配时回退首个在售商品</span>
              ) : null}
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {activeScene.personas.map((persona) => {
                const recommendedProducts = [...(persona.recommendedProducts ?? [])].sort(
                  (a, b) => Number(b.relevant) - Number(a.relevant),
                );
                return (
                  <article
                    key={`${activeScene.scene}-${persona.name}`}
                    className="rounded-lg border border-border/60 p-3.5 transition-colors hover:bg-muted/25"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-semibold">{persona.name}</h3>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {persona.description} · {formatNumber(persona.cases)} 个案例
                        </p>
                      </div>
                      <Badge variant={persona.coldStart ? "warning" : "secondary"}>
                        {persona.coldStart ? "冷启动" : "常规"}
                      </Badge>
                    </div>
                    <dl className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                      <div className="rounded-md bg-muted/50 px-1.5 py-1.5">
                        <dt className="text-[9px] text-muted-foreground">命中率</dt>
                        <dd className="mt-0.5 text-[11px] font-medium tabular">
                          {formatPercent(persona.hitRate)}
                        </dd>
                      </div>
                      <div className="rounded-md bg-muted/50 px-1.5 py-1.5">
                        <dt className="text-[9px] text-muted-foreground">相关商品</dt>
                        <dd className="mt-0.5 text-[11px] font-medium tabular">
                          {formatNumber(persona.relevantCount)} / {formatNumber(persona.itemCount)}
                        </dd>
                      </div>
                      <div className="rounded-md bg-muted/50 px-1.5 py-1.5">
                        <dt className="text-[9px] text-muted-foreground">精确率</dt>
                        <dd className="mt-0.5 text-[11px] font-medium tabular">
                          {formatPercent(persona.precisionAt10)}
                        </dd>
                      </div>
                      <div className="rounded-md bg-muted/50 px-1.5 py-1.5">
                        <dt className="text-[9px] text-muted-foreground">召回率</dt>
                        <dd className="mt-0.5 text-[11px] font-medium tabular">
                          {formatPercent(persona.recallAt10)}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-3">
                      <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
                        <span>前10精确率</span>
                        <span className="tabular">{formatPercent(persona.precisionAt10)}</span>
                      </div>
                      <Progress value={persona.precisionAt10 * 100} />
                    </div>
                    {persona.seedProductId ? (
                      <p className="mt-2.5 text-[10px] text-muted-foreground">
                        种子商品：<SeedProductName id={persona.seedProductId} />
                      </p>
                    ) : null}
                    {persona.sampleReason ? (
                      <p className="mt-2.5 line-clamp-2 rounded-md bg-muted/40 px-2 py-1.5 text-[10px] text-muted-foreground">
                        示例理由：{persona.sampleReason}
                      </p>
                    ) : null}
                    <div className="mt-2.5 border-t border-border/60 pt-2">
                      <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                        <span>推荐商品</span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                          相关优先
                        </span>
                      </div>
                      {recommendedProducts.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {recommendedProducts.map((product) => (
                            <span
                              key={`${persona.name}-${product.id}`}
                              data-evaluation-product
                              data-relevant={product.relevant ? "true" : "false"}
                              title={product.relevant ? `相关商品：${product.name}` : product.name}
                              className={cn(
                                "max-w-full truncate rounded-full border px-2 py-0.5 text-[10px]",
                                product.relevant
                                  ? "border-primary/40 bg-primary/10 font-medium text-primary"
                                  : "border-border/60 bg-background/60 text-muted-foreground",
                              )}
                            >
                              {product.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-1.5 text-[10px] text-muted-foreground">暂无推荐商品</p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : null}

        <p className="mt-3 text-[10px] text-muted-foreground">
          评估生成于 {formatDateTime(evalData?.generatedAt)}
        </p>
      </section>
    </div>
  );
}

function StatsSection() {
  const stats = useQuery({
    queryKey: queryKeys.adminRecommendationStats,
    queryFn: adminService.recommendationStats,
    staleTime: 60_000,
  });
  const topRecommendedProducts = stats.data?.topRecommendedProducts ?? [];
  const topProductQueries = useQueries({
    queries: topRecommendedProducts.map((product) => {
      const productId = Number(product.productId);
      return {
        queryKey: queryKeys.adminProduct(productId),
        queryFn: () => adminService.product(productId),
        enabled: Number.isInteger(productId) && productId > 0,
        retry: false,
        staleTime: 60_000,
      };
    }),
  });

  if (stats.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  if (stats.isError) {
    return (
      <ErrorState
        title="推荐覆盖率没送到"
        description={getErrorMessage(stats.error)}
        onRetry={() => void stats.refetch()}
      />
    );
  }

  const statsData = stats.data;
  const onSaleCount = statsData?.onSaleProducts ?? 0;
  const coveredCount = Math.min(
    onSaleCount,
    Math.round((statsData?.coverage ?? 0) * onSaleCount),
  );
  const uncoveredCount = Math.max(onSaleCount - coveredCount, 0);
  const coverageSlices = [
    { name: "已覆盖", value: coveredCount, color: "var(--primary)" },
    { name: "未覆盖", value: uncoveredCount, color: "var(--muted)" },
  ];
  const coveragePieData = coverageSlices.filter((slice) => slice.value > 0);
  const recommendationFrequencyData = topRecommendedProducts.map((product, index) => ({
    name: topProductQueries[index]?.data?.name ?? `商品 #${product.productId}`,
    count: product.recommendationCount,
  }));

  return (
    <div className="space-y-4">
      <section className="ui-card p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">推荐覆盖率</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              近 30 天窗口；匿名请求计入总请求，但不计入去重用户；覆盖率仅统计在售商品。
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            loading={stats.isFetching}
            onClick={() => void stats.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            刷新
          </Button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <EvalStat
            icon={Activity}
            label="近 30 天请求"
            value={formatNumber(statsData?.totalRequests)}
          />
          <EvalStat
            icon={UserRound}
            label="去重用户数"
            value={formatNumber(statsData?.distinctUsers)}
          />
          <EvalStat
            icon={Sparkles}
            label="推荐过的商品"
            value={formatNumber(statsData?.distinctRecommendedProducts)}
          />
          <EvalStat
            icon={Target}
            label="推荐覆盖率"
            value={formatPercent(statsData?.coverage)}
          />
          <EvalStat
            icon={BarChart3}
            label="在售商品数"
            value={formatNumber(statsData?.onSaleProducts)}
          />
        </div>

        <div className="mt-4 grid gap-4 rounded-xl border border-border/60 bg-muted/20 p-4 md:grid-cols-[220px_1fr] md:items-center">
          <div className="relative mx-auto h-48 w-full max-w-[220px]">
            {onSaleCount > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={coveragePieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={54}
                    outerRadius={82}
                    startAngle={90}
                    endAngle={-270}
                    paddingAngle={2}
                    stroke="var(--card)"
                    strokeWidth={2}
                  >
                    {coveragePieData.map((slice) => (
                      <Cell key={slice.name} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    formatter={(value: number, name: string) => [
                      `${formatNumber(value)} 件`,
                      name,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : null}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold tabular">
                {formatPercent(statsData?.coverage)}
              </span>
              <span className="text-[10px] text-muted-foreground">在售商品覆盖率</span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold">在售商品覆盖分布</h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              近 30 天被推荐过的在售商品与尚未被推荐的商品数量。
            </p>
            <div className="mt-3 space-y-2">
              {coverageSlices.map((slice) => (
                <div
                  key={slice.name}
                  className="flex items-center gap-2 rounded-lg bg-card/60 px-3 py-2"
                >
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="text-[11px]">{slice.name}</span>
                  <span className="ml-auto text-[11px] text-muted-foreground tabular">
                    {formatNumber(slice.value)} 件 ·{" "}
                    {formatPercent(onSaleCount > 0 ? slice.value / onSaleCount : 0)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="ui-card p-4">
        <h2 className="text-sm font-semibold tracking-tight">近 30 天高频推荐商品</h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          商品名称来自管理员商品详情接口，获取失败时回退显示商品 ID。
        </p>
        {(statsData?.topRecommendedProductIds.length ?? 0) > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {statsData?.topRecommendedProductIds.map((id) => (
              <RecommendedProductChip key={id} id={id} />
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">暂无高频推荐商品。</p>
        )}
        {recommendationFrequencyData.length > 0 ? (
          <div className="mt-4 border-t border-border/60 pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-xs font-semibold">推荐次数分布</h3>
              <span className="text-[10px] text-muted-foreground">
                按近 30 天推荐日志统计
              </span>
            </div>
            <div className="mt-2 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={recommendationFrequencyData}
                  margin={{ top: 18, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    height={52}
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                    angle={-18}
                    textAnchor="end"
                    tickFormatter={(value: string) =>
                      value.length > 9 ? `${value.slice(0, 9)}…` : value
                    }
                  />
                  <YAxis
                    allowDecimals={false}
                    width={36}
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                    formatter={(value: number) => [
                      `${formatNumber(value)} 次`,
                      "推荐次数",
                    ]}
                  />
                  <Bar
                    dataKey="count"
                    name="推荐次数"
                    fill="var(--primary)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={64}
                  >
                    <LabelList
                      dataKey="count"
                      position="top"
                      fill="var(--muted-foreground)"
                      fontSize={10}
                      formatter={(value: number) => formatNumber(value)}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function useAdminProduct(id: number) {
  return useQuery({
    queryKey: queryKeys.adminProduct(id),
    queryFn: () => adminService.product(id),
    enabled: Number.isInteger(id) && id > 0,
    retry: false,
    staleTime: 60_000,
  });
}

function SeedProductName({ id }: { id: number }) {
  const query = useAdminProduct(id);
  const label = query.data?.name ?? `商品 #${id}`;
  return (
    <span className="font-medium text-foreground" title={`商品 #${id}`}>
      {label}
    </span>
  );
}

function RecommendedProductChip({ id, compact = false }: { id: string; compact?: boolean }) {
  const productId = Number(id);
  const query = useAdminProduct(productId);
  const label = query.data?.name ?? `商品 #${id}`;
  const to = query.data?.name
    ? `/admin/products?keyword=${encodeURIComponent(query.data.name)}`
    : `/products/${id}`;
  return (
    <Link
      to={to}
      className={cn(
        "max-w-56 truncate rounded-full border border-border text-muted-foreground hover:border-primary/40 hover:text-primary",
        compact ? "max-w-28 px-1.5 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]",
      )}
      title={label}
    >
      {label}
    </Link>
  );
}

function LogsSection() {
  const [searchParams, setSearchParams] = useSearchParams();
  const keywordParam = searchParams.get("keyword") ?? "";
  const [draft, setDraft] = useState({
    keyword: keywordParam,
    scene: "",
    start: "",
    end: "",
  });
  const [filters, setFilters] = useState(draft);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(LOG_PAGE_SIZE);
  const [detail, setDetail] = useState<RecommendationLogVO | null>(null);

  const syncKeywordParam = (keyword: string) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        const trimmed = keyword.trim();
        if (trimmed) next.set("keyword", trimmed);
        else next.delete("keyword");
        return next;
      },
      { replace: true },
    );
  };

  const applyKeyword = (keyword: string) => {
    setDraft((current) => ({ ...current, keyword }));
    setFilters((current) => ({ ...current, keyword }));
    setPage(1);
    syncKeywordParam(keyword);
  };

  useEffect(() => {
    setDraft((current) => ({ ...current, keyword: keywordParam }));
    setFilters((current) => ({ ...current, keyword: keywordParam }));
    setPage(1);
  }, [keywordParam]);

  const params = useMemo<RecommendationLogQuery>(() => {
    const query: RecommendationLogQuery = { page, size: pageSize };
    if (filters.keyword.trim()) query.keyword = filters.keyword.trim();
    if (filters.scene) query.scene = filters.scene;
    if (filters.start) query.start = `${filters.start}T00:00:00`;
    if (filters.end) query.end = `${filters.end}T23:59:59`;
    return query;
  }, [page, pageSize, filters]);

  const query = useQuery({
    queryKey: queryKeys.adminRecommendationLogs(params),
    queryFn: () => adminService.recommendationLogs(params),
    placeholderData: (previous) => previous,
  });

  const activeFilters = [filters.keyword, filters.scene, filters.start, filters.end].filter(
    Boolean,
  ).length;
  const records = query.data?.records ?? [];

  return (
    <div className="space-y-4">
      <div className="ui-card p-4">
        <form
          className="grid gap-2 sm:grid-cols-2 xl:grid-cols-12"
          onSubmit={(event) => {
            event.preventDefault();
            setFilters(draft);
            setPage(1);
            syncKeywordParam(draft.keyword);
          }}
        >
          <div className="xl:col-span-3">
            <Label htmlFor="log-keyword" className="sr-only">
              搜索推荐日志
            </Label>
            <Input
              id="log-keyword"
              value={draft.keyword}
              onChange={(event) =>
                setDraft((current) => ({ ...current, keyword: event.target.value }))
              }
              placeholder="用户昵称、场景、季节或节日"
              className="h-9 text-xs"
            />
          </div>
          <div className="xl:col-span-3">
            <Label htmlFor="log-scene" className="sr-only">
              推荐场景
            </Label>
            <CustomSelect
              id="log-scene"
              value={draft.scene}
              onChange={(value) =>
                setDraft((current) => ({ ...current, scene: value }))
              }
              options={LOG_SCENE_OPTIONS}
              placeholder="全部场景"
            />
          </div>
          <div className="xl:col-span-2">
            <Label htmlFor="log-start" className="sr-only">
              开始日期
            </Label>
            <DatePicker
              id="log-start"
              value={draft.start}
              onChange={(next) => setDraft((current) => ({ ...current, start: next }))}
              placeholder="开始日期"
              className="h-9 text-xs"
              aria-label="开始日期"
            />
          </div>
          <div className="xl:col-span-2">
            <Label htmlFor="log-end" className="sr-only">
              结束日期
            </Label>
            <DatePicker
              id="log-end"
              value={draft.end}
              onChange={(next) => setDraft((current) => ({ ...current, end: next }))}
              placeholder="结束日期"
              className="h-9 text-xs"
              aria-label="结束日期"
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
              onClick={() => {
                const empty = { keyword: "", scene: "", start: "", end: "" };
                setDraft(empty);
                setFilters(empty);
                setPage(1);
                syncKeywordParam("");
              }}
            >
              <RotateCcw className="h-4 w-4" />
              重置
            </Button>
          </div>
        </form>
      </div>

      <TableCard
        storageKey="admin-recommendation-logs"
        leading={
          <>
            <Activity className="h-3.5 w-3.5" />
            共 {formatNumber(query.data?.total)} 条推荐请求
          </>
        }
        description="匿名请求的 userId 为空"
        actions={
          <CsvExportButton
            path="/admin/recommendations/logs/export"
            query={params}
            disabled={!query.data?.total}
          />
        }
        onRefresh={() => query.refetch()}
        refreshing={query.isFetching}
      >
        {query.isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState
            title="推荐日志没送到"
            description={getErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : records.length === 0 ? (
          <EmptyState
            icon={Activity}
            title={activeFilters > 0 ? "没有符合筛选条件的日志" : "还没有推荐日志"}
            description={
              activeFilters > 0
                ? "试试清除筛选条件，或换一个用户昵称、场景、季节、节日或时间范围。"
                : "用户访问推荐页后，请求记录会出现在这里。"
            }
            bare
          />
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <TR>
                  <TH>时间</TH>
                  <TH>用户</TH>
                  <TH>场景</TH>
                  <TH>季节 / 节日</TH>
                  <TH>冷启动</TH>
                  <TH>推荐商品</TH>
                  <TH className="pr-5 text-right">详情</TH>
                </TR>
              </THead>
              <TBody>
                {records.map((log) => {
                  const productIds = log.productIds
                    ? log.productIds.split(",").map((id) => id.trim()).filter(Boolean)
                    : [];
                  return (
                    <TR key={log.id}>
                      <TD className="whitespace-nowrap py-3 text-[11px] text-muted-foreground tabular">
                        {formatDateTime(log.createdAt)}
                      </TD>
                      <TD className="text-xs">
                        {log.userId ? (
                          <div className="flex min-w-0 flex-col">
                            {log.userNickname ? (
                              <Link
                                to={`/admin/recommendations?keyword=${encodeURIComponent(log.userNickname)}`}
                                onClick={() => applyKeyword(log.userNickname ?? "")}
                                className="truncate text-primary hover:underline"
                              >
                                {log.userNickname}
                              </Link>
                            ) : (
                              <span className="truncate">用户 #{log.userId}</span>
                            )}
                            <span className="text-[10px] text-muted-foreground tabular">
                              #{log.userId}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">匿名</span>
                        )}
                      </TD>
                      <TD>
                        <Badge variant="outline">{log.sceneLabel || log.scene || "默认场景"}</Badge>
                      </TD>
                      <TD className="text-xs text-muted-foreground">
                        {log.seasonLabel || log.season}
                        {log.festival ? ` · ${log.festival}` : ""}
                      </TD>
                      <TD>
                        <Badge variant={log.coldStart ? "warning" : "secondary"}>
                          {log.coldStart ? "是" : "否"}
                        </Badge>
                      </TD>
                      <TD>
                        <div className="flex max-w-64 flex-wrap gap-1">
                          {productIds.slice(0, 4).map((id) => (
                            <RecommendedProductChip key={id} id={id} compact />
                          ))}
                          {productIds.length > 4 ? (
                            <span className="text-[10px] text-muted-foreground">
                              +{productIds.length - 4}
                            </span>
                          ) : null}
                          {productIds.length === 0 ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : null}
                        </div>
                      </TD>
                      <TD className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => setDetail(log)}
                        >
                          查看
                        </Button>
                      </TD>
                    </TR>
                  );
                })}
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

      <Dialog
        open={Boolean(detail)}
        onOpenChange={(open) => !open && setDetail(null)}
        title={`推荐日志 #${detail?.id ?? ""}`}
        description={
          detail
            ? `${formatDateTime(detail.createdAt)} · ${
                detail.sceneLabel || detail.scene || "默认场景"
              } · ${detail.coldStart ? "冷启动" : "常规推荐"}`
            : undefined
        }
        size="lg"
        footer={
          <Button variant="outline" size="sm" onClick={() => setDetail(null)}>
            关闭
          </Button>
        }
      >
        {detail ? (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border/60 bg-muted/30 p-3 text-xs sm:grid-cols-4">
              <div>
                <dt className="text-[10px] text-muted-foreground">用户</dt>
                <dd className="mt-0.5">
                  {detail.userNickname || (detail.userId ? `用户 #${detail.userId}` : "匿名")}
                  {detail.userNickname && detail.userId ? (
                    <span className="ml-1 text-[10px] text-muted-foreground tabular">
                      #{detail.userId}
                    </span>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-muted-foreground">场景</dt>
                <dd className="mt-0.5">{detail.sceneLabel || detail.scene || "默认场景"}</dd>
              </div>
              <div>
                <dt className="text-[10px] text-muted-foreground">季节</dt>
                <dd className="mt-0.5">{detail.seasonLabel || detail.season}</dd>
              </div>
              <div>
                <dt className="text-[10px] text-muted-foreground">节日</dt>
                <dd className="mt-0.5">{detail.festival || "—"}</dd>
              </div>
            </dl>
            <div>
              <h3 className="text-xs font-semibold">推荐商品</h3>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(detail.productIds ?? "")
                  .split(",")
                  .map((id) => id.trim())
                  .filter(Boolean)
                  .map((id) => (
                    <RecommendedProductChip key={id} id={id} />
                  ))}
                {!detail.productIds ? (
                  <span className="text-xs text-muted-foreground">—</span>
                ) : null}
              </div>
            </div>
            <JsonBlock label="权重快照 weightsJson" value={detail.weightsJson} />
            <JsonBlock label="推荐明细 detailJson" value={detail.detailJson} />
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

function JsonBlock({ label, value }: { label: string; value?: string }) {
  let formatted = "—";
  if (value) {
    try {
      formatted = JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      formatted = value;
    }
  }
  return (
    <div>
      <h3 className="text-xs font-semibold">{label}</h3>
      <pre className="mt-1.5 max-h-52 overflow-auto rounded-lg bg-muted/60 p-3 font-mono-ui text-[11px] leading-relaxed">
        {formatted}
      </pre>
    </div>
  );
}

function EvalStat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
}) {
  return (
    <div className="ui-card flex items-center gap-2.5 px-3.5 py-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] tracking-wide text-muted-foreground uppercase">{label}</p>
        <p className="mt-0.5 truncate text-sm font-semibold tracking-tight tabular">{value}</p>
      </div>
    </div>
  );
}
