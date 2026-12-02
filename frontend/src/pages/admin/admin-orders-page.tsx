import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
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
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  UsersRound,
} from "lucide-react";
import { adminService } from "@/lib/services";
import { queryKeys, queryPolicy } from "@/lib/query-keys";
import { getErrorMessage } from "@/lib/api-client";
import { formatNumber } from "@/lib/format";
import type { OrderStatus } from "@/types/api";
import { orderStatusVariant } from "@/components/domain/status-badge";
import { StatCard } from "@/components/domain/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";

const statusColors: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "bg-amber-400",
  PAID: "bg-sky-400",
  FULFILLING: "bg-indigo-400",
  COMPLETED: "bg-emerald-400",
  CANCELLED: "bg-slate-300",
  AFTER_SALE: "bg-orange-400",
  REFUNDED: "bg-rose-400",
};

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--popover-foreground)",
  boxShadow: "0 8px 24px rgb(15 23 42 / 0.08)",
};

export function AdminOrdersPage() {
  const overview = useQuery({
    queryKey: queryKeys.adminOverview,
    queryFn: adminService.overview,
    ...queryPolicy.stats,
  });
  const statuses = useQuery({
    queryKey: queryKeys.adminOrderStatus,
    queryFn: adminService.orderStatus,
    ...queryPolicy.stats,
  });
  const staffCompletions = useQuery({
    queryKey: queryKeys.adminStaffCompletions,
    queryFn: adminService.staffCompletions,
    ...queryPolicy.stats,
  });

  const statusCount = (status: OrderStatus) =>
    statuses.data?.find((item) => item.status === status)?.count ?? 0;
  const statusTotal = statuses.data?.reduce((sum, item) => sum + item.count, 0) ?? 0;
  const staffTotal =
    staffCompletions.data?.reduce((sum, item) => sum + item.completedOrders, 0) ?? 0;

  const refreshing =
    overview.isFetching || statuses.isFetching || staffCompletions.isFetching;

  const refreshAll = () => {
    void overview.refetch();
    void statuses.refetch();
    void staffCompletions.refetch();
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
        title="订单数据没送到"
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
            查看订单结构、待处理量与员工完成订单统计，数据实时刷新。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/staff/orders">
              <ClipboardList className="h-3.5 w-3.5" />
              履约工作台
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={refreshing}
            aria-busy={refreshing || undefined}
            onClick={refreshAll}
          >
            {refreshing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            刷新
          </Button>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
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
                按签收节点操作人统计，共 {formatNumber(staffTotal)} 笔。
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
                    formatter={(value: number) => [formatNumber(value), "完成订单"]}
                    labelFormatter={(label: string) => `员工 ${label}`}
                  />
                  <Bar
                    dataKey="completedOrders"
                    fill="var(--primary)"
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
                全部 7 种状态，包含数量为 0 的项。
              </p>
            </div>
            <Badge variant="secondary">共 {formatNumber(statusTotal)} 笔</Badge>
          </div>

          {statuses.isLoading ? (
            <div className="mt-4 space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-8 w-full" />
              ))}
            </div>
          ) : statuses.isError ? (
            <ErrorState
              className="mt-4"
              compact
              title="状态数据加载失败"
              description={getErrorMessage(statuses.error)}
              onRetry={() => void statuses.refetch()}
            />
          ) : (
            <div className="mt-4 space-y-3">
              {(statuses.data ?? []).map((item) => {
                const percent = statusTotal > 0 ? (item.count / statusTotal) * 100 : 0;
                return (
                  <div key={item.status}>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant={orderStatusVariant[item.status]}>
                          {item.statusLabel}
                        </Badge>
                        <Link
                          to={`/staff/orders?status=${item.status}`}
                          className="text-[10px] text-muted-foreground hover:text-primary"
                        >
                          查看
                        </Link>
                      </div>
                      <span className="text-xs text-muted-foreground tabular">
                        {formatNumber(item.count)} 笔 · {percent.toFixed(1)}%
                      </span>
                    </div>
                    <Progress
                      value={percent}
                      label={`${item.statusLabel}占比`}
                      indicatorClassName={statusColors[item.status]}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <p className="text-center text-[11px] text-muted-foreground">
        统计口径以已签收履约记录为准，完成量按员工去重订单数计算。
      </p>
    </div>
  );
}
