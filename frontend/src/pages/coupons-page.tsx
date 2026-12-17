import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, TicketPercent } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { ListSearch } from "@/components/ui/list-search";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CouponTicketCard } from "@/components/domain/coupon-ticket-card";
import { useMyCouponsAllQuery } from "@/hooks/queries";
import { useClientPagination } from "@/hooks/use-client-pagination";
import { getErrorMessage } from "@/lib/api-client";
import { PAGE_SIZE_OPTIONS } from "@/lib/page-size-options";
import type { CustomerCouponVO, UserCouponStatus } from "@/types/api";

type CouponTab = Extract<UserCouponStatus, "UNUSED" | "USED" | "EXPIRED">;

const TAB_LABELS: Record<CouponTab, string> = {
  UNUSED: "未使用",
  USED: "已使用",
  EXPIRED: "已过期",
};

const COUPON_PAGE_SIZE = 6;

function sourceLabel(coupon: CustomerCouponVO) {
  if (coupon.sourceType === "DISTRIBUTION") return "活动发放";
  if (coupon.sourceOrderId) return "订单奖励";
  return "优惠券";
}

export function CouponsPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<CouponTab>("UNUSED");
  const [keyword, setKeyword] = useState("");
  const couponsQuery = useMyCouponsAllQuery();
  const allCoupons = useMemo(() => couponsQuery.data ?? [], [couponsQuery.data]);
  const coupons = useMemo(
    () => allCoupons.filter((coupon) => coupon.status !== "UNCLAIMED"),
    [allCoupons],
  );
  const counts = useMemo(
    () => ({
      UNUSED: coupons.filter((coupon) => coupon.status === "UNUSED").length,
      USED: coupons.filter((coupon) => coupon.status === "USED").length,
      EXPIRED: coupons.filter((coupon) => coupon.status === "EXPIRED").length,
    }),
    [coupons],
  );
  const search = keyword.trim().toLowerCase();
  const filteredCoupons = useMemo(() => {
    if (!search) return coupons;
    return coupons.filter((coupon) =>
      [
        coupon.name,
        sourceLabel(coupon),
        coupon.scopeType === "PRODUCT" ? "指定商品" : "全场商品",
        ...coupon.productNames,
        String(coupon.thresholdAmount),
        String(coupon.discountAmount),
      ].some((value) => value?.toLowerCase().includes(search)),
    );
  }, [coupons, search]);
  const filteredCounts = useMemo(
    () => ({
      UNUSED: filteredCoupons.filter((coupon) => coupon.status === "UNUSED").length,
      USED: filteredCoupons.filter((coupon) => coupon.status === "USED").length,
      EXPIRED: filteredCoupons.filter((coupon) => coupon.status === "EXPIRED").length,
    }),
    [filteredCoupons],
  );
  const ownedCounts = useMemo(() => {
    const countsByCoupon = new Map<number, number>();
    allCoupons.forEach((coupon) => {
      countsByCoupon.set(
        coupon.couponId,
        (countsByCoupon.get(coupon.couponId) ?? 0) + 1,
      );
    });
    return countsByCoupon;
  }, [allCoupons]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">我的优惠券</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            领取或商家发放的优惠券，结算时满足门槛即可抵扣。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <Badge variant="outline">可用 {counts.UNUSED}</Badge>
          <Badge variant="outline">已使用 {counts.USED}</Badge>
          <Badge variant="outline">已过期 {counts.EXPIRED}</Badge>
        </div>
      </div>

      {!couponsQuery.isLoading && !couponsQuery.isError && coupons.length > 0 ? (
        <div className="ui-card w-full p-3 sm:w-1/3">
          <ListSearch
            value={keyword}
            onChange={setKeyword}
            placeholder="搜索券名称、适用商品或来源"
            aria-label="搜索我的优惠券"
          />
        </div>
      ) : null}

      {couponsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-52 w-full rounded-[18px]" />
          ))}
        </div>
      ) : couponsQuery.isError ? (
        <ErrorState
          title="优惠券加载失败"
          description={getErrorMessage(couponsQuery.error)}
          onRetry={() => void couponsQuery.refetch()}
        />
      ) : coupons.length === 0 ? (
        <EmptyState
          icon={TicketPercent}
          title="还没有优惠券"
          description="关注首页和商家活动，领取后可以在这里查看。"
          action={
            <Button variant="outline" size="sm" onClick={() => navigate("/products")}>
              去逛逛
            </Button>
          }
        />
      ) : (
        <Tabs value={tab} onValueChange={(value) => setTab(value as CouponTab)}>
          <TabsList>
            {(Object.keys(TAB_LABELS) as CouponTab[]).map((key) => (
              <TabsTrigger key={key} value={key}>
                {TAB_LABELS[key]} ({filteredCounts[key]})
              </TabsTrigger>
            ))}
          </TabsList>
          {(Object.keys(TAB_LABELS) as CouponTab[]).map((key) => (
            <TabsContent key={key} value={key} className="mt-4">
              <CouponTabPanel
                tab={key}
                items={filteredCoupons.filter((coupon) => coupon.status === key)}
                ownedCounts={ownedCounts}
                search={keyword.trim()}
                onClearSearch={() => setKeyword("")}
              />
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}

interface CouponTabPanelProps {
  tab: CouponTab;
  items: CustomerCouponVO[];
  ownedCounts: Map<number, number>;
  search: string;
  onClearSearch: () => void;
}

function CouponTabPanel({
  tab,
  items,
  ownedCounts,
  search,
  onClearSearch,
}: CouponTabPanelProps) {
  const navigate = useNavigate();
  const { page, pages, total, pageSize, records, setPage, setPageSize, resetPage } =
    useClientPagination(items, COUPON_PAGE_SIZE);

  useEffect(() => {
    resetPage();
  }, [search, resetPage]);

  if (items.length === 0) {
    return search ? (
      <EmptyState
        bare
        icon={Search}
        title={`没有匹配“${search}”的优惠券`}
        description="试试券名称、适用商品或来源关键词。"
        action={
          <Button variant="outline" size="sm" onClick={onClearSearch}>
            清除搜索
          </Button>
        }
      />
    ) : (
      <EmptyState
        bare
        icon={TicketPercent}
        title={`暂无${TAB_LABELS[tab]}优惠券`}
        description={
          tab === "UNUSED"
            ? "去首页领取可用的优惠券吧。"
            : "使用或过期的优惠券会归档在这里。"
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="stagger-list grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {records.map((coupon) => (
          <CouponTicketCard
            key={coupon.id}
            coupon={coupon}
            state={
              tab === "UNUSED" ? "unused" : tab === "USED" ? "used" : "expired"
            }
            perUserLimit={
              coupon.sourceType === "DISTRIBUTION"
                ? 1
                : Math.max(1, ownedCounts.get(coupon.couponId) ?? 1)
            }
            sourceLabel={sourceLabel(coupon)}
            onAction={() => navigate("/products")}
            className="h-full"
          />
        ))}
      </div>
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
  );
}
