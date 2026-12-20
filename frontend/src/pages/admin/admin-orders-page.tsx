import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  ClipboardList,
  Loader2,
  PackageCheck,
  RotateCcw,
  Save,
  ShoppingBag,
  Timer,
  UsersRound,
} from "lucide-react";
import { adminService } from "@/lib/services";
import { queryKeys, queryPolicy } from "@/lib/query-keys";
import { getErrorMessage } from "@/lib/api-client";
import { readDateRange, writeDateRange } from "@/lib/date-range";
import { formatNumber } from "@/lib/format";
import type { OrderStatus } from "@/types/api";
import { OrderStatusPie } from "@/components/domain/order-status-pie";
import { OrderFulfillmentPanel } from "@/components/domain/order-fulfillment-panel";
import { StatCard } from "@/components/domain/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateRangeFilter } from "@/components/ui/date-range-filter";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RefreshButton } from "@/components/ui/refresh-button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/stores/toast";

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--popover-foreground)",
  boxShadow: "0 8px 24px rgb(15 23 42 / 0.08)",
};

export function AdminOrdersPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [paymentTimeout, setPaymentTimeout] = useState("30");
  const { start, end } = readDateRange(searchParams);
  const queryStart = start || undefined;
  const queryEnd = end || undefined;

  const updateRange = (nextStart: string, nextEnd: string) => {
    const next = writeDateRange(searchParams, nextStart, nextEnd);
    next.delete("page");
    setSearchParams(next, { replace: true });
  };

  const showStatusOrders = (status: OrderStatus) => {
    const next = new URLSearchParams(searchParams);
    next.set("status", status);
    next.delete("page");
    navigate(`/admin/orders?${next.toString()}#admin-order-fulfillment`);
    window.requestAnimationFrame(() => {
      document
        .getElementById("admin-order-fulfillment")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  useEffect(() => {
    if (location.hash !== "#admin-order-fulfillment") return;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById("admin-order-fulfillment")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.hash, location.key]);

  const overview = useQuery({
    queryKey: queryKeys.adminOverview(start, end),
    queryFn: () => adminService.overview(queryStart, queryEnd),
    ...queryPolicy.stats,
  });
  const statuses = useQuery({
    queryKey: queryKeys.adminOrderStatus(start, end),
    queryFn: () => adminService.orderStatus(queryStart, queryEnd),
    ...queryPolicy.stats,
  });
  const staffCompletions = useQuery({
    queryKey: queryKeys.adminStaffCompletions(start, end),
    queryFn: () => adminService.staffCompletions(queryStart, queryEnd),
    ...queryPolicy.stats,
  });
  const orderSettings = useQuery({
    queryKey: queryKeys.adminOrderSettings,
    queryFn: adminService.orderSettings,
  });

  useEffect(() => {
    if (!orderSettings.data) return;
    setPaymentTimeout(String(orderSettings.data.paymentTimeoutMinutes));
  }, [orderSettings.data]);

  const timeoutMutation = useMutation({
    mutationFn: () => adminService.updateOrderSettings(Number(paymentTimeout)),
    onSuccess: (settings) => {
      setPaymentTimeout(String(settings.paymentTimeoutMinutes));
      queryClient.setQueryData(queryKeys.adminOrderSettings, settings);
      toast.success(
        "支付限时已保存",
        `新订单的支付截止时间将按 ${settings.paymentTimeoutMinutes} 分钟计算。`,
      );
    },
    onError: (error) => toast.error("保存支付限时失败", getErrorMessage(error)),
  });

  const timeoutValue = Number(paymentTimeout);
  const timeoutValid =
    Number.isInteger(timeoutValue) && timeoutValue >= 1 && timeoutValue <= 1440;
  const timeoutDirty =
    !orderSettings.data || timeoutValue !== orderSettings.data.paymentTimeoutMinutes;

  const statusCount = (status: OrderStatus) =>
    statuses.data?.find((item) => item.status === status)?.count ?? 0;
  const statusTotal = statuses.data?.reduce((sum, item) => sum + item.count, 0) ?? 0;
  const staffTotal =
    staffCompletions.data?.reduce((sum, item) => sum + item.completedOrders, 0) ?? 0;

  const refreshing =
    overview.isFetching ||
    statuses.isFetching ||
    staffCompletions.isFetching ||
    orderSettings.isFetching;

  const refreshAll = () => {
    void overview.refetch();
    void statuses.refetch();
    void staffCompletions.refetch();
    void orderSettings.refetch();
  };

  if (overview.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (overview.isError) {
    return (
      <ErrorState
        title="订单数据加载失败"
        description={getErrorMessage(overview.error)}
        onRetry={() => void overview.refetch()}
      />
    );
  }

  const data = overview.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">订单总览</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            查看订单结构、待处理量、员工完成统计与全部门店履约列表，可按日期筛选并实时刷新。
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DateRangeFilter start={start} end={end} onChange={updateRange} />
          <RefreshButton
            variant="outline"
            size="sm"
            disabled={refreshing}
            refreshing={refreshing}
            onRefresh={refreshAll}
          />
        </div>
      </div>

      <section className="stagger-list grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          icon={ClipboardList}
          label="订单总数"
          value={formatNumber(data?.totalOrders)}
          hint={`今日新增 ${formatNumber(data?.todayOrders)} 笔`}
          filled
        />
        <StatCard
          icon={PackageCheck}
          label="待接单"
          value={formatNumber(statusCount("PAID"))}
          hint="已支付，等待店员接单"
        />
        <StatCard
          icon={ShoppingBag}
          label="履约中"
          value={formatNumber(statusCount("FULFILLING"))}
          hint="制作与配送进行中"
        />
        <StatCard
          icon={RotateCcw}
          label="售后处理中"
          value={formatNumber(statusCount("AFTER_SALE"))}
          hint="等待审核或退款"
        />
        <StatCard
          icon={CheckCircle2}
          label="已完成"
          value={formatNumber(statusCount("COMPLETED"))}
          hint="已签收完成履约"
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="ui-card p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">员工完成订单</h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                按接单员工归属，区分本人签收与管理员代签，共 {formatNumber(staffTotal)} 笔。
              </p>
            </div>
            <Badge variant="secondary">
              {formatNumber(staffCompletions.data?.length ?? 0)} 位员工
            </Badge>
          </div>

          {staffCompletions.isLoading ? (
            <Skeleton className="mt-4 h-72 w-full rounded-lg" />
          ) : staffCompletions.isError ? (
            <ErrorState
              className="mt-4"
              compact
              title="员工统计加载失败"
              description={getErrorMessage(staffCompletions.error)}
              onRetry={() => void staffCompletions.refetch()}
            />
          ) : !staffCompletions.data || staffCompletions.data.length === 0 ? (
            <EmptyState
              className="mt-4"
              icon={UsersRound}
              title="暂无完成记录"
              description="员工将订单推进到已签收后，这里会展示完成统计。"
              bare
            />
          ) : (
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={staffCompletions.data}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="staffName"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                    width={36}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                    formatter={(value: number, name: string) => [
                      `${formatNumber(value)} 笔`,
                      name,
                    ]}
                    labelFormatter={(label: string) => `员工 ${label}`}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 11, paddingTop: 4 }}
                    iconType="circle"
                    iconSize={8}
                  />
                  <Bar
                    dataKey="selfSignedOrders"
                    name="员工本人签收"
                    stackId="staff-completion"
                    fill="var(--primary)"
                    maxBarSize={64}
                  />
                  <Bar
                    dataKey="adminSignedOrders"
                    name="管理员代签"
                    stackId="staff-completion"
                    fill="var(--warning)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={64}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="ui-card p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">订单状态分布</h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                所选范围内 7 种状态，包含数量为 0 的项。
              </p>
            </div>
            <Badge variant="secondary">共 {formatNumber(statusTotal)} 笔</Badge>
          </div>

          {statuses.isLoading ? (
            <Skeleton className="mt-4 h-64 w-full rounded-lg" />
          ) : statuses.isError ? (
            <ErrorState
              className="mt-4"
              compact
              title="状态数据加载失败"
              description={getErrorMessage(statuses.error)}
              onRetry={() => void statuses.refetch()}
            />
          ) : statusTotal === 0 ? (
            <EmptyState
              className="mt-4"
              icon={ClipboardList}
              title="所选日期暂无订单"
              description="换一个日期范围，或清除筛选查看全部订单。"
              bare
            />
          ) : (
            <OrderStatusPie
              className="mt-4"
              data={statuses.data ?? []}
              total={statusTotal}
              onView={showStatusOrders}
            />
          )}
        </div>
      </div>

      <section className="ui-card p-4 md:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Timer className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold tracking-tight">支付限时</h2>
                <Badge variant="secondary">仅影响新订单</Badge>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                设置待支付订单的支付截止时间，超时后系统自动取消并恢复库存。
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                创建订单时写入支付截止时间，已有订单不受影响。
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 lg:shrink-0 lg:items-end">
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-full space-y-1.5 sm:w-44">
                <Label htmlFor="admin-payment-timeout">支付时限（分钟）</Label>
                <div className="relative">
                  <Input
                    id="admin-payment-timeout"
                    type="number"
                    min={1}
                    max={1440}
                    step={1}
                    inputMode="numeric"
                    value={paymentTimeout}
                    disabled={orderSettings.isLoading || timeoutMutation.isPending}
                    aria-invalid={!timeoutValid || undefined}
                    onChange={(event) => setPaymentTimeout(event.target.value)}
                    className="pr-12"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] text-muted-foreground">
                    分钟
                  </span>
                </div>
              </div>
              <Button
                size="sm"
                disabled={
                  !timeoutValid ||
                  !timeoutDirty ||
                  timeoutMutation.isPending ||
                  orderSettings.isLoading
                }
                aria-busy={timeoutMutation.isPending || undefined}
                onClick={() => timeoutMutation.mutate()}
              >
                {timeoutMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                保存设置
              </Button>
            </div>
            {orderSettings.isError ? (
              <p className="text-[11px] text-destructive">支付限时加载失败，请刷新重试。</p>
            ) : !timeoutValid ? (
              <p className="text-[11px] text-destructive">请输入 1–1440 的整数分钟。</p>
            ) : null}
          </div>
        </div>
      </section>

      <section
        id="admin-order-fulfillment"
        className="scroll-mt-24 border-t border-border/60 pt-5"
      >
        <OrderFulfillmentPanel detailBasePath="/admin/orders" />
      </section>
    </div>
  );
}
