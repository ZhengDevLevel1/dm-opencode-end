import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Info,
  Layers,
  PieChart as PieChartIcon,
  Plus,
  Search,
  Sparkles,
  TicketPercent,
  Trash2,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartSelectionPicker, CHART_SELECTION_LIMIT } from "@/components/domain/chart-selection-picker";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CsvExportButton } from "@/components/ui/csv-export-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListSearch } from "@/components/ui/list-search";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableWrap, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { TableCard } from "@/components/ui/table-toolbar";
import { Textarea } from "@/components/ui/textarea";
import { useStaffCouponCustomersQuery, useCouponQuantityLimitQuery } from "@/hooks/queries";
import { useStaffMenuAccess } from "@/hooks/use-staff-menu";
import { useClientPagination } from "@/hooks/use-client-pagination";
import { getErrorMessage } from "@/lib/api-client";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { DURATION, EASE_OUT_SOFT } from "@/lib/motion";
import { PAGE_SIZE_OPTIONS } from "@/lib/page-size-options";
import { queryKeys } from "@/lib/query-keys";
import { staffService } from "@/lib/services";
import { toast } from "@/stores/toast";
import { useUiStore } from "@/stores/ui";
import type {
  CouponDistributionAudience,
  CouponDistributionSaveRequest,
  CouponDistributionVO,
  CouponVO,
} from "@/types/api";

const audienceOptions = [
  { value: "ALL", label: "全部用户" },
  { value: "NEW", label: "新注册用户" },
  { value: "SPECIFIED", label: "指定用户" },
];

const roleBadgeMeta = {
  STAFF: {
    label: "店员",
    className: "bg-sky-500/10 text-sky-700 ring-sky-500/20 dark:text-sky-300",
  },
  ADMIN: {
    label: "管理员",
    className: "bg-violet-500/10 text-violet-700 ring-violet-500/20 dark:text-violet-300",
  },
  CUSTOMER: {
    label: "用户",
    className: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300",
  },
} as const;

const roleBadgeList = Object.values(roleBadgeMeta);

function roleBadgeFor(role?: string) {
  return roleBadgeMeta[role as keyof typeof roleBadgeMeta] ?? roleBadgeMeta.CUSTOMER;
}

const CUSTOM_CLAIM_VALUE = "custom";
const MAX_CLAIM_MINUTES = 43_200;

function formatClaimWindow(minutes: number) {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const remainingMinutes = minutes % 60;
  return formatCustomClaimTimer(days, hours, remainingMinutes);
}

function formatCustomClaimTimer(days: number, hours: number, minutes: number) {
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} 天`);
  if (hours > 0) parts.push(`${hours} 小时`);
  if (minutes > 0) parts.push(`${minutes} 分钟`);
  return parts.join(" ") || "0 分钟";
}

function customClaimMinutes(days: string, hours: string, minutes: string) {
  const total =
    Number(days || 0) * 1440 +
    Number(hours || 0) * 60 +
    Number(minutes || 0);
  return Number.isFinite(total) ? total : Number.NaN;
}

const claimMinutePresets = [
  { value: 30, label: "30 分钟内领取" },
  { value: 60, label: "1 小时内领取" },
  { value: 180, label: "3 小时内领取" },
  { value: 360, label: "6 小时内领取" },
  { value: 720, label: "12 小时内领取" },
  { value: 1440, label: "24 小时内领取" },
  { value: 4320, label: "3 天内领取" },
  { value: 10080, label: "7 天内领取" },
  { value: 43200, label: "30 天内领取" },
];

function claimOptionsFor(coupon?: CouponVO) {
  const limit = coupon?.effectiveValidTo
    ? new Date(coupon.effectiveValidTo).getTime()
    : null;
  const now = Date.now();
  return claimMinutePresets
    .filter((option) => limit == null || now + option.value * 60_000 <= limit)
    .map((option) => ({ value: String(option.value), label: option.label }));
}

function claimExpiryLabel(coupon: CouponVO) {
  if (coupon.validityType === "REGISTRATION") {
    return `注册后 ${coupon.registrationValidDays ?? 30} 天内有效`;
  }
  if (coupon.validityType === "FESTIVAL") {
    return coupon.festivalName ? `${coupon.festivalName}节日期间有效` : "节日期间有效";
  }
  return coupon.effectiveValidTo
    ? `有效期至 ${formatDateTime(coupon.effectiveValidTo)}`
    : "长期有效";
}

interface DistributionFormState {
  couponId: string;
  title: string;
  audienceType: CouponDistributionAudience;
  claimExpireMinutes: string;
  customClaimDays: string;
  customClaimHours: string;
  customClaimMinutes: string;
  quantity: string;
  remark: string;
  userIds: number[];
}

const EMPTY_FORM: DistributionFormState = {
  couponId: "",
  title: "",
  audienceType: "ALL",
  claimExpireMinutes: "60",
  customClaimDays: "0",
  customClaimHours: "1",
  customClaimMinutes: "0",
  quantity: "1",
  remark: "",
  userIds: [],
};

const chartTooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--border)",
  background: "var(--popover)",
  color: "var(--popover-foreground)",
  boxShadow: "0 12px 30px -12px rgba(15, 23, 42, 0.28)",
  fontSize: 12,
};

const statToneStyles = {
  blue: {
    blob: "bg-sky-500",
    icon: "bg-sky-500/10 text-sky-500",
  },
  emerald: {
    blob: "bg-emerald-500",
    icon: "bg-emerald-500/10 text-emerald-500",
  },
  amber: {
    blob: "bg-amber-500",
    icon: "bg-amber-500/10 text-amber-500",
  },
  violet: {
    blob: "bg-violet-500",
    icon: "bg-violet-500/10 text-violet-500",
  },
  rose: {
    blob: "bg-rose-500",
    icon: "bg-rose-500/10 text-rose-500",
  },
} as const;

function audienceBadgeClass(audience: CouponDistributionAudience) {
  if (audience === "NEW") {
    return "bg-emerald-500/10 text-emerald-600 ring-emerald-500/15 dark:text-emerald-300";
  }
  if (audience === "SPECIFIED") {
    return "bg-violet-500/10 text-violet-600 ring-violet-500/15 dark:text-violet-300";
  }
  return "bg-primary/10 text-primary ring-primary/15";
}

function specifiedUserNames(distribution: CouponDistributionVO) {
  if (distribution.audienceType !== "SPECIFIED") {
    return [];
  }
  return (distribution.specifiedUsers ?? [])
    .map((user) => user.nickname?.trim() || user.username)
    .filter(Boolean);
}

function specifiedUserSummary(distribution: CouponDistributionVO) {
  const names = specifiedUserNames(distribution);
  if (names.length <= 3) {
    return names.join("、");
  }
  return `${names.slice(0, 3).join("、")} 等 ${names.length} 人`;
}

function specifiedUserDetail(distribution: CouponDistributionVO) {
  return (distribution.specifiedUsers ?? [])
    .map((user) => {
      const name = user.nickname?.trim() || user.username;
      return user.phone ? `${name}（${user.phone}）` : name;
    })
    .filter(Boolean)
    .join("、");
}

function AudienceInfo({
  distribution,
  align = "start",
}: {
  distribution: CouponDistributionVO;
  align?: "start" | "end";
}) {
  const summary = specifiedUserSummary(distribution);
  return (
    <div
      className={`flex max-w-[170px] shrink-0 flex-col gap-1 ${
        align === "end" ? "items-end text-right" : "items-start"
      }`}
    >
      <span
        className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${audienceBadgeClass(distribution.audienceType)}`}
      >
        {distribution.audienceTypeLabel}
      </span>
      {summary ? (
        <span
          className="max-w-full truncate text-[10px] leading-4 text-muted-foreground"
          title={specifiedUserDetail(distribution)}
        >
          {summary}
        </span>
      ) : null}
    </div>
  );
}

function SummaryStatCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  tone: keyof typeof statToneStyles;
}) {
  const toneStyle = statToneStyles[tone];
  return (
    <div className="group relative rounded-2xl border border-border/60 bg-card/70 p-5 shadow-sm backdrop-blur-sm transition-all duration-[380ms] ease-[var(--ease-out-soft)] hover:-translate-y-0.5 hover:shadow-lg">
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
        <div
          className={`absolute -top-8 -right-8 h-24 w-24 rounded-full ${toneStyle.blob} opacity-[0.08] blur-2xl transition-all duration-500 group-hover:scale-150 group-hover:opacity-[0.14]`}
        />
      </div>
      <div className="relative flex items-center gap-4">
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-sm ${toneStyle.icon}`}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-0.5 text-2xl font-bold tracking-tight tabular">
            {formatNumber(value)}
          </p>
        </div>
      </div>
    </div>
  );
}

function DistributionCard({
  distribution,
  canDelete,
  onDelete,
}: {
  distribution: CouponDistributionVO;
  canDelete: boolean;
  onDelete: (distribution: CouponDistributionVO) => void;
}) {
  const reduceMotion = useReducedMotion();
  const visualStats = [
    {
      label: "覆盖",
      value: distribution.recipientCount,
      dot: "bg-blue-500",
      text: "text-blue-500",
      bar: "from-blue-400 to-blue-500",
      track: "bg-blue-50 dark:bg-blue-400/10",
    },
    {
      label: "总量",
      value: distribution.issuedCount,
      dot: "bg-primary",
      text: "text-primary",
      bar: "from-primary-solid to-primary",
      track: "bg-primary/10",
    },
    {
      label: "已领",
      value: distribution.claimedCount,
      dot: "bg-emerald-500",
      text: "text-emerald-500",
      bar: "from-emerald-400 to-emerald-500",
      track: "bg-emerald-50 dark:bg-emerald-400/10",
    },
    {
      label: "已用",
      value: distribution.usedCount,
      dot: "bg-amber-500",
      text: "text-amber-500",
      bar: "from-amber-400 to-amber-500",
      track: "bg-amber-50 dark:bg-amber-400/10",
    },
  ];
  const issuedTotal = Math.max(1, distribution.issuedCount);
  return (
    <article className="group relative flex h-full flex-col rounded-2xl border border-border/60 bg-card shadow-sm transition-all duration-[380ms] ease-[var(--ease-out-soft)] hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/10">
      <div className="h-1 w-full rounded-t-[calc(1rem-1px)] bg-gradient-to-r from-primary via-cyan-400 to-teal-400" />
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 text-primary">
              <TicketPercent className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-[15px] leading-tight font-semibold">
                {distribution.title ?? distribution.couponName}
              </h3>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {distribution.couponName} · {distribution.couponScopeTypeLabel}
              </p>
            </div>
          </div>
          <AudienceInfo distribution={distribution} align="end" />
        </div>

        <div className="mb-4 flex items-end justify-between gap-3 border-b border-dashed border-border/60 pb-4">
          <div className="min-w-0">
            <div className="flex items-baseline gap-0.5">
              <span className="text-sm font-medium text-flower-rose">¥</span>
              <span className="bg-gradient-to-r from-flower-rose to-pink-500 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent tabular">
                {Number(distribution.discountAmount ?? 0).toFixed(2)}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {distribution.thresholdAmount && distribution.thresholdAmount > 0
                ? `满 ${formatCurrency(distribution.thresholdAmount)} 可用`
                : "无门槛"}
            </p>
          </div>
          <div className="shrink-0 space-y-1 text-right text-[11px] text-muted-foreground">
            <p>领取窗口 {formatClaimWindow(distribution.claimExpireMinutes)}</p>
            <p>总量 {distribution.quantity ?? 1} 张 · 每人限领 1 张</p>
            <p>创建人 {distribution.createdByName ?? "店员"}</p>
          </div>
        </div>

        <div className="mb-4">
          <div className="overflow-hidden rounded-xl border border-border/60 bg-gradient-to-br from-muted/40 to-muted/20 p-3.5">
              <div className="space-y-2.5">
                {visualStats.map((stat, index) => {
                  const displayPct =
                    stat.value > 0
                      ? Math.min((stat.value / issuedTotal) * 100, 100)
                      : 0;
                  return (
                    <div key={stat.label} className="flex items-center gap-2.5">
                      <div className="flex w-10 shrink-0 items-center gap-1.5">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${stat.dot}`} />
                        <span className={`text-[11px] font-medium ${stat.text}`}>
                          {stat.label}
                        </span>
                      </div>
                      <div
                        className={`relative h-6 flex-1 overflow-hidden rounded-lg ${stat.track}`}
                      >
                        <motion.div
                          initial={reduceMotion ? false : { width: 0 }}
                          animate={{ width: `${displayPct}%` }}
                          transition={
                            reduceMotion
                              ? { duration: 0 }
                              : {
                                  duration: DURATION.slow,
                                  delay: index * 0.06,
                                  ease: EASE_OUT_SOFT,
                                }
                          }
                          className={`absolute inset-y-0 left-0 rounded-lg bg-gradient-to-r ${stat.bar}`}
                        />
                        <span
                          className={`absolute inset-y-0 flex items-center text-[11px] font-bold ${
                            displayPct > 25 ? "left-2 text-white" : "text-foreground"
                          }`}
                          style={
                            displayPct > 25
                              ? undefined
                              : { left: `calc(${displayPct}% + 6px)` }
                          }
                        >
                          {formatNumber(stat.value)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span>{formatDateTime(distribution.createdAt)} 发放</span>
          </div>
          {distribution.remark ? (
            <div className="mt-3 rounded-lg border border-amber-200/70 bg-amber-50/70 px-3 py-2 dark:border-amber-400/20 dark:bg-amber-400/10">
              <p className="line-clamp-2 text-xs leading-relaxed text-amber-700 dark:text-amber-300">
                <span className="font-medium">备注：</span>
                {distribution.remark}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {canDelete ? (
        <div className="flex items-center justify-end border-t border-border/60 px-5 py-3">
          <button
            type="button"
            onClick={() => onDelete(distribution)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition-all duration-300 ease-[var(--ease-out-soft)] hover:bg-destructive/10 hover:text-destructive active:scale-[0.98]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            删除发放
          </button>
        </div>
      ) : null}
    </article>
  );
}

function DistributionListItem({
  distribution,
  canDelete,
  onDelete,
}: {
  distribution: CouponDistributionVO;
  canDelete: boolean;
  onDelete: (distribution: CouponDistributionVO) => void;
}) {
  return (
    <TR>
      <TD className="min-w-[200px] py-3 pl-4">
        <p className="truncate text-[13px] font-medium">
          {distribution.title ?? distribution.couponName}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {distribution.couponName} · {distribution.couponScopeTypeLabel}
        </p>
      </TD>
      <TD>
        <AudienceInfo distribution={distribution} />
      </TD>
      <TD className="whitespace-nowrap">
        <span className="text-[13px] font-medium tabular">
          ¥{Number(distribution.discountAmount ?? 0).toFixed(2)}
        </span>
        <span className="ml-1.5 text-[11px] text-muted-foreground">
          {distribution.thresholdAmount && distribution.thresholdAmount > 0
            ? `满 ${formatCurrency(distribution.thresholdAmount)} 可用`
            : "无门槛"}
        </span>
      </TD>
      <TD className="py-3 text-[11px] tabular">{formatNumber(distribution.recipientCount)}</TD>
      <TD className="py-3 text-[11px] tabular">{formatNumber(distribution.issuedCount)}</TD>
      <TD className="py-3 text-[11px] tabular">{formatNumber(distribution.claimedCount)}</TD>
      <TD className="py-3 text-[11px] tabular">{formatNumber(distribution.usedCount)}</TD>
      <TD className="whitespace-nowrap py-3 text-[11px] text-muted-foreground">
        {formatClaimWindow(distribution.claimExpireMinutes)}
      </TD>
      <TD className="py-3 text-[11px] text-muted-foreground">
        <p className="max-w-[140px] truncate">{distribution.createdByName ?? "店员"}</p>
        <p className="mt-0.5 max-w-[140px] truncate text-[10px] text-muted-foreground/80">
          {formatDateTime(distribution.createdAt)}
        </p>
      </TD>
      <TD className="py-3 align-top text-[11px] text-muted-foreground">
        {distribution.remark ? (
          <p className="line-clamp-2 max-w-[180px] break-words" title={distribution.remark}>
            {distribution.remark}
          </p>
        ) : (
          <span className="text-muted-foreground/60">—</span>
        )}
      </TD>
      <TD className="whitespace-nowrap py-3 pr-4">
        <div className="flex justify-end">
          {canDelete ? (
            <button
              type="button"
              onClick={() => onDelete(distribution)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-destructive hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" />
              删除发放
            </button>
          ) : (
            <span className="text-[11px] text-muted-foreground">—</span>
          )}
        </div>
      </TD>
    </TR>
  );
}

export function StaffCouponsPage() {
  const queryClient = useQueryClient();
  const couponAccess = useStaffMenuAccess("staff.coupons");
  const canCreate = couponAccess.can("CREATE");
  const canDelete = couponAccess.can("DELETE");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<DistributionFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [customerKeyword, setCustomerKeyword] = useState("");
  const [distributionKeyword, setDistributionKeyword] = useState("");
  const showOverview = useUiStore((state) => state.couponStaffOverview);
  const setShowOverview = useUiStore((state) => state.setCouponStaffOverview);
  const showCardChart = useUiStore((state) => state.couponStaffCardChart);
  const setShowCardChart = useUiStore((state) => state.setCouponStaffCardChart);
  const reduceMotion = useReducedMotion();
  const [chartSelection, setChartSelection] = useState<number[] | null>(null);
  const [deleting, setDeleting] = useState<CouponDistributionVO | null>(null);
  const deferredKeyword = useDeferredValue(customerKeyword.trim());

  const distributionsQuery = useQuery({
    queryKey: queryKeys.staffCouponDistributions,
    queryFn: staffService.couponDistributions,
  });
  const couponsQuery = useQuery({
    queryKey: queryKeys.staffCouponOptions,
    queryFn: staffService.couponOptions,
    enabled: dialogOpen,
    staleTime: 5 * 60 * 1000,
  });
  const customersQuery = useStaffCouponCustomersQuery(
    deferredKeyword || undefined,
    dialogOpen && form.audienceType === "SPECIFIED",
  );
  const quantityLimitQuery = useCouponQuantityLimitQuery(dialogOpen);
  const maxQuantity = quantityLimitQuery.data?.maxQuantity;
  const maxQuantityLabel =
    maxQuantity != null
      ? maxQuantity >= 100_000_000
        ? "1亿"
        : maxQuantity.toLocaleString("zh-CN")
      : null;

  const distributions = useMemo(
    () => distributionsQuery.data ?? [],
    [distributionsQuery.data],
  );
  const defaultChartIds = useMemo(
    () =>
      distributions.slice(0, CHART_SELECTION_LIMIT).map((item) => item.id),
    [distributions],
  );
  const chartSelectedIds = useMemo(() => {
    const available = new Set(distributions.map((item) => item.id));
    return (chartSelection ?? defaultChartIds)
      .filter((id) => available.has(id))
      .slice(0, CHART_SELECTION_LIMIT);
  }, [chartSelection, defaultChartIds, distributions]);
  const toggleChartDistribution = (id: number) => {
    setChartSelection((current) => {
      const base =
        current ?? distributions.slice(0, CHART_SELECTION_LIMIT).map((item) => item.id);
      if (base.includes(id)) return base.filter((item) => item !== id);
      if (base.length >= CHART_SELECTION_LIMIT) return base;
      return [...base, id];
    });
  };
  const filteredDistributions = useMemo(() => {
    const query = distributionKeyword.trim().toLowerCase();
    if (!query) return distributions;
    return distributions.filter((distribution) =>
      [
        distribution.title,
        distribution.couponName,
        distribution.couponScopeTypeLabel,
        distribution.audienceTypeLabel,
        ...(distribution.specifiedUsers ?? []).flatMap((user) => [
          user.nickname,
          user.username,
          user.phone,
        ]),
        distribution.createdByName,
        distribution.remark,
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [distributions, distributionKeyword]);
  const { page, pages, total, pageSize, records, setPage, setPageSize, resetPage } =
    useClientPagination(filteredDistributions, 6);

  useEffect(() => {
    resetPage();
  }, [distributionKeyword, resetPage]);
  const coupons = useMemo(() => couponsQuery.data ?? [], [couponsQuery.data]);
  const couponOptions = useMemo(
    () =>
      coupons.map((coupon) => ({
        value: String(coupon.id),
        label: `${coupon.name} · ${coupon.validityTypeLabel} · ${
          coupon.thresholdAmount > 0
            ? `满${formatCurrency(coupon.thresholdAmount)}减${formatCurrency(coupon.discountAmount)}`
            : `立减${formatCurrency(coupon.discountAmount)}`
        }`,
      })),
    [coupons],
  );
  const totals = useMemo(
    () =>
      distributions.reduce(
        (result, item) => ({
          issued: result.issued + item.issuedCount,
          recipients: result.recipients + item.recipientCount,
          claimed: result.claimed + item.claimedCount,
          used: result.used + item.usedCount,
        }),
        { issued: 0, recipients: 0, claimed: 0, used: 0 },
      ),
    [distributions],
  );
  const summaryData = useMemo(() => {
    const covered = Math.max(totals.recipients, totals.claimed, totals.used);
    return [
      {
        name: "待领取",
        value: Math.max(covered - totals.claimed, 0),
        color: "#3b82f6",
      },
      {
        name: "已领未用",
        value: Math.max(totals.claimed - totals.used, 0),
        color: "#10b981",
      },
      { name: "已使用", value: totals.used, color: "#f59e0b" },
    ];
  }, [totals]);
  const summaryTotal = summaryData.reduce((sum, item) => sum + item.value, 0);
  const chartDistributions = useMemo(
    () =>
      distributions
        .filter((distribution) => chartSelectedIds.includes(distribution.id))
        .map((distribution) => {
          const label = distribution.title ?? distribution.couponName;
          return {
            name: label,
            recipients: distribution.recipientCount,
            issued: distribution.issuedCount,
            claimed: distribution.claimedCount,
            used: distribution.usedCount,
          };
        }),
    [chartSelectedIds, distributions],
  );
  const selectedCoupon = coupons.find((coupon) => String(coupon.id) === form.couponId);
  const claimOptions = useMemo(
    () => [
      ...claimOptionsFor(selectedCoupon),
      { value: CUSTOM_CLAIM_VALUE, label: "自定义时间（天 / 小时 / 分钟）" },
    ],
    [selectedCoupon],
  );
  const customClaimPreview = formatCustomClaimTimer(
    Number(form.customClaimDays) || 0,
    Number(form.customClaimHours) || 0,
    Number(form.customClaimMinutes) || 0,
  );

  const selectCoupon = (couponId: string) => {
    const coupon = coupons.find((item) => String(item.id) === couponId);
    const options = claimOptionsFor(coupon);
    setForm((current) => ({
      ...current,
      couponId,
      claimExpireMinutes:
        current.claimExpireMinutes === CUSTOM_CLAIM_VALUE
          ? CUSTOM_CLAIM_VALUE
          : options.find((option) => option.value === current.claimExpireMinutes)?.value ??
            options[options.length - 1]?.value ??
            "30",
    }));
  };

  const changeClaimExpire = (value: string) => {
    if (value !== CUSTOM_CLAIM_VALUE) {
      setForm((current) => ({ ...current, claimExpireMinutes: value }));
      return;
    }
    setForm((current) => {
      const existingCustom = customClaimMinutes(
        current.customClaimDays,
        current.customClaimHours,
        current.customClaimMinutes,
      );
      const presetMinutes = Number(current.claimExpireMinutes);
      const seed =
        existingCustom > 0
          ? existingCustom
          : Number.isFinite(presetMinutes) && presetMinutes > 0
            ? presetMinutes
            : 1440;
      return {
        ...current,
        claimExpireMinutes: CUSTOM_CLAIM_VALUE,
        customClaimDays: String(Math.floor(seed / 1440)),
        customClaimHours: String(Math.floor((seed % 1440) / 60)),
        customClaimMinutes: String(Math.floor(seed % 60)),
      };
    });
  };

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.staffCouponDistributions });
  };

  const createMutation = useMutation({
    mutationFn: (body: CouponDistributionSaveRequest) =>
      staffService.createCouponDistribution(body),
    onSuccess: (distribution) => {
      toast.success(
        "优惠券已发放",
        `${distribution.title ?? distribution.couponName} 已进入待领取列表。`,
      );
      setDialogOpen(false);
      setForm(EMPTY_FORM);
      setCustomerKeyword("");
      invalidate();
    },
    onError: (error) => setFormError(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => staffService.deleteCouponDistribution(id),
    onSuccess: () => {
      toast.success("发放记录已删除", "未领取的优惠券已同步移除。");
      setDeleting(null);
      invalidate();
    },
    onError: (error) => toast.error("删除失败", getErrorMessage(error)),
  });

  const openCreate = () => {
    if (!canCreate) return;
    setForm(EMPTY_FORM);
    setFormError("");
    setCustomerKeyword("");
    setDialogOpen(true);
  };

  const toggleCustomer = (userId: number) => {
    setForm((current) => ({
      ...current,
      userIds: current.userIds.includes(userId)
        ? current.userIds.filter((id) => id !== userId)
        : [...current.userIds, userId],
    }));
  };

  const submit = () => {
    const couponId = Number(form.couponId);
    const quantity = Number(form.quantity);
    const isCustomClaim = form.claimExpireMinutes === CUSTOM_CLAIM_VALUE;
    const customDays = Number(form.customClaimDays || 0);
    const customHours = Number(form.customClaimHours || 0);
    const customMinutes = Number(form.customClaimMinutes || 0);
    const claimExpireMinutes = isCustomClaim
      ? customDays * 1440 + customHours * 60 + customMinutes
      : Number(form.claimExpireMinutes);
    if (!Number.isFinite(couponId) || couponId <= 0) {
      setFormError("请选择要发放的优惠券");
      return;
    }
    if (isCustomClaim) {
      if (
        ![customDays, customHours, customMinutes].every(Number.isInteger) ||
        customDays < 0 ||
        customDays > 30 ||
        customHours < 0 ||
        customHours > 23 ||
        customMinutes < 0 ||
        customMinutes > 59
      ) {
        setFormError("请填写有效的领取截止时间（天、小时、分钟）");
        return;
      }
      if (claimExpireMinutes < 1) {
        setFormError("领取截止时间至少为 1 分钟");
        return;
      }
      if (claimExpireMinutes > MAX_CLAIM_MINUTES) {
        setFormError("领取截止时间不能超过 30 天");
        return;
      }
    } else if (!Number.isFinite(claimExpireMinutes) || claimExpireMinutes < 1) {
      setFormError("请选择领取截止时间");
      return;
    }
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      (maxQuantity != null && quantity > maxQuantity)
    ) {
      setFormError(
        maxQuantityLabel != null
          ? `发放总数量需在 1 到 ${maxQuantityLabel}张之间`
          : "发放总数量需为大于 0 的整数",
      );
      return;
    }
    if (
      selectedCoupon?.effectiveValidTo &&
      Date.now() + claimExpireMinutes * 60_000 >
        new Date(selectedCoupon.effectiveValidTo).getTime()
    ) {
      setFormError("领取截止时间不能晚于优惠券有效期");
      return;
    }
    if (form.audienceType === "SPECIFIED" && form.userIds.length === 0) {
      setFormError("请至少选择一位用户");
      return;
    }
    setFormError("");
    createMutation.mutate({
      couponId,
      title: form.title.trim() || undefined,
      audienceType: form.audienceType,
      claimExpireMinutes,
      quantity,
      userIds: form.audienceType === "SPECIFIED" ? form.userIds : undefined,
      remark: form.remark.trim() || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-solid to-primary text-primary-foreground shadow-lg shadow-primary/25">
            <TicketPercent className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">优惠券发放</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              发放每日、节日或周年庆优惠券，也可以定向发给新注册用户和指定用户。
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowOverview(!showOverview)}
            aria-pressed={showOverview}
            className={`inline-flex h-12 cursor-pointer items-center gap-2 rounded-2xl px-5 text-sm font-semibold shadow-sm transition-all duration-[360ms] ease-[var(--ease-out-soft)] active:scale-[0.985] ${
              showOverview
                ? "bg-card text-primary shadow-primary/10"
                : "bg-muted/60 text-muted-foreground hover:bg-card hover:text-foreground"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>数据概览</span>
          </button>
          {canCreate ? (
            <Button
              onClick={openCreate}
              className="h-12 rounded-2xl bg-gradient-to-r from-primary-solid to-primary px-6 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0"
            >
              <Plus className="h-4 w-4" />
              新建发放
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryStatCard
          icon={<Layers className="h-5 w-5" />}
          label="发放批次"
          value={distributions.length}
          tone="violet"
        />
        <SummaryStatCard
          icon={<TicketPercent className="h-5 w-5" />}
          label="发放总量"
          value={totals.issued}
          tone="blue"
        />
        <SummaryStatCard
          icon={<UsersRound className="h-5 w-5" />}
          label="覆盖用户"
          value={totals.recipients}
          tone="emerald"
        />
        <SummaryStatCard
          icon={<CheckCircle2 className="h-5 w-5" />}
          label="已领取"
          value={totals.claimed}
          tone="amber"
        />
        <SummaryStatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="已使用"
          value={totals.used}
          tone="rose"
        />
      </div>

      <AnimatePresence initial={false}>
        {showOverview ? (
          <motion.div
            key="staff-coupon-overview"
            initial={reduceMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { duration: DURATION.base, ease: EASE_OUT_SOFT }
            }
            className="overflow-hidden"
          >
            <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-3xl border border-border/60 bg-card/70 p-5 shadow-sm backdrop-blur-sm sm:p-6 lg:col-span-2">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                <div>
                  <h2 className="text-lg font-bold tracking-tight">发放趋势分析</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    最多选择 6 个发放记录对比
                  </p>
                </div>
              </div>
              <ChartSelectionPicker
                title="统计发放记录"
                triggerLabel="选择统计的发放记录"
                searchPlaceholder="搜索发放名称或优惠券"
                searchAriaLabel="搜索发放记录"
                emptyLabel="没有匹配的发放记录"
                options={distributions.map((distribution) => ({
                  id: distribution.id,
                  label: distribution.title ?? distribution.couponName,
                  description: `${distribution.couponName} · 总量 ${formatNumber(distribution.issuedCount)} 张`,
                }))}
                selectedIds={chartSelectedIds}
                onToggle={toggleChartDistribution}
                onReset={() => setChartSelection(null)}
              />
            </div>
            {chartDistributions.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                {distributions.length === 0
                  ? "暂无发放数据"
                  : "请选择要统计的发放记录"}
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartDistributions}
                    margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickFormatter={(value: string) =>
                        value.length > 8 ? `${value.slice(0, 8)}...` : value
                      }
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={40}
                      allowDecimals={false}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    />
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                      labelStyle={{
                        color: "var(--popover-foreground)",
                        fontWeight: 600,
                        whiteSpace: "normal",
                        wordBreak: "break-word",
                      }}
                      wrapperStyle={{ maxWidth: 320, whiteSpace: "normal" }}
                      formatter={(value: number, name: string) => [
                        `${formatNumber(value)} ${name === "覆盖用户" ? "人" : "张"}`,
                        name,
                      ]}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                      iconType="circle"
                      iconSize={8}
                    />
                    <Bar
                      dataKey="recipients"
                      name="覆盖用户"
                      fill="#3b82f6"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                    />
                    <Bar
                      dataKey="issued"
                      name="总量"
                      fill="var(--primary)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                    />
                    <Bar
                      dataKey="claimed"
                      name="已领"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                    />
                    <Bar
                      dataKey="used"
                      name="已用"
                      fill="#f59e0b"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-border/60 bg-card/70 p-5 shadow-sm backdrop-blur-sm sm:p-6">
            <div className="mb-5 flex items-center gap-2">
              <PieChartIcon className="h-5 w-5 text-violet-500" />
              <h2 className="text-lg font-bold tracking-tight">覆盖用户领取分布</h2>
            </div>
            {summaryTotal === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                暂无统计数据
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie
                      data={summaryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={82}
                      paddingAngle={8}
                      dataKey="value"
                      nameKey="name"
                    >
                      {summaryData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      formatter={(value: number, name: string) => [
                        `${formatNumber(value)} 人`,
                        name,
                      ]}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: 11 }}
                    />
                  </RechartsPieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:w-1/3">
          <ListSearch
            value={distributionKeyword}
            onChange={setDistributionKeyword}
            placeholder="搜索发放名称、优惠券或创建人"
            aria-label="搜索优惠券发放记录"
            className="h-12 rounded-2xl border-border/60 bg-card/80 pl-11 text-sm shadow-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <CsvExportButton
            path="/staff/coupons/distributions/export"
            disabled={distributions.length === 0}
            className="h-10 rounded-2xl px-4"
          />
          <div className="flex items-center gap-2.5 rounded-2xl border border-border/60 bg-card/80 px-4 py-2.5 shadow-sm">
            <span className="text-xs font-medium whitespace-nowrap text-muted-foreground select-none">
              {showCardChart ? "图表模式" : "列表模式"}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={showCardChart}
              aria-label="切换列表模式与图表模式"
              onClick={() => setShowCardChart(!showCardChart)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-[340ms] ease-[var(--ease-out-soft)] ${
                showCardChart ? "bg-primary" : "bg-muted"
              }`}
            >
              <span
                className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-md transition-transform duration-[340ms] ease-[var(--ease-out-soft)] ${
                  showCardChart ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
          <span className="text-xs font-medium whitespace-nowrap text-muted-foreground">
            共 {filteredDistributions.length} 个发放记录
          </span>
        </div>
      </div>

      {distributionsQuery.isLoading ? (
        <div
          className={
            showCardChart ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : "space-y-2"
          }
        >
          {Array.from({ length: showCardChart ? 3 : 5 }).map((_, index) => (
            <Skeleton
              key={index}
              className={
                showCardChart ? "h-52 w-full rounded-xl" : "h-20 w-full rounded-xl"
              }
            />
          ))}
        </div>
      ) : distributionsQuery.isError ? (
        <ErrorState
          title="发放记录加载失败"
          description={getErrorMessage(distributionsQuery.error)}
          onRetry={() => void distributionsQuery.refetch()}
        />
      ) : distributions.length === 0 ? (
        <EmptyState
          icon={TicketPercent}
          title="还没有发放记录"
          description="选择一张优惠券并设置领取人群，用户即可在首页领取。"
          action={
            canCreate ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                新建发放
              </Button>
            ) : undefined
          }
        />
      ) : filteredDistributions.length === 0 ? (
        <EmptyState
          icon={Search}
          title="没有匹配的发放记录"
          description={`没有找到与“${distributionKeyword.trim()}”相关的发放记录。`}
          action={
            <Button variant="outline" size="sm" onClick={() => setDistributionKeyword("")}>
              清空搜索
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {showCardChart ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {records.map((distribution) => (
                <DistributionCard
                  key={distribution.id}
                  distribution={distribution}
                  canDelete={canDelete}
                  onDelete={setDeleting}
                />
              ))}
            </div>
          ) : (
            <TableCard
              storageKey="staff-coupon-distributions-list"
              leading={
                <>
                  <h2 className="text-sm font-semibold tracking-tight text-foreground">
                    发放记录
                  </h2>
                  <Badge variant="outline">{formatNumber(total)} 个</Badge>
                </>
              }
              onRefresh={() => distributionsQuery.refetch()}
              refreshing={distributionsQuery.isFetching}
            >
              <TableWrap>
                <Table>
                  <THead>
                    <TR>
                      <TH className="pl-4">发放记录</TH>
                      <TH>人群</TH>
                      <TH>优惠内容</TH>
                      <TH>覆盖</TH>
                      <TH>总量</TH>
                      <TH>已领</TH>
                      <TH>已用</TH>
                      <TH>领取窗口</TH>
                      <TH>创建</TH>
                      <TH>备注</TH>
                      <TH className="pr-4 text-right">操作</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {records.map((distribution) => (
                      <DistributionListItem
                        key={distribution.id}
                        distribution={distribution}
                        canDelete={canDelete}
                        onDelete={setDeleting}
                      />
                    ))}
                  </TBody>
                </Table>
              </TableWrap>
            </TableCard>
          )}
          <Pagination
            page={page}
            pages={pages}
            total={total}
            pageSize={pageSize}
            pageSizeOptions={PAGE_SIZE_OPTIONS.coupon}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (createMutation.isPending) return;
          setDialogOpen(open);
          if (!open) setFormError("");
        }}
        title="新建优惠券发放"
        description="发放数量为所有用户共享的总库存，每人限领 1 张，领完即止；未在领取截止前领取的优惠券会自动过期。"
        icon={
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary-solid to-primary text-primary-foreground shadow-lg shadow-primary/25">
            <Sparkles className="h-5 w-5" />
          </span>
        }
        size="lg"
        className="max-w-3xl rounded-3xl sm:rounded-3xl"
        headerClassName="items-center bg-gradient-to-r from-primary/[0.08] via-primary/[0.04] to-primary/[0.02] px-6 py-5 [&_h2]:text-xl [&_h2]:font-bold [&_p]:mt-1 [&_p]:text-sm"
        contentClassName="space-y-6 px-6 py-6"
        footerClassName="justify-between gap-3 border-border/60 bg-muted/20 pl-6 pr-[24px] pt-4 pb-[44px]"
        footer={
          <>
            <p className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
              <Info className="h-3.5 w-3.5" />
              发放后用户可在首页领取
            </p>
            <div className="ml-auto flex items-center gap-2">
              <Button
                variant="outline"
                className="h-11 rounded-xl px-5"
                onClick={() => setDialogOpen(false)}
                disabled={createMutation.isPending}
              >
                取消
              </Button>
              <Button
                className="h-11 rounded-xl bg-gradient-to-r from-primary-solid to-primary px-6 font-semibold text-primary-foreground shadow-lg shadow-primary/20"
                onClick={submit}
                loading={createMutation.isPending}
              >
                确认发放
              </Button>
            </div>
          </>
        }
      >
        <div className="space-y-6">
          <div className="flex items-start gap-3 rounded-2xl border border-primary/15 bg-primary/[0.04] p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold">发放后自动进入用户待领取列表</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                选择优惠券并设置领取窗口，用户领取后可在有效期内使用。
              </p>
            </div>
          </div>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary" />
              <h3 className="text-sm font-semibold">优惠券信息</h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-medium text-muted-foreground">优惠券</Label>
                <CustomSelect
                  className="h-11 w-full justify-between rounded-xl"
                  options={couponOptions}
                  value={form.couponId}
                  placeholder="请选择要发放的优惠券"
                  placeholderSelectable={false}
                  searchable
                  searchPlaceholder="搜索优惠券"
                  onChange={selectCoupon}
                />
                {selectedCoupon ? (
                  <div className="rounded-xl border border-border/60 bg-muted/25 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                    {selectedCoupon.scopeType === "PRODUCT"
                      ? `适用商品：${selectedCoupon.productNames.join("、") || "指定商品"}`
                      : "全场通用"}
                    {" · "}
                    {claimExpiryLabel(selectedCoupon)}
                  </div>
                ) : null}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label
                  htmlFor="distribution-title"
                  className="text-xs font-medium text-muted-foreground"
                >
                  发放标题（可选）
                </Label>
                <Input
                  id="distribution-title"
                  className="h-11 rounded-xl"
                  value={form.title}
                  maxLength={100}
                  placeholder="例如：周年庆专享券"
                  onChange={(event) =>
                    setForm((current) => ({ ...current, title: event.target.value }))
                  }
                />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary" />
              <h3 className="text-sm font-semibold">发放设置</h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  发放人群
                </Label>
                <CustomSelect
                  className="h-11 w-full justify-between rounded-xl"
                  options={audienceOptions}
                  value={form.audienceType}
                  placeholderSelectable={false}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      audienceType: value as CouponDistributionAudience,
                      userIds: value === "SPECIFIED" ? current.userIds : [],
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="distribution-quantity"
                  className="text-xs font-medium text-muted-foreground"
                >
                  发放总数量
                </Label>
                <Input
                  id="distribution-quantity"
                  className="h-11 rounded-xl"
                  type="number"
                  min={1}
                  max={maxQuantity ?? undefined}
                  value={form.quantity}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, quantity: event.target.value }))
                  }
                />
                <p className="text-[11px] text-muted-foreground">
                  {maxQuantityLabel != null
                    ? `所有用户共享该库存，每人限领 1 张，领完即止；上限为 ${maxQuantityLabel}张。`
                    : "所有用户共享该库存，每人限领 1 张，领完即止；上限为 1亿张。"}
                </p>
              </div>
              {form.audienceType === "SPECIFIED" ? (
                <div className="space-y-3 rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/[0.04] via-card to-card p-4 sm:col-span-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                      <UsersRound className="h-3.5 w-3.5 text-primary" />
                      定向用户
                    </span>
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                      已选 {form.userIds.length} 位
                    </span>
                    <div className="ml-auto flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-muted-foreground">对象分类</span>
                      {roleBadgeList.map((badge) => (
                        <span
                          key={badge.label}
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="relative">
                    <ListSearch
                      className="h-11 rounded-xl bg-card pl-8"
                      value={customerKeyword}
                      placeholder="搜索用户名、昵称、手机号或邮箱"
                      onChange={setCustomerKeyword}
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto rounded-xl border border-border/60 bg-card p-2">
                    {customersQuery.isLoading ? (
                      <div className="space-y-2 p-1">
                        <Skeleton className="h-8 w-full" />
                        <Skeleton className="h-8 w-full" />
                      </div>
                    ) : customersQuery.isError ? (
                      <ErrorState
                        compact
                        title="用户加载失败"
                        description={getErrorMessage(customersQuery.error)}
                        onRetry={() => void customersQuery.refetch()}
                      />
                    ) : (customersQuery.data?.length ?? 0) === 0 ? (
                      <p className="px-2 py-4 text-center text-[11px] text-muted-foreground">
                        没有匹配的用户。
                      </p>
                    ) : (
                      <div className="grid gap-1 sm:grid-cols-2">
                        {customersQuery.data?.map((customer) => {
                          const roleBadge = roleBadgeFor(customer.role);
                          const selected = form.userIds.includes(customer.id);
                          return (
                            <label
                              key={customer.id}
                              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                                selected
                                  ? "border-primary/30 bg-primary/[0.06]"
                                  : "border-transparent hover:bg-muted/50"
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="h-3.5 w-3.5 shrink-0 accent-primary"
                                checked={selected}
                                onChange={() => toggleCustomer(customer.id)}
                              />
                              <span className="min-w-0 flex-1 truncate">
                                {customer.nickname || customer.username}
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${roleBadge.className}`}
                              >
                                {roleBadge.label}
                              </span>
                              <span className="max-w-[84px] shrink-0 truncate text-[10px] text-muted-foreground">
                                {customer.phone || customer.username}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  领取截止
                </Label>
                <CustomSelect
                  className="h-11 w-full justify-between rounded-xl"
                  options={claimOptions}
                  value={form.claimExpireMinutes}
                  placeholder={
                    selectedCoupon ? "请选择领取截止时间" : "请先选择优惠券"
                  }
                  placeholderSelectable={false}
                  disabled={!selectedCoupon}
                  onChange={changeClaimExpire}
                />
                {selectedCoupon ? (
                  <p className="text-[11px] text-muted-foreground">
                    只会列出不超过该券有效期的领取时间。
                  </p>
                ) : null}
                {form.claimExpireMinutes === CUSTOM_CLAIM_VALUE ? (
                  <div className="mt-1 rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.06] via-card to-primary/[0.03] p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-primary" />
                        <span className="text-xs font-semibold">自定义领取窗口</span>
                      </div>
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">
                        {customClaimPreview}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label
                          htmlFor="claim-custom-days"
                          className="text-[11px] text-muted-foreground"
                        >
                          天
                        </Label>
                        <Input
                          id="claim-custom-days"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={30}
                          step={1}
                          className="h-10 rounded-lg text-center tabular"
                          value={form.customClaimDays}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              customClaimDays: event.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label
                          htmlFor="claim-custom-hours"
                          className="text-[11px] text-muted-foreground"
                        >
                          小时
                        </Label>
                        <Input
                          id="claim-custom-hours"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={23}
                          step={1}
                          className="h-10 rounded-lg text-center tabular"
                          value={form.customClaimHours}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              customClaimHours: event.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label
                          htmlFor="claim-custom-minutes"
                          className="text-[11px] text-muted-foreground"
                        >
                          分钟
                        </Label>
                        <Input
                          id="claim-custom-minutes"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={59}
                          step={1}
                          className="h-10 rounded-lg text-center tabular"
                          value={form.customClaimMinutes}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              customClaimMinutes: event.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      合计 {customClaimPreview}，最长 30 天。
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          {form.audienceType === "NEW" ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/[0.04] px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                新注册用户注册成功后会自动获得 1 张待领取优惠券，需在领取截止时间内领取，库存领完即止。
              </span>
            </div>
          ) : null}

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary" />
              <h3 className="text-sm font-semibold">备注信息</h3>
            </div>
            <Textarea
              id="distribution-remark"
              aria-label="备注（可选）"
              className="min-h-[76px] rounded-xl"
              rows={2}
              value={form.remark}
              maxLength={200}
              placeholder="例如：每日到店顾客专享，领取后 7 天内有效。"
              onChange={(event) =>
                setForm((current) => ({ ...current, remark: event.target.value }))
              }
            />
          </section>

          {formError ? (
            <p className="rounded-xl border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive">
              {formError}
            </p>
          ) : null}
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="删除发放记录"
        description="删除后将移除该批次尚未领取的优惠券，已领取的优惠券不受影响。"
        confirmText="删除"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleting) deleteMutation.mutate(deleting.id);
        }}
      />
    </div>
  );
}
