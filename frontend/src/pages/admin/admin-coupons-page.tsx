import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BarChart2,
  Calendar,
  CheckCircle2,
  Clock3,
  Loader2,
  MoreHorizontal,
  Pause,
  Pencil,
  Percent,
  Play,
  Plus,
  Send,
  Tag,
  Ticket,
  TicketPercent,
  TrendingUp,
  Users,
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
import { adminService } from "@/lib/services";
import { getErrorMessage } from "@/lib/api-client";
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  splitTags,
} from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { useAdminCouponFestivalsQuery, useDict } from "@/hooks/queries";
import { DURATION, EASE_OUT_SOFT } from "@/lib/motion";
import { toast } from "@/stores/toast";
import { useUiStore } from "@/stores/ui";
import type {
  CouponSaveRequest,
  CouponScopeType,
  CouponStatsItem,
  CouponStatus,
  CouponValidityType,
  CouponVO,
  ProductVO,
} from "@/types/api";
import { CouponFestivalManager } from "@/components/domain/coupon-festival-manager";
import { ChartSelectionPicker, CHART_SELECTION_LIMIT } from "@/components/domain/chart-selection-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/custom-select";
import { Dialog } from "@/components/ui/dialog";
import { DropdownItem, DropdownMenu } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListSearch } from "@/components/ui/list-search";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableWrap, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { TableCard } from "@/components/ui/table-toolbar";
import { useClientPagination } from "@/hooks/use-client-pagination";
import { PAGE_SIZE_OPTIONS } from "@/lib/page-size-options";

interface CouponFormState {
  name: string;
  thresholdAmount: string;
  discountAmount: string;
  scopeType: CouponScopeType;
  status: CouponStatus;
  validityType: CouponValidityType;
  festivalId: string;
  registrationValidDays: string;
  validFrom: string;
  validTo: string;
  productIds: number[];
}

const EMPTY_FORM: CouponFormState = {
  name: "",
  thresholdAmount: "0",
  discountAmount: "",
  scopeType: "ALL",
  status: "ENABLED",
  validityType: "FIXED",
  festivalId: "",
  registrationValidDays: "30",
  validFrom: "",
  validTo: "",
  productIds: [],
};

const scopeOptions = [
  { value: "ALL", label: "全场通用" },
  { value: "PRODUCT", label: "指定商品" },
];

const statusOptions = [
  { value: "ENABLED", label: "启用" },
  { value: "DISABLED", label: "停用" },
];

const validityTypeOptions = [
  { value: "FIXED", label: "固定时间" },
  { value: "REGISTRATION", label: "用户注册后" },
  { value: "FESTIVAL", label: "特定节日" },
];

interface ProductFilterState {
  category: string;
  flowerMeaning: string;
  occasion: string;
  festival: string;
  season: string;
}

const EMPTY_PRODUCT_FILTER: ProductFilterState = {
  category: "",
  flowerMeaning: "",
  occasion: "",
  festival: "",
  season: "",
};

function rateLabel(value?: number | null) {
  return `${(value ?? 0).toFixed(1)}%`;
}

function toForm(coupon: CouponVO): CouponFormState {
  return {
    name: coupon.name,
    thresholdAmount: String(coupon.thresholdAmount),
    discountAmount: String(coupon.discountAmount),
    scopeType: coupon.scopeType,
    status: coupon.status,
    validityType: coupon.validityType ?? "FIXED",
    festivalId: coupon.festivalId ? String(coupon.festivalId) : "",
    registrationValidDays: String(coupon.registrationValidDays ?? 30),
    validFrom: coupon.validFrom ? coupon.validFrom.slice(0, 16) : "",
    validTo: coupon.validTo ? coupon.validTo.slice(0, 16) : "",
    productIds: coupon.productIds,
  };
}

function couponValidityLabel(coupon: CouponVO) {
  if (coupon.validityType === "REGISTRATION") {
    return `注册后 ${coupon.registrationValidDays ?? 30} 天内有效`;
  }
  if (coupon.validityType === "FESTIVAL") {
    return coupon.festivalName
      ? `${coupon.festivalName}${
          coupon.effectiveValidFrom && coupon.effectiveValidTo
            ? `（${formatDateTime(coupon.effectiveValidFrom)} 至 ${formatDateTime(
                coupon.effectiveValidTo,
              )}）`
            : ""
        }`
      : "未配置节日";
  }
  return coupon.validFrom || coupon.validTo
    ? `${coupon.validFrom ? formatDateTime(coupon.validFrom) : "不限"} 至 ${
        coupon.validTo ? formatDateTime(coupon.validTo) : "不限"
      }`
    : "长期有效";
}

const chartTooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--border)",
  background: "var(--popover)",
  color: "var(--popover-foreground)",
  boxShadow: "0 12px 30px -12px rgba(15, 23, 42, 0.28)",
  fontSize: 12,
};

const statTones = {
  blue: "from-primary-solid to-primary",
  teal: "from-teal-400 to-teal-600",
  emerald: "from-emerald-400 to-emerald-600",
  amber: "from-amber-400 to-amber-600",
  violet: "from-violet-400 to-violet-600",
  rose: "from-rose-400 to-rose-600",
} as const;

function CouponStatCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  tone: keyof typeof statTones;
}) {
  return (
    <div className="group relative rounded-2xl border border-border/60 bg-card p-5 shadow-sm transition-all duration-[380ms] ease-[var(--ease-out-soft)] hover:-translate-y-0.5 hover:shadow-lg">
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
        <div
          className={`absolute -top-4 -right-4 h-20 w-20 rounded-full bg-gradient-to-br ${statTones[tone]} opacity-[0.08] transition-opacity duration-300 group-hover:opacity-[0.15]`}
        />
      </div>
      <div className="relative flex items-center gap-4">
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${statTones[tone]} text-white shadow-lg`}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="truncate text-2xl font-bold tracking-tight tabular">{value}</p>
        </div>
      </div>
    </div>
  );
}

function CouponOverviewChart({
  coupons,
  statsByCoupon,
  selectedIds,
  onToggle,
  onReset,
}: {
  coupons: CouponVO[];
  statsByCoupon: Map<number, CouponStatsItem>;
  selectedIds: number[];
  onToggle: (id: number) => void;
  onReset: () => void;
}) {
  const selectionOptions = useMemo(
    () =>
      coupons.map((coupon) => ({
        id: coupon.id,
        label: coupon.name,
        description: `已发 ${formatNumber(
          statsByCoupon.get(coupon.id)?.issuedCount ?? 0,
        )} 张`,
      })),
    [coupons, statsByCoupon],
  );
  const barData = useMemo(
    () =>
      coupons
        .filter((coupon) => selectedIds.includes(coupon.id))
        .map((coupon) => {
          const stats = statsByCoupon.get(coupon.id);
          return {
            name: coupon.name,
            发放: stats?.issuedCount ?? 0,
            领取: stats?.claimedCount ?? 0,
            使用: stats?.usedCount ?? 0,
            过期: stats?.expiredCount ?? 0,
          };
        }),
    [coupons, selectedIds, statsByCoupon],
  );
  const pieData = useMemo(() => {
    const totals = coupons.reduce(
      (result, coupon) => {
        const stats = statsByCoupon.get(coupon.id);
        result.issued += stats?.issuedCount ?? 0;
        result.claimed += stats?.claimedCount ?? 0;
        result.used += stats?.usedCount ?? 0;
        result.expired += stats?.expiredCount ?? 0;
        return result;
      },
      { issued: 0, claimed: 0, used: 0, expired: 0 },
    );
    return [
      {
        name: "待领取",
        value: Math.max(totals.issued - totals.claimed - totals.expired, 0),
        color: "var(--primary)",
      },
      {
        name: "已领未用",
        value: Math.max(totals.claimed - totals.used, 0),
        color: "#06b6d4",
      },
      { name: "已使用", value: totals.used, color: "#10b981" },
      { name: "已过期", value: totals.expired, color: "#f59e0b" },
    ];
  }, [coupons, statsByCoupon]);
  const pieTotal = pieData.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="h-1 bg-gradient-to-r from-primary via-cyan-400 to-teal-400" />
      <div className="p-6">
        <div className="mb-6 flex items-center gap-2">
          <BarChart2 className="h-5 w-5 text-primary" />
          <div>
            <h2 className="text-lg font-bold tracking-tight">总览统计图</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              优惠券发放与使用总览，柱状图最多对比 6 张券
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                各券数量对比
              </p>
              {coupons.length > 0 ? (
                <ChartSelectionPicker
                  title="统计优惠券"
                  triggerLabel="选择统计的优惠券"
                  searchPlaceholder="搜索优惠券名称"
                  searchAriaLabel="搜索优惠券"
                  emptyLabel="没有匹配的优惠券"
                  options={selectionOptions}
                  selectedIds={selectedIds}
                  onToggle={onToggle}
                  onReset={onReset}
                />
              ) : null}
            </div>
            {barData.length === 0 ? (
              <div className="flex h-[320px] items-center justify-center text-sm text-muted-foreground">
                {coupons.length === 0
                  ? "暂无优惠券数据"
                  : "请选择要统计的优惠券"}
              </div>
            ) : (
              <div className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={barData}
                    margin={{ top: 5, right: 10, left: -15, bottom: 5 }}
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
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickFormatter={(value: string) =>
                        value.length > 6 ? `${value.slice(0, 6)}…` : value
                      }
                      dy={8}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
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
                        `${formatNumber(value)} 张`,
                        name,
                      ]}
                    />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
                    />
                    <Bar
                      dataKey="发放"
                      fill="var(--primary)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                      animationBegin={200}
                      animationDuration={900}
                    />
                    <Bar
                      dataKey="领取"
                      fill="#06b6d4"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                      animationBegin={200}
                      animationDuration={900}
                    />
                    <Bar
                      dataKey="使用"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                      animationBegin={200}
                      animationDuration={900}
                    />
                    <Bar
                      dataKey="过期"
                      fill="#f59e0b"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                      animationBegin={200}
                      animationDuration={900}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div>
            <p className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              发放状态分布
            </p>
            <div className="h-[260px] w-full">
              {pieTotal === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  暂无发放数据
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={90}
                      dataKey="value"
                      nameKey="name"
                      paddingAngle={3}
                      strokeWidth={0}
                      animationBegin={200}
                      animationDuration={900}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      formatter={(value: number, name: string) => [
                        `${formatNumber(value)} 张`,
                        name,
                      ]}
                    />
                  </RechartsPieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
              {pieData.map((item) => (
                <div key={item.name} className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate text-[11px] text-muted-foreground">
                    {item.name}
                  </span>
                  <span className="ml-auto text-[11px] font-bold tabular">
                    {formatNumber(item.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AdminCouponCard({
  coupon,
  stats,
  index,
  globalMax,
  toggling,
  onEdit,
  onToggle,
}: {
  coupon: CouponVO;
  stats?: CouponStatsItem;
  index: number;
  globalMax: number;
  toggling: boolean;
  onEdit: (coupon: CouponVO) => void;
  onToggle: (coupon: CouponVO) => void;
}) {
  const reduceMotion = useReducedMotion();
  const isActive = coupon.status === "ENABLED";
  const issued = stats?.issuedCount ?? 0;
  const claimed = stats?.claimedCount ?? 0;
  const used = stats?.usedCount ?? 0;
  const expired = stats?.expiredCount ?? 0;
  const claimRate = stats?.claimRate ?? 0;
  const useRate = stats?.useRate ?? 0;
  const scopeLabel =
    coupon.scopeType === "PRODUCT"
      ? coupon.productNames.join("、") || "指定商品"
      : "全场商品可用";
  const visualStats = [
    {
      label: "发放",
      value: issued,
      dot: "bg-primary",
      bar: "from-primary-solid to-primary",
      track: "bg-primary/10",
    },
    {
      label: "领取",
      value: claimed,
      dot: "bg-cyan-500",
      bar: "from-cyan-400 to-cyan-500",
      track: "bg-cyan-50 dark:bg-cyan-400/10",
    },
    {
      label: "使用",
      value: used,
      dot: "bg-emerald-500",
      bar: "from-emerald-400 to-emerald-500",
      track: "bg-emerald-50 dark:bg-emerald-400/10",
    },
    {
      label: "过期",
      value: expired,
      dot: "bg-amber-500",
      bar: "from-amber-400 to-orange-500",
      track: "bg-amber-50 dark:bg-amber-400/10",
    },
  ];

  return (
    <motion.article
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        reduceMotion
          ? { duration: 0 }
          : { duration: DURATION.slow, delay: index * 0.06, ease: EASE_OUT_SOFT }
      }
      className={`group relative flex h-full flex-col rounded-2xl border bg-card transition-all duration-[380ms] ease-[var(--ease-out-soft)] hover:-translate-y-0.5 ${
        isActive
          ? "border-border/60 shadow-sm hover:shadow-xl hover:shadow-primary/10"
          : "border-border/70 opacity-80 shadow-sm hover:opacity-100"
      }`}
    >
      <div
        className={`h-1 w-full rounded-t-[calc(1rem-1px)] ${
          isActive
            ? "bg-gradient-to-r from-primary via-cyan-400 to-teal-400"
            : "bg-muted-foreground/30"
        }`}
      />
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isActive
                  ? "bg-gradient-to-br from-primary/15 to-primary/5 text-primary"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              <Ticket className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[15px] leading-tight font-semibold">
                {coupon.name}
              </h3>
              <div className="mt-0.5 flex items-center gap-1.5">
                <Tag className="h-3 w-3 shrink-0 text-muted-foreground" />
                <span className="truncate text-xs text-muted-foreground">
                  {coupon.scopeType === "PRODUCT" ? "指定商品" : "全场可用"}
                </span>
              </div>
            </div>
          </div>
          <span
            className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
              isActive
                ? "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-300"
                : "bg-muted text-muted-foreground ring-border"
            }`}
          >
            {coupon.statusLabel}
          </span>
        </div>

        <div className="mb-2 flex items-baseline justify-between gap-3">
          <div className="flex min-w-0 items-baseline gap-2">
            <span
              className={`text-3xl font-black tracking-tight tabular ${
                isActive
                  ? "bg-gradient-to-r from-rose-500 to-pink-500 bg-clip-text text-transparent"
                  : "text-muted-foreground"
              }`}
            >
              {formatCurrency(coupon.discountAmount)}
            </span>
            <span className="shrink-0 text-sm text-muted-foreground">
              {coupon.thresholdAmount > 0
                ? `满 ${formatCurrency(coupon.thresholdAmount)} 可用`
                : "无门槛"}
            </span>
          </div>
        </div>

        <p className="mb-3 line-clamp-1 text-xs text-muted-foreground">{scopeLabel}</p>

        <div className="mb-4 flex items-center gap-2 text-xs text-muted-foreground">
          <Calendar className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{couponValidityLabel(coupon)}</span>
        </div>

        <motion.div
          layout
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: DURATION.base, ease: EASE_OUT_SOFT }
          }
          className="mb-4 overflow-hidden rounded-xl border border-border/60 bg-gradient-to-br from-muted/40 to-muted/20 p-3.5"
        >
          <div className="space-y-2.5">
                {visualStats.map((stat, index) => {
                  const percentage =
                    globalMax > 0 ? (stat.value / globalMax) * 100 : 0;
                  const displayPct =
                    stat.value > 0 ? Math.max(percentage, 6) : 0;
                  return (
                    <div key={stat.label} className="flex items-center gap-2.5">
                      <div className="flex w-10 shrink-0 items-center gap-1.5">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${stat.dot}`} />
                        <span className="text-[11px] font-medium text-muted-foreground">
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
              <div className="mt-1 grid grid-cols-2 gap-3 border-t border-border/60 pt-2">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] text-muted-foreground">领取率</span>
                    <span className="text-[11px] font-bold text-primary">
                      {rateLabel(claimRate)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-card ring-1 ring-border/60">
                    <motion.div
                      initial={reduceMotion ? false : { width: 0 }}
                      animate={{
                        width: `${Math.min(Math.max(claimRate, 0), 100)}%`,
                      }}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { duration: DURATION.slow, delay: 0.25, ease: EASE_OUT_SOFT }
                      }
                      className="h-full rounded-full bg-gradient-to-r from-primary-solid to-primary"
                    />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] text-muted-foreground">使用率</span>
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
                      {rateLabel(useRate)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-card ring-1 ring-border/60">
                    <motion.div
                      initial={reduceMotion ? false : { width: 0 }}
                      animate={{
                        width: `${Math.min(Math.max(useRate, 0), 100)}%`,
                      }}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { duration: DURATION.slow, delay: 0.3, ease: EASE_OUT_SOFT }
                      }
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500"
                    />
                  </div>
                </div>
              </div>
          </div>
        </motion.div>

        <div className="mt-auto flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onEdit(coupon)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-muted-foreground shadow-sm transition-all duration-300 ease-[var(--ease-out-soft)] hover:border-border hover:bg-muted/50 hover:text-foreground active:scale-[0.99]"
          >
            <Pencil className="h-3.5 w-3.5" />
            编辑
          </button>
          <button
            type="button"
            onClick={() => onToggle(coupon)}
            disabled={toggling}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium shadow-sm transition-all duration-300 ease-[var(--ease-out-soft)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${
              isActive
                ? "border-amber-500/20 bg-amber-500/10 text-amber-600 hover:bg-amber-500/15 dark:text-amber-300"
                : "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-300"
            }`}
          >
            {toggling ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isActive ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {isActive ? "停用" : "启用"}
          </button>
        </div>
      </div>
    </motion.article>
  );
}

function AdminCouponListItem({
  coupon,
  stats,
  toggling,
  onEdit,
  onToggle,
}: {
  coupon: CouponVO;
  stats?: CouponStatsItem;
  toggling: boolean;
  onEdit: (coupon: CouponVO) => void;
  onToggle: (coupon: CouponVO) => void;
}) {
  const isActive = coupon.status === "ENABLED";
  const scopeLabel =
    coupon.scopeType === "PRODUCT"
      ? coupon.productNames.join("、") || "指定商品"
      : "全场商品可用";
  return (
    <TR>
      <TD className="min-w-[180px] py-3 pl-4">
        <p className="truncate text-[13px] font-medium">{coupon.name}</p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {coupon.scopeType === "PRODUCT" ? `指定商品 · ${scopeLabel}` : scopeLabel}
        </p>
      </TD>
      <TD>
        <Badge variant={isActive ? "success" : "secondary"}>{coupon.statusLabel}</Badge>
      </TD>
      <TD className="whitespace-nowrap">
        <span className="text-[13px] font-medium tabular">
          {formatCurrency(coupon.discountAmount)}
        </span>
        <span className="ml-1.5 text-[11px] text-muted-foreground">
          {coupon.thresholdAmount > 0
            ? `满 ${formatCurrency(coupon.thresholdAmount)} 可用`
            : "无门槛"}
        </span>
      </TD>
      <TD className="whitespace-nowrap py-3 text-[11px] text-muted-foreground">
        {couponValidityLabel(coupon)}
      </TD>
      <TD className="py-3 text-[11px] tabular">{formatNumber(stats?.issuedCount ?? 0)}</TD>
      <TD className="py-3 text-[11px] tabular">{formatNumber(stats?.claimedCount ?? 0)}</TD>
      <TD className="py-3 text-[11px] tabular">{formatNumber(stats?.usedCount ?? 0)}</TD>
      <TD className="py-3 text-[11px] tabular">{formatNumber(stats?.expiredCount ?? 0)}</TD>
      <TD className="py-3 text-[11px] tabular">{rateLabel(stats?.claimRate)}</TD>
      <TD className="py-3 text-[11px] tabular">{rateLabel(stats?.useRate)}</TD>
      <TD className="whitespace-nowrap py-3 pr-4 text-right">
        <DropdownMenu
          triggerLabel={`${coupon.name} 操作`}
          trigger={
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted">
              <MoreHorizontal className="h-4 w-4" />
            </span>
          }
        >
          <DropdownItem onClick={() => onEdit(coupon)}>
            <Pencil className="h-3.5 w-3.5" />
            编辑优惠券
          </DropdownItem>
          <DropdownItem disabled={toggling} onClick={() => onToggle(coupon)}>
            {isActive ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {toggling ? "处理中" : isActive ? "停用优惠券" : "启用优惠券"}
          </DropdownItem>
        </DropdownMenu>
      </TD>
    </TR>
  );
}

export function AdminCouponsPage() {
  const queryClient = useQueryClient();
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [editing, setEditing] = useState<CouponVO | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<CouponFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const showOverviewChart = useUiStore((state) => state.couponAdminOverviewChart);
  const setShowOverviewChart = useUiStore((state) => state.setCouponAdminOverviewChart);
  const showVisualStats = useUiStore((state) => state.couponAdminVisualStats);
  const setShowVisualStats = useUiStore((state) => state.setCouponAdminVisualStats);
  const reduceMotion = useReducedMotion();
  const [productFilter, setProductFilter] =
    useState<ProductFilterState>(EMPTY_PRODUCT_FILTER);
  const [chartSelection, setChartSelection] = useState<number[] | null>(null);
  const dict = useDict().data;

  const couponsQuery = useQuery({
    queryKey: queryKeys.adminCoupons,
    queryFn: adminService.coupons,
  });
  const statsQuery = useQuery({
    queryKey: queryKeys.adminCouponStats,
    queryFn: adminService.couponStats,
  });
  const productsQuery = useQuery({
    queryKey: queryKeys.adminCouponProductOptions,
    queryFn: async () => {
      const all: ProductVO[] = [];
      let page = 1;
      let pages = 1;
      do {
        const result = await adminService.products({ page, size: 100 });
        all.push(...result.records);
        pages = result.pages;
        page += 1;
      } while (page <= pages);
      return all;
    },
    enabled: dialogOpen && form.scopeType === "PRODUCT",
    staleTime: 5 * 60 * 1000,
  });
  const festivalsQuery = useAdminCouponFestivalsQuery();

  const coupons = useMemo(() => couponsQuery.data ?? [], [couponsQuery.data]);
  const products = useMemo(
    () => [...(productsQuery.data ?? [])].sort((a, b) => a.id - b.id),
    [productsQuery.data],
  );
  const stats = statsQuery.data;
  const statsByCoupon = useMemo(() => {
    const map = new Map<number, CouponStatsItem>();
    stats?.items.forEach((item) => map.set(item.couponId, item));
    return map;
  }, [stats]);
  const globalMax = useMemo(() => {
    let max = 1;
    coupons.forEach((coupon) => {
      const item = statsByCoupon.get(coupon.id);
      max = Math.max(
        max,
        item?.issuedCount ?? 0,
        item?.claimedCount ?? 0,
        item?.usedCount ?? 0,
        item?.expiredCount ?? 0,
      );
    });
    return max;
  }, [coupons, statsByCoupon]);
  const defaultChartIds = useMemo(
    () => coupons.slice(0, CHART_SELECTION_LIMIT).map((coupon) => coupon.id),
    [coupons],
  );
  const chartSelectedIds = useMemo(() => {
    const available = new Set(coupons.map((coupon) => coupon.id));
    return (chartSelection ?? defaultChartIds)
      .filter((id) => available.has(id))
      .slice(0, CHART_SELECTION_LIMIT);
  }, [chartSelection, defaultChartIds, coupons]);
  const toggleChartCoupon = (id: number) => {
    setChartSelection((current) => {
      const base =
        current ??
        coupons.slice(0, CHART_SELECTION_LIMIT).map((coupon) => coupon.id);
      if (base.includes(id)) return base.filter((item) => item !== id);
      if (base.length >= CHART_SELECTION_LIMIT) return base;
      return [...base, id];
    });
  };
  const categoryOptions = useMemo(
    () => (dict?.categories ?? []).map((value) => ({ value, label: value })),
    [dict?.categories],
  );
  const meaningOptions = useMemo(
    () => (dict?.flowerMeanings ?? []).map((value) => ({ value, label: value })),
    [dict?.flowerMeanings],
  );
  const occasionOptions = useMemo(
    () => (dict?.occasions ?? []).map((value) => ({ value, label: value })),
    [dict?.occasions],
  );
  const festivalOptions = useMemo(
    () => (dict?.festivals ?? []).map((value) => ({ value, label: value })),
    [dict?.festivals],
  );
  const seasonOptions = useMemo(
    () =>
      (dict?.seasons ?? []).map((season) => ({ value: season.value, label: season.label })),
    [dict?.seasons],
  );
  const couponFestivalOptions = useMemo(
    () =>
      (festivalsQuery.data ?? []).map((festival) => ({
        value: String(festival.id),
        label: `${festival.name}（${festival.dateRangeLabel}）`,
      })),
    [festivalsQuery.data],
  );
  const filteredProducts = useMemo(
    () =>
      products.filter((product) => {
        if (productFilter.category && product.category !== productFilter.category) {
          return false;
        }
        if (
          productFilter.flowerMeaning &&
          product.flowerMeaning !== productFilter.flowerMeaning
        ) {
          return false;
        }
        if (
          productFilter.occasion &&
          !splitTags(product.occasionTags).includes(productFilter.occasion)
        ) {
          return false;
        }
        if (
          productFilter.festival &&
          !splitTags(product.festivalTags).includes(productFilter.festival)
        ) {
          return false;
        }
        if (productFilter.season && product.seasonSuitability !== productFilter.season) {
          return false;
        }
        return true;
      }),
    [products, productFilter],
  );
  const search = keyword.trim().toLowerCase();
  const filteredCoupons = useMemo(() => {
    return coupons.filter((coupon) => {
      if (statusFilter && coupon.status !== statusFilter) return false;
      if (!search) return true;
      return [
        coupon.name,
        coupon.scopeTypeLabel,
        coupon.statusLabel,
        coupon.validityTypeLabel,
        coupon.festivalName,
        ...coupon.productNames,
      ].some((value) => value?.toLowerCase().includes(search));
    });
  }, [coupons, search, statusFilter]);
  const { page, pages, total, pageSize, records, setPage, setPageSize, resetPage } =
    useClientPagination(filteredCoupons, 6);

  useEffect(() => {
    resetPage();
  }, [search, statusFilter, resetPage]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminCoupons });
    void queryClient.invalidateQueries({ queryKey: queryKeys.staffCouponOptions });
  };

  const saveMutation = useMutation({
    mutationFn: (body: CouponSaveRequest) =>
      editing
        ? adminService.updateCoupon(editing.id, body)
        : adminService.createCoupon(body),
    onSuccess: () => {
      toast.success(editing ? "优惠券已更新" : "优惠券已创建");
      setDialogOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      invalidate();
    },
    onError: (error) => setFormError(getErrorMessage(error)),
  });

  const statusMutation = useMutation({
    mutationFn: (coupon: CouponVO) =>
      adminService.setCouponStatus(
        coupon.id,
        coupon.status === "ENABLED" ? "DISABLED" : "ENABLED",
      ),
    onSuccess: (coupon) => {
      toast.success(coupon.status === "ENABLED" ? "优惠券已启用" : "优惠券已停用");
      invalidate();
    },
    onError: (error) => toast.error("调整优惠券状态失败", getErrorMessage(error)),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setProductFilter(EMPTY_PRODUCT_FILTER);
    setFormError("");
    setDialogOpen(true);
  };

  const openEdit = (coupon: CouponVO) => {
    setEditing(coupon);
    setForm(toForm(coupon));
    setProductFilter(EMPTY_PRODUCT_FILTER);
    setFormError("");
    setDialogOpen(true);
  };

  const toggleProduct = (productId: number) => {
    setForm((current) => ({
      ...current,
      productIds: current.productIds.includes(productId)
        ? current.productIds.filter((id) => id !== productId)
        : [...current.productIds, productId],
    }));
  };

  const submit = () => {
    const name = form.name.trim();
    const threshold = Number(form.thresholdAmount);
    const discount = Number(form.discountAmount);
    if (!name) {
      setFormError("请输入优惠券名称");
      return;
    }
    if (!Number.isFinite(threshold) || threshold < 0) {
      setFormError("使用门槛不能小于 0");
      return;
    }
    if (!Number.isFinite(discount) || discount <= 0) {
      setFormError("优惠金额必须大于 0");
      return;
    }
    if (threshold > 0 && discount > threshold) {
      setFormError("优惠金额不能高于使用门槛");
      return;
    }
    if (form.scopeType === "PRODUCT" && form.productIds.length === 0) {
      setFormError("请至少选择一个适用商品");
      return;
    }
    const validityType = form.validityType;
    if (validityType === "FIXED") {
      if (!form.validFrom || !form.validTo) {
        setFormError("请选择开始时间和结束时间");
        return;
      }
      const start = new Date(form.validFrom).getTime();
      const end = new Date(form.validTo).getTime();
      const unchanged =
        editing?.validFrom?.slice(0, 16) === form.validFrom &&
        editing?.validTo?.slice(0, 16) === form.validTo;
      if (end <= start) {
        setFormError("结束时间必须晚于开始时间");
        return;
      }
      if (!unchanged && start < Date.now() + 60 * 60 * 1000) {
        setFormError("开始时间需晚于当前时间 1 小时");
        return;
      }
      if (!unchanged && end - start < 30 * 60 * 1000) {
        setFormError("有效期不能少于 30 分钟");
        return;
      }
    }
    if (validityType === "REGISTRATION") {
      const days = Number(form.registrationValidDays);
      if (!Number.isInteger(days) || days < 1 || days > 3650) {
        setFormError("注册后有效天数需在 1 到 3650 天之间");
        return;
      }
    }
    if (validityType === "FESTIVAL" && !form.festivalId) {
      setFormError("请选择节日");
      return;
    }
    setFormError("");
    saveMutation.mutate({
      name,
      thresholdAmount: threshold,
      discountAmount: discount,
      scopeType: form.scopeType,
      status: form.status,
      validityType,
      festivalId:
        validityType === "FESTIVAL" ? Number(form.festivalId) : undefined,
      registrationValidDays:
        validityType === "REGISTRATION"
          ? Number(form.registrationValidDays)
          : undefined,
      validFrom: validityType === "FIXED" ? form.validFrom : undefined,
      validTo: validityType === "FIXED" ? form.validTo : undefined,
      productIds: form.scopeType === "PRODUCT" ? form.productIds : undefined,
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
            <h1 className="text-2xl font-bold tracking-tight">优惠券管理</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              维护全场或指定商品优惠券，店员可在已完成订单中向买家发放。
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowOverviewChart(!showOverviewChart)}
            aria-pressed={showOverviewChart}
            className={`inline-flex h-12 cursor-pointer items-center gap-2 rounded-2xl px-5 text-sm font-semibold shadow-sm transition-all duration-[360ms] ease-[var(--ease-out-soft)] active:scale-[0.985] ${
              showOverviewChart
                ? "bg-card text-primary shadow-primary/10"
                : "bg-muted/60 text-muted-foreground hover:bg-card hover:text-foreground"
            }`}
          >
            <BarChart2 className="h-4 w-4" />
            <span>数据概览</span>
          </button>
          <Button
            onClick={openCreate}
            className="h-12 rounded-2xl bg-gradient-to-r from-primary-solid to-primary px-6 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0"
          >
            <Plus className="h-4 w-4" />
            新建发放
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <CouponStatCard
          icon={<Send className="h-5 w-5" />}
          label="发放数量"
          value={formatNumber(stats?.issuedCount ?? 0)}
          tone="blue"
        />
        <CouponStatCard
          icon={<Users className="h-5 w-5" />}
          label="领取数量"
          value={formatNumber(stats?.claimedCount ?? 0)}
          tone="teal"
        />
        <CouponStatCard
          icon={<CheckCircle2 className="h-5 w-5" />}
          label="使用数量"
          value={formatNumber(stats?.usedCount ?? 0)}
          tone="emerald"
        />
        <CouponStatCard
          icon={<Clock3 className="h-5 w-5" />}
          label="过期数量"
          value={formatNumber(stats?.expiredCount ?? 0)}
          tone="amber"
        />
        <CouponStatCard
          icon={<Percent className="h-5 w-5" />}
          label="领取率"
          value={rateLabel(stats?.claimRate)}
          tone="violet"
        />
        <CouponStatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="使用率"
          value={rateLabel(stats?.useRate)}
          tone="rose"
        />
      </div>

      <AnimatePresence initial={false}>
        {showOverviewChart ? (
          <motion.div
            key="coupon-overview"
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
            <CouponOverviewChart
              coupons={coupons}
              statsByCoupon={statsByCoupon}
              selectedIds={chartSelectedIds}
              onToggle={toggleChartCoupon}
              onReset={() => setChartSelection(null)}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>

      <CouponFestivalManager />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <div className="w-full sm:w-96">
            <ListSearch
              value={keyword}
              onChange={setKeyword}
              placeholder="搜索名称、范围、状态或商品"
              aria-label="搜索优惠券"
              className="h-12 rounded-2xl border-border/60 bg-card/80 pl-11 text-sm shadow-sm"
            />
          </div>
          <CustomSelect
            options={[
              { value: "ENABLED", label: "启用" },
              { value: "DISABLED", label: "停用" },
            ]}
            value={statusFilter}
            onChange={setStatusFilter}
            placeholder="全部状态"
            aria-label="按状态筛选优惠券"
            className="h-12 w-full rounded-2xl border-border/60 bg-card/80 px-4 text-sm shadow-sm sm:w-32"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowVisualStats(!showVisualStats)}
            aria-pressed={showVisualStats}
            aria-label="切换列表模式与图表模式"
            className="inline-flex cursor-pointer items-center gap-3 rounded-2xl border border-white/70 bg-white/80 px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm backdrop-blur-md transition-all duration-[360ms] ease-[var(--ease-out-soft)] hover:-translate-y-0.5 hover:bg-white/95 active:translate-y-0 dark:border-border/60 dark:bg-card/80 dark:text-foreground dark:hover:bg-card"
          >
            <span>{showVisualStats ? "图表模式" : "列表模式"}</span>
            <span
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-[340ms] ease-[var(--ease-out-soft)] ${
                showVisualStats ? "bg-primary" : "bg-muted"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-[340ms] ease-[var(--ease-out-soft)] ${
                  showVisualStats ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </span>
          </button>
          <span className="text-sm font-medium whitespace-nowrap text-muted-foreground">
            共 <span className="font-bold text-foreground">{filteredCoupons.length}</span> 张
          </span>
        </div>
      </div>

      {couponsQuery.isLoading ? (
        <div
          className={
            showVisualStats
              ? "grid gap-5 md:grid-cols-2 xl:grid-cols-3"
              : "space-y-2"
          }
        >
          {Array.from({ length: showVisualStats ? 3 : 5 }).map((_, index) => (
            <Skeleton
              key={index}
              className={
                showVisualStats ? "h-[320px] w-full rounded-2xl" : "h-20 w-full rounded-xl"
              }
            />
          ))}
        </div>
      ) : couponsQuery.isError ? (
        <ErrorState
          title="优惠券加载失败"
          description={getErrorMessage(couponsQuery.error)}
          onRetry={() => void couponsQuery.refetch()}
        />
      ) : filteredCoupons.length === 0 ? (
        <EmptyState
          icon={TicketPercent}
          title={search || statusFilter ? "没有匹配的优惠券" : "还没有优惠券"}
          description={
            search || statusFilter
              ? "调整筛选条件后再试试。"
              : "创建一个优惠券来设置门槛、有效期与适用范围。"
          }
          action={
            search || statusFilter ? undefined : (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                新建优惠券
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          {showVisualStats ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {records.map((coupon, index) => (
                <AdminCouponCard
                  key={coupon.id}
                  coupon={coupon}
                  stats={statsByCoupon.get(coupon.id)}
                  index={index}
                  globalMax={globalMax}
                  toggling={
                    statusMutation.isPending && statusMutation.variables?.id === coupon.id
                  }
                  onEdit={openEdit}
                  onToggle={(target) => statusMutation.mutate(target)}
                />
              ))}
            </div>
          ) : (
            <TableCard
              storageKey="admin-coupons-list"
              leading={
                <>
                  <h2 className="text-sm font-semibold tracking-tight text-foreground">
                    优惠券列表
                  </h2>
                  <Badge variant="outline">{formatNumber(total)} 张</Badge>
                </>
              }
              onRefresh={() => couponsQuery.refetch()}
              refreshing={couponsQuery.isFetching}
            >
              <TableWrap>
                <Table>
                  <THead>
                    <TR>
                      <TH className="pl-4">优惠券</TH>
                      <TH>状态</TH>
                      <TH>优惠内容</TH>
                      <TH>有效期</TH>
                      <TH>发放</TH>
                      <TH>领取</TH>
                      <TH>使用</TH>
                      <TH>过期</TH>
                      <TH>领取率</TH>
                      <TH>使用率</TH>
                      <TH className="pr-4 text-right">操作</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {records.map((coupon) => (
                      <AdminCouponListItem
                        key={coupon.id}
                        coupon={coupon}
                        stats={statsByCoupon.get(coupon.id)}
                        toggling={
                          statusMutation.isPending && statusMutation.variables?.id === coupon.id
                        }
                        onEdit={openEdit}
                        onToggle={(target) => statusMutation.mutate(target)}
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
          if (saveMutation.isPending) return;
          setDialogOpen(open);
          if (!open) setFormError("");
        }}
        title={editing ? "编辑优惠券" : "新建优惠券"}
        description="优惠金额会从订单商品金额中抵扣，指定商品券仅统计适用商品小计。"
        size="lg"
        className="shadow-none!"
        topAccentClassName="bg-gradient-to-r from-primary-solid to-primary"
        icon={
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-solid to-primary text-primary-foreground shadow-lg shadow-primary/25">
            <Ticket className="h-5 w-5" />
          </span>
        }
        headerClassName="border-b border-border/60 bg-gradient-to-r from-primary/[0.08] via-primary/[0.04] to-primary/[0.02] px-6 py-5"
        contentClassName="px-6 py-5"
        footerClassName="border-t border-border/60 bg-muted/20 pl-6 pr-[24px] pt-4 pb-[44px]"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDialogOpen(false)}
              disabled={saveMutation.isPending}
              className="cursor-pointer rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-muted/50 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
            >
              取消
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={saveMutation.isPending}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-primary-solid to-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:shadow-xl hover:shadow-primary/25 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {editing ? "保存修改" : "创建优惠券"}
            </button>
          </>
        }
      >
        <div className="space-y-6">
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              <h3 className="text-sm font-bold">基本信息</h3>
            </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="coupon-name">优惠券名称</Label>
              <Input
                id="coupon-name"
                data-autofocus
                className="h-11 rounded-xl border border-border/60 bg-card/80 shadow-sm"
                value={form.name}
                maxLength={100}
                placeholder="例如：新客立减 20 元券"
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="coupon-threshold">使用门槛（元）</Label>
              <Input
                id="coupon-threshold"
                type="number"
                className="h-11 rounded-xl border border-border/60 bg-card/80 shadow-sm"
                min={0}
                step="0.01"
                value={form.thresholdAmount}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    thresholdAmount: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="coupon-discount">优惠金额（元）</Label>
              <Input
                id="coupon-discount"
                type="number"
                className="h-11 rounded-xl border border-border/60 bg-card/80 shadow-sm"
                min={0.01}
                step="0.01"
                value={form.discountAmount}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    discountAmount: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>适用范围</Label>
              <CustomSelect
                className="w-full justify-between rounded-xl border border-border/60 bg-card/80 shadow-sm"
                options={scopeOptions}
                value={form.scopeType}
                placeholderSelectable={false}
                onChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    scopeType: value as CouponScopeType,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>状态</Label>
              <CustomSelect
                className="w-full justify-between rounded-xl border border-border/60 bg-card/80 shadow-sm"
                options={statusOptions}
                value={form.status}
                placeholderSelectable={false}
                onChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    status: value as CouponStatus,
                  }))
                }
              />
            </div>
            <div className="mt-2 flex items-center gap-2 border-t border-border/60 pt-4 sm:col-span-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              <h3 className="text-sm font-bold">有效期设置</h3>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>有效期类型</Label>
              <CustomSelect
                className="w-full justify-between rounded-xl border border-border/60 bg-card/80 shadow-sm"
                options={validityTypeOptions}
                value={form.validityType}
                placeholderSelectable={false}
                onChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    validityType: value as CouponValidityType,
                  }))
                }
              />
            </div>
            {form.validityType === "FIXED" ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="coupon-valid-from">开始时间</Label>
                  <Input
                    id="coupon-valid-from"
                    type="datetime-local"
                    className="h-11 rounded-xl border border-border/60 bg-card/80 shadow-sm"
                    value={form.validFrom}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        validFrom: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="coupon-valid-to">结束时间</Label>
                  <Input
                    id="coupon-valid-to"
                    type="datetime-local"
                    className="h-11 rounded-xl border border-border/60 bg-card/80 shadow-sm"
                    value={form.validTo}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        validTo: event.target.value,
                      }))
                    }
                  />
                </div>
              </>
            ) : null}
            {form.validityType === "REGISTRATION" ? (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="coupon-registration-days">注册后有效天数</Label>
                <Input
                  id="coupon-registration-days"
                  type="number"
                  className="h-11 rounded-xl border border-border/60 bg-card/80 shadow-sm"
                  min={1}
                  max={3650}
                  value={form.registrationValidDays}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      registrationValidDays: event.target.value,
                    }))
                  }
                />
                <p className="text-[11px] text-muted-foreground">
                  每张券从该用户注册时间开始计算有效期，发放时会快照实际起止时间。
                </p>
              </div>
            ) : null}
            {form.validityType === "FESTIVAL" ? (
              <div className="space-y-1.5 sm:col-span-2">
                <Label>节日</Label>
                <CustomSelect
                  className="w-full justify-between rounded-xl border border-border/60 bg-card/80 shadow-sm"
                  options={couponFestivalOptions}
                  value={form.festivalId}
                  placeholder={
                    festivalsQuery.isLoading ? "节日加载中" : "请选择节日"
                  }
                  placeholderSelectable={false}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, festivalId: value }))
                  }
                />
                <p className="text-[11px] text-muted-foreground">
                  节日按每年固定月日循环，发放时取当前或下一次节日区间。
                </p>
              </div>
            ) : null}
          </div>
          </section>

          {form.scopeType === "PRODUCT" ? (
            <section className="space-y-3">
              <div className="flex items-center gap-2 border-t border-border/60 pt-4">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                <h3 className="text-sm font-bold">适用商品</h3>
              </div>
              <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>适用商品</Label>
                <span className="text-[11px] text-muted-foreground">
                  共 {filteredProducts.length} 个，已选 {form.productIds.length} 个
                </span>
              </div>
              <div className="grid gap-2 rounded-lg border border-border/60 bg-muted/15 p-2.5 sm:grid-cols-2 lg:grid-cols-3">
                <CustomSelect
                  className="w-full justify-between rounded-xl border border-border/60 bg-card/80 shadow-sm"
                  options={categoryOptions}
                  value={productFilter.category}
                  placeholder="全部分类"
                  onChange={(value) =>
                    setProductFilter((current) => ({ ...current, category: value }))
                  }
                />
                <CustomSelect
                  className="w-full justify-between rounded-xl border border-border/60 bg-card/80 shadow-sm"
                  options={meaningOptions}
                  value={productFilter.flowerMeaning}
                  placeholder="全部花语"
                  onChange={(value) =>
                    setProductFilter((current) => ({ ...current, flowerMeaning: value }))
                  }
                />
                <CustomSelect
                  className="w-full justify-between rounded-xl border border-border/60 bg-card/80 shadow-sm"
                  options={occasionOptions}
                  value={productFilter.occasion}
                  placeholder="全部场合"
                  onChange={(value) =>
                    setProductFilter((current) => ({ ...current, occasion: value }))
                  }
                />
                <CustomSelect
                  className="w-full justify-between rounded-xl border border-border/60 bg-card/80 shadow-sm"
                  options={festivalOptions}
                  value={productFilter.festival}
                  placeholder="全部节日"
                  onChange={(value) =>
                    setProductFilter((current) => ({ ...current, festival: value }))
                  }
                />
                <CustomSelect
                  className="w-full justify-between rounded-xl border border-border/60 bg-card/80 shadow-sm"
                  options={seasonOptions}
                  value={productFilter.season}
                  placeholder="全部季节"
                  onChange={(value) =>
                    setProductFilter((current) => ({ ...current, season: value }))
                  }
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="justify-center text-muted-foreground"
                  onClick={() => setProductFilter(EMPTY_PRODUCT_FILTER)}
                >
                  重置筛选
                </Button>
              </div>
              <div className="max-h-56 overflow-y-auto rounded-lg border border-border/60 p-2">
                {productsQuery.isLoading ? (
                  <div className="space-y-2 p-1">
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                ) : productsQuery.isError ? (
                  <ErrorState
                    compact
                    title="商品加载失败"
                    description={getErrorMessage(productsQuery.error)}
                    onRetry={() => void productsQuery.refetch()}
                  />
                ) : filteredProducts.length === 0 ? (
                  <p className="px-2 py-4 text-center text-[11px] text-muted-foreground">
                    没有符合筛选条件的商品，试试重置筛选。
                  </p>
                ) : (
                  <div className="grid gap-1 sm:grid-cols-2">
                    {filteredProducts.map((product) => (
                      <label
                        key={product.id}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted/50"
                      >
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 accent-primary"
                          checked={form.productIds.includes(product.id)}
                          onChange={() => toggleProduct(product.id)}
                        />
                        <span className="min-w-0 truncate">
                          #{product.id} {product.name}
                        </span>
                        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                          {product.status === "OFF_SHELF" ? "已下架" : formatCurrency(product.price)}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              </div>
            </section>
          ) : null}

          {formError ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive">
              {formError}
            </p>
          ) : null}
        </div>
      </Dialog>
    </div>
  );
}
