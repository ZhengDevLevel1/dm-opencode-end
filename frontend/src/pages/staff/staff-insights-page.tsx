import { useDeferredValue, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Activity,
  Clock3,
  Eye,
  Heart,
  MessageSquareText,
  MousePointerClick,
  Radio,
  RefreshCw,
  ShoppingBag,
  Star,
  UsersRound,
} from "lucide-react";
import {
  useStaffInsightCustomerQuery,
  useStaffInsightCustomersQuery,
  useStaffInsightsOverviewQuery,
} from "@/hooks/queries";
import { readDateRange, writeDateRange } from "@/lib/date-range";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { getErrorMessage } from "@/lib/api-client";
import type {
  CustomerInsightDetailVO,
  CustomerInsightVO,
  InsightsQuery,
  ProductInsightVO,
} from "@/types/api";
import { DateRangeFilter } from "@/components/ui/date-range-filter";
import { UserAvatar } from "@/components/domain/user-avatar";
import { ProductImage } from "@/components/domain/product-image";
import { StatCard } from "@/components/domain/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { ListSearch } from "@/components/ui/list-search";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TBody, TD, TH, THead, TR, TableWrap } from "@/components/ui/table";
import { TableCard } from "@/components/ui/table-toolbar";

const PAGE_SIZE = 10;

function customerName(customer: CustomerInsightVO) {
  return customer.nickname || customer.username;
}

function formatMinutes(value?: number | null) {
  if (!value) return "0 分钟";
  if (value < 60) return `${Math.round(value)} 分钟`;
  return `${(value / 60).toFixed(1)} 小时`;
}

function onlineBadge(online: boolean) {
  return (
    <Badge variant={online ? "success" : "secondary"}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${online ? "bg-success" : "bg-muted-foreground/50"}`}
      />
      {online ? "在线" : "离线"}
    </Badge>
  );
}

function ProductRankList({
  items,
  emptyText,
}: {
  items: ProductInsightVO[];
  emptyText: string;
}) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-xs text-muted-foreground">{emptyText}</p>;
  }
  return (
    <ol className="space-y-2.5">
      {items.map((item, index) => (
        <li key={`${item.productId}-${index}`} className="flex items-center gap-2.5">
          <span className="w-4 shrink-0 text-center text-[11px] font-semibold text-muted-foreground tabular">
            {index + 1}
          </span>
          <ProductImage
            src={item.imageUrl}
            alt={item.name}
            seed={item.name}
            className="h-9 w-9 shrink-0 rounded-lg"
            iconClassName="h-4 w-4"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">{item.name}</p>
            <p className="text-[10px] text-muted-foreground">
              {item.lastActiveAt ? formatDateTime(item.lastActiveAt) : "暂无时间"}
            </p>
          </div>
          <span className="shrink-0 text-xs font-semibold tabular">{item.count}</span>
        </li>
      ))}
    </ol>
  );
}

function DetailList({
  title,
  count,
  empty,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border/60 p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <h4 className="text-xs font-semibold tracking-tight">{title}</h4>
        <span className="text-[10px] text-muted-foreground tabular">{count} 条</span>
      </div>
      {count === 0 ? (
        <p className="py-3 text-center text-[11px] text-muted-foreground">{empty}</p>
      ) : (
        <div className="max-h-64 overflow-y-auto overscroll-contain pr-1">{children}</div>
      )}
    </section>
  );
}

function CustomerDetailDialog({
  userId,
  range,
  onClose,
}: {
  userId: number | null;
  range: InsightsQuery;
  onClose: () => void;
}) {
  const detailQuery = useStaffInsightCustomerQuery(userId, range);
  const detail: CustomerInsightDetailVO | undefined = detailQuery.data;
  const customer = detail?.customer;

  return (
    <Dialog
      open={Boolean(userId)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="客户洞察详情"
      description="统计范围仅影响浏览、点击与在线时长，收藏、购物车与评价为当前全量数据。"
      size="xl"
    >
      {detailQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : detailQuery.isError ? (
        <ErrorState
          title="客户详情加载失败"
          description={getErrorMessage(detailQuery.error)}
          onRetry={() => void detailQuery.refetch()}
        />
      ) : detail && customer ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-muted/30 p-3">
            <UserAvatar name={customerName(customer)} src={customer.avatarUrl} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold">{customerName(customer)}</p>
                {onlineBadge(customer.online)}
                <Badge variant="outline">{customer.status === "ENABLED" ? "启用" : "禁用"}</Badge>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                @{customer.username}
                {customer.phone ? ` · ${customer.phone}` : ""}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                在线时长 {formatMinutes(customer.onlineMinutes)}
                {customer.lastActiveAt
                  ? ` · 最近活跃 ${formatDateTime(customer.lastActiveAt)}`
                  : ""}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <StatCard icon={Eye} label="浏览" value={formatNumber(customer.viewCount)} />
            <StatCard
              icon={MousePointerClick}
              label="点击"
              value={formatNumber(customer.clickCount)}
            />
            <StatCard icon={Heart} label="收藏" value={formatNumber(customer.favoriteCount)} />
            <StatCard icon={ShoppingBag} label="购物车" value={formatNumber(customer.cartCount)} />
            <StatCard
              icon={MessageSquareText}
              label="评价"
              value={formatNumber(customer.reviewCount)}
            />
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <DetailList
              title="浏览商品"
              count={detail.viewedProducts.length}
              empty="统计范围内暂无浏览"
            >
              <ProductRankList items={detail.viewedProducts} emptyText="暂无浏览" />
            </DetailList>
            <DetailList
              title="点击商品"
              count={detail.clickedProducts.length}
              empty="统计范围内暂无点击"
            >
              <ProductRankList items={detail.clickedProducts} emptyText="暂无点击" />
            </DetailList>
            <DetailList
              title="收藏商品"
              count={detail.favoriteProducts.length}
              empty="暂无收藏"
            >
              <ul className="space-y-2">
                {detail.favoriteProducts.map((item) => (
                  <li key={`fav-${item.productId}`} className="flex items-center gap-2.5">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.name}
                      seed={item.name}
                      className="h-9 w-9 shrink-0 rounded-lg"
                      iconClassName="h-4 w-4"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{item.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs tabular">
                      {formatCurrency(item.price)}
                    </span>
                  </li>
                ))}
              </ul>
            </DetailList>
            <DetailList
              title="购物车"
              count={detail.cartItems.length}
              empty="购物车为空"
            >
              <ul className="space-y-2">
                {detail.cartItems.map((item) => (
                  <li key={`cart-${item.productId}`} className="flex items-center gap-2.5">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.name}
                      seed={item.name}
                      className="h-9 w-9 shrink-0 rounded-lg"
                      iconClassName="h-4 w-4"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{item.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatCurrency(item.price)} × {item.quantity}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold tabular">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </DetailList>
          </div>

          <DetailList title="评价记录" count={detail.reviews.length} empty="暂无评价">
            <ul className="space-y-3">
              {detail.reviews.map((review) => (
                <li key={review.id} className="rounded-lg border border-border/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium">{review.productName}</p>
                    <span className="flex items-center gap-0.5 text-warning">
                      {Array.from({ length: 5 }).map((_, index) => (
                        <Star
                          key={index}
                          className={`h-3 w-3 ${
                            index < review.rating ? "fill-current" : "opacity-25"
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {review.content || "未填写评价内容"}
                  </p>
                  {review.reply ? (
                    <p className="mt-2 rounded-md bg-muted/40 px-2 py-1.5 text-[11px] text-muted-foreground">
                      商家回复：{review.reply}
                    </p>
                  ) : null}
                  <p className="mt-1.5 text-[10px] text-muted-foreground">
                    {formatDateTime(review.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          </DetailList>
        </div>
      ) : null}
    </Dialog>
  );
}

export function StaffInsightsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { start, end } = readDateRange(searchParams);
  const range: InsightsQuery = {
    start: start || undefined,
    end: end || undefined,
  };
  const [keyword, setKeyword] = useState("");
  const deferredKeyword = useDeferredValue(keyword.trim());
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  const overviewQuery = useStaffInsightsOverviewQuery(range);
  const customersQuery = useStaffInsightCustomersQuery({
    ...range,
    keyword: deferredKeyword || undefined,
    onlineOnly: onlineOnly || undefined,
    page,
    size: PAGE_SIZE,
  });
  const overview = overviewQuery.data;
  const customers = customersQuery.data?.records ?? [];

  const updateRange = (nextStart: string, nextEnd: string) => {
    setSearchParams(writeDateRange(searchParams, nextStart, nextEnd), { replace: true });
    setPage(1);
  };

  const resetFilters = () => {
    updateRange("", "");
    setKeyword("");
    setOnlineOnly(false);
  };

  const hasFilters = Boolean(start || end || keyword || onlineOnly);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">客户洞察</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            查看客户在线时长、商品浏览与点击、收藏、购物车和评价活跃度。
            {overview
              ? ` 当前统计 ${overview.startDate} 至 ${overview.endDate}。`
              : " 未选择日期时默认统计近 7 天。"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter start={start} end={end} onChange={updateRange} />
          <Button
            size="sm"
            variant="outline"
            disabled={customersQuery.isFetching}
            onClick={() => {
              void overviewQuery.refetch();
              void customersQuery.refetch();
            }}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${customersQuery.isFetching ? "animate-spin" : ""}`}
            />
            刷新
          </Button>
        </div>
      </div>

      {overviewQuery.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-[76px] w-full rounded-xl" />
          ))}
        </div>
      ) : overviewQuery.isError ? (
        <ErrorState
          title="客户概览加载失败"
          description={getErrorMessage(overviewQuery.error)}
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : overview ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={UsersRound}
              label="客户总数"
              value={formatNumber(overview.totalCustomers)}
              hint={`活跃 ${formatNumber(overview.activeCustomers)} 人`}
            />
            <StatCard
              icon={Radio}
              label="当前在线"
              value={formatNumber(overview.onlineCustomers)}
              hint={`在线率 ${overview.onlineRate.toFixed(1)}%`}
              indicator={overview.onlineCustomers > 0}
            />
            <StatCard
              icon={Clock3}
              label="人均在线"
              value={formatMinutes(overview.avgOnlineMinutes)}
              hint="按活跃客户计算"
            />
            <StatCard
              icon={Activity}
              label="浏览 / 点击"
              value={`${formatNumber(overview.totalViews)} / ${formatNumber(overview.totalClicks)}`}
              hint="统计范围内商品互动"
            />
            <StatCard
              icon={Heart}
              label="收藏总数"
              value={formatNumber(overview.favoriteCount)}
              hint="当前全量收藏"
            />
            <StatCard
              icon={ShoppingBag}
              label="购物车商品"
              value={formatNumber(overview.cartItemCount)}
              hint="当前全量购物车"
            />
            <StatCard
              icon={MessageSquareText}
              label="评价总数"
              value={formatNumber(overview.reviewCount)}
              hint="当前全量评价"
            />
            <StatCard
              icon={Eye}
              label="热门浏览商品"
              value={overview.topViewedProducts[0]?.name ?? "暂无"}
              hint={
                overview.topViewedProducts[0]
                  ? `${formatNumber(overview.topViewedProducts[0].count)} 次浏览`
                  : "统计范围内暂无浏览"
              }
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="ui-card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold tracking-tight">浏览量 Top 5</h2>
                <Badge variant="secondary">VIEW</Badge>
              </div>
              <ProductRankList
                items={overview.topViewedProducts}
                emptyText="统计范围内暂无浏览记录"
              />
            </section>
            <section className="ui-card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold tracking-tight">点击量 Top 5</h2>
                <Badge variant="secondary">CLICK</Badge>
              </div>
              <ProductRankList
                items={overview.topClickedProducts}
                emptyText="统计范围内暂无点击记录"
              />
            </section>
          </div>
        </>
      ) : null}

      <TableCard
        storageKey="staff-insights-customers"
        leading={
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
              <ListSearch
                className="pl-8"
                placeholder="搜索昵称、账号或手机号"
                value={keyword}
                onChange={(value) => {
                  setKeyword(value);
                  setPage(1);
                }}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <Switch
                checked={onlineOnly}
                onCheckedChange={(checked) => {
                  setOnlineOnly(checked);
                  setPage(1);
                }}
                label="仅看在线"
              />
              仅看在线
            </label>
            {hasFilters ? (
              <Button size="sm" variant="ghost" onClick={resetFilters}>
                清除筛选
              </Button>
            ) : null}
          </div>
        }
        onRefresh={() => customersQuery.refetch()}
        refreshing={customersQuery.isFetching}
      >
        {customersQuery.isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : customersQuery.isError ? (
          <ErrorState
            title="客户列表加载失败"
            description={getErrorMessage(customersQuery.error)}
            onRetry={() => void customersQuery.refetch()}
            compact
          />
        ) : customers.length === 0 ? (
          <EmptyState
            icon={UsersRound}
            title={hasFilters ? "没有匹配的客户" : "暂无客户数据"}
            description={
              hasFilters ? "调整日期、关键词或在线筛选后再试。" : "客户注册后会显示在这里。"
            }
            bare
          />
        ) : (
          <>
            <TableWrap>
              <Table>
                <THead>
                  <TR>
                    <TH>客户</TH>
                    <TH>状态</TH>
                    <TH className="text-right">在线时长</TH>
                    <TH className="text-right">浏览</TH>
                    <TH className="text-right">点击</TH>
                    <TH className="text-right">收藏</TH>
                    <TH className="text-right">购物车</TH>
                    <TH className="text-right">评价</TH>
                    <TH>最近活跃</TH>
                  </TR>
                </THead>
                <TBody>
                  {customers.map((customer) => (
                    <TR
                      key={customer.userId}
                      className="cursor-pointer"
                      onClick={() => setSelectedUserId(customer.userId)}
                    >
                      <TD>
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            name={customerName(customer)}
                            src={customer.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium">
                              {customerName(customer)}
                            </p>
                            <p className="truncate text-[10px] text-muted-foreground">
                              @{customer.username}
                              {customer.phone ? ` · ${customer.phone}` : ""}
                            </p>
                          </div>
                        </div>
                      </TD>
                      <TD>{onlineBadge(customer.online)}</TD>
                      <TD className="text-right tabular">{formatMinutes(customer.onlineMinutes)}</TD>
                      <TD className="text-right tabular">{formatNumber(customer.viewCount)}</TD>
                      <TD className="text-right tabular">{formatNumber(customer.clickCount)}</TD>
                      <TD className="text-right tabular">{formatNumber(customer.favoriteCount)}</TD>
                      <TD className="text-right tabular">{formatNumber(customer.cartCount)}</TD>
                      <TD className="text-right tabular">{formatNumber(customer.reviewCount)}</TD>
                      <TD className="text-[11px] text-muted-foreground">
                        {customer.lastActiveAt ? formatDateTime(customer.lastActiveAt) : "—"}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </TableWrap>
            <div className="border-t border-border/60 px-4 py-2">
              <Pagination
                page={customersQuery.data?.page ?? page}
                pages={customersQuery.data?.pages ?? 1}
                total={customersQuery.data?.total ?? 0}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </TableCard>

      <CustomerDetailDialog
        userId={selectedUserId}
        range={range}
        onClose={() => setSelectedUserId(null)}
      />
    </div>
  );
}
