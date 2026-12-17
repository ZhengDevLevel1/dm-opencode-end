import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Filter, Loader2, RotateCcw, Search, X } from "lucide-react";
import { queryKeys, queryPolicy } from "@/lib/query-keys";
import { cartService, favoriteService, productService } from "@/lib/services";
import { useDict, useFavoritesQuery } from "@/hooks/queries";
import { useLoginGuard } from "@/hooks/use-login-guard";
import { usePendingIds } from "@/hooks/use-pending-ids";
import { useProductCouponPrices } from "@/hooks/use-coupon-price";
import { getErrorMessage } from "@/lib/api-client";
import { PAGE_SIZE_OPTIONS } from "@/lib/page-size-options";
import { FESTIVAL_TAG_OPTIONS, OCCASION_TAG_OPTIONS } from "@/lib/product-tags";
import { toast } from "@/stores/toast";
import type { ProductQuery, ProductSort, ProductVO, SeasonSuitability } from "@/types/api";
import { ProductGrid } from "@/components/domain/product-grid";
import { ProductGridSkeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ListSearch } from "@/components/ui/list-search";
import { CustomSelect } from "@/components/ui/custom-select";
import { Pagination } from "@/components/ui/pagination";
import { Badge } from "@/components/ui/badge";

const SORT_OPTIONS: Array<{ value: ProductSort; label: string }> = [
  { value: "recommend", label: "综合推荐" },
  { value: "sales_desc", label: "销量优先" },
  { value: "price_asc", label: "价格从低到高" },
  { value: "price_desc", label: "价格从高到低" },
  { value: "newest", label: "最新上架" },
  { value: "rating_desc", label: "评分优先" },
];

const FILTER_SELECT_CLASS =
  "h-9 w-full cursor-pointer rounded-lg border-border bg-card font-medium shadow-xs transition-[border-color,background-color,box-shadow] hover:border-primary/40 hover:bg-accent/40";

const SEASON_VALUES: SeasonSuitability[] = ["SPRING", "SUMMER", "AUTUMN", "WINTER", "ALL"];
const EMPTY_PRODUCTS: ProductVO[] = [];

type ProductListState = "loading" | "error" | "empty" | "success";

export function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { requireLogin } = useLoginGuard();
  const dict = useDict();
  const favorites = useFavoritesQuery();
  const [searchInput, setSearchInput] = useState(params.get("keyword") ?? "");
  const [priceDraft, setPriceDraft] = useState({
    minPrice: params.get("minPrice") ?? "",
    maxPrice: params.get("maxPrice") ?? "",
  });
  const {
    pendingIds: favoritePendingIds,
    markPending: markFavoritePending,
  } = usePendingIds();
  const { pendingIds: addPendingIds, markPending: markAddPending } = usePendingIds();
  const keywordParam = params.get("keyword") ?? "";
  const minPriceParam = params.get("minPrice") ?? "";
  const maxPriceParam = params.get("maxPrice") ?? "";

  useEffect(() => {
    setSearchInput(keywordParam);
  }, [keywordParam]);

  useEffect(() => {
    setPriceDraft((current) => ({ ...current, minPrice: minPriceParam }));
  }, [minPriceParam]);

  useEffect(() => {
    setPriceDraft((current) => ({ ...current, maxPrice: maxPriceParam }));
  }, [maxPriceParam]);

  const page = Math.max(1, Number(params.get("page") ?? "1") || 1);
  const sortParam = params.get("sort") ?? "recommend";
  const sort: ProductSort = SORT_OPTIONS.some((option) => option.value === sortParam)
    ? (sortParam as ProductSort)
    : "recommend";
  const seasonParam = params.get("season") ?? "";
  const season = SEASON_VALUES.includes(seasonParam as SeasonSuitability)
    ? (seasonParam as SeasonSuitability)
    : undefined;
  const sizeParam = Number(params.get("size") ?? "12");
  const size = PAGE_SIZE_OPTIONS.cardGrid.includes(sizeParam) ? sizeParam : 12;

  const query = useMemo<ProductQuery>(() => {
    const result: ProductQuery = { page, size, sort };
    const keyword = params.get("keyword")?.trim();
    const category = params.get("category")?.trim();
    const occasion = params.get("occasion")?.trim();
    const festival = params.get("festival")?.trim();
    const minPrice = Number(params.get("minPrice"));
    const maxPrice = Number(params.get("maxPrice"));
    if (keyword) result.keyword = keyword;
    if (category) result.category = category;
    if (occasion) result.occasion = occasion;
    if (festival) result.festival = festival;
    if (season) result.season = season;
    if (Number.isFinite(minPrice) && params.get("minPrice")) result.minPrice = minPrice;
    if (Number.isFinite(maxPrice) && params.get("maxPrice")) result.maxPrice = maxPrice;
    return result;
  }, [params, page, size, sort, season]);

  const products = useQuery({
    queryKey: queryKeys.products(query),
    queryFn: ({ signal }) => productService.list(query, signal),
    staleTime: queryPolicy.products.staleTime,
    placeholderData: keepPreviousData,
  });

  const favoriteIds = useMemo(
    () => new Set(favorites.data?.map((product) => product.id) ?? []),
    [favorites.data],
  );
  const favoriteIdsRef = useRef(favoriteIds);
  useEffect(() => {
    favoriteIdsRef.current = favoriteIds;
  }, [favoriteIds]);

  const records = products.data?.records ?? EMPTY_PRODUCTS;
  const couponPrices = useProductCouponPrices(records);
  const stockLowThreshold = dict.data?.metrics?.stockLowThreshold ?? 10;

  const handleAdd = useCallback(
    async (product: ProductVO) => {
      if (!requireLogin()) return;
      markAddPending(product.id, true);
      try {
        await cartService.add({ productId: product.id, quantity: 1 });
        toast.success("已加入购物车", `${product.name} 正在购物车里等你。`);
        void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      } catch (error) {
        toast.error("加入购物车失败", getErrorMessage(error));
      } finally {
        markAddPending(product.id, false);
      }
    },
    [markAddPending, queryClient, requireLogin],
  );

  const handleFavorite = useCallback(
    async (product: ProductVO) => {
      if (!requireLogin()) return;
      const favorite = !favoriteIdsRef.current.has(product.id);
      markFavoritePending(product.id, true);
      try {
        if (favorite) await favoriteService.add(product.id);
        else await favoriteService.remove(product.id);
        toast.success(favorite ? "已收藏" : "已取消收藏");
        await queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
      } catch (error) {
        toast.error("收藏操作失败", getErrorMessage(error));
      } finally {
        markFavoritePending(product.id, false);
      }
    },
    [markFavoritePending, queryClient, requireLogin],
  );

  const updateParams = (patch: Record<string, string | undefined>, resetPage = true) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => {
      if (!value) next.delete(key);
      else next.set(key, value);
    });
    if (resetPage) next.delete("page");
    setParams(next);
  };

  const clearAll = () => {
    setParams(new URLSearchParams());
    setSearchInput("");
  };

  const submitSearch = () => {
    updateParams({ keyword: searchInput.trim() || undefined });
  };

  const applyPrice = (key: "minPrice" | "maxPrice") => {
    const raw = priceDraft[key].trim();
    if (raw && !Number.isFinite(Number(raw))) return;
    updateParams({ [key]: raw || undefined });
  };

  const seasonLabel = dict.data?.seasons.find((item) => item.value === season)?.label;
  const occasion = params.get("occasion");
  const festival = params.get("festival");

  const categoryOptions = useMemo(
    () => (dict.data?.categories ?? []).map((item) => ({ value: item, label: item })),
    [dict.data],
  );
  const occasionOptions = useMemo(() => {
    const items: Array<{ value: string; label: string }> = (
      dict.data?.occasions ?? OCCASION_TAG_OPTIONS
    ).map((item) => ({ value: item, label: item }));
    if (occasion && !items.some((item) => item.value === occasion)) {
      items.unshift({ value: occasion, label: occasion });
    }
    return items;
  }, [dict.data?.occasions, occasion]);
  const festivalOptions = useMemo(() => {
    const items: Array<{ value: string; label: string }> = (
      dict.data?.festivals ?? FESTIVAL_TAG_OPTIONS
    ).map((item) => ({ value: item, label: item }));
    if (festival && !items.some((item) => item.value === festival)) {
      items.unshift({ value: festival, label: festival });
    }
    return items;
  }, [dict.data?.festivals, festival]);
  const seasonOptions = useMemo(
    () => (dict.data?.seasons ?? []).map((item) => ({ value: item.value, label: item.label })),
    [dict.data],
  );

  const activeChips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  const keyword = params.get("keyword");
  const category = params.get("category");
  const minPrice = params.get("minPrice");
  const maxPrice = params.get("maxPrice");
  if (keyword) activeChips.push({ key: "keyword", label: `关键词：${keyword}`, onRemove: () => updateParams({ keyword: undefined }) });
  if (category) activeChips.push({ key: "category", label: `品类：${category}`, onRemove: () => updateParams({ category: undefined }) });
  if (occasion) activeChips.push({ key: "occasion", label: `场景：${occasion}`, onRemove: () => updateParams({ occasion: undefined }) });
  if (festival) activeChips.push({ key: "festival", label: `节日：${festival}`, onRemove: () => updateParams({ festival: undefined }) });
  if (season) activeChips.push({ key: "season", label: `季节：${seasonLabel}`, onRemove: () => updateParams({ season: undefined }) });
  if (minPrice) activeChips.push({ key: "minPrice", label: `最低 ¥${minPrice}`, onRemove: () => updateParams({ minPrice: undefined }) });
  if (maxPrice) activeChips.push({ key: "maxPrice", label: `最高 ¥${maxPrice}`, onRemove: () => updateParams({ maxPrice: undefined }) });
  if (sort !== "recommend") {
    activeChips.push({
      key: "sort",
      label: `排序：${SORT_OPTIONS.find((option) => option.value === sort)?.label}`,
      onRemove: () => updateParams({ sort: undefined }),
    });
  }

  const listState: ProductListState = !products.data
    ? products.isError
      ? "error"
      : "loading"
    : products.isError
      ? "error"
      : records.length === 0
        ? "empty"
        : "success";
  const isUpdating = listState === "success" && products.isFetching;

  return (
    <div className="space-y-5">
      <div className="ui-card space-y-4 p-5">
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:flex-1">
            <ListSearch
              value={searchInput}
              onChange={setSearchInput}
              onSubmit={submitSearch}
              placeholder="搜索花名、花语、场景或节日"
              className="pl-10"
              aria-label="搜索花礼"
            />
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button onClick={submitSearch} className="w-full px-6 sm:w-auto">
              搜索
            </Button>
            <Button
              variant="secondary"
              onClick={clearAll}
              className="shrink-0 px-4"
              title="重置全部筛选"
            >
              <RotateCcw className="h-4 w-4" />
              重置
            </Button>
          </div>
        </div>

        <div className="h-px w-full bg-border/60" aria-hidden />

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-28 shrink-0">
            <CustomSelect
              aria-label="品类"
              value={category ?? ""}
              onChange={(next) => updateParams({ category: next || undefined })}
              placeholder="全部品类"
              options={categoryOptions}
              className={FILTER_SELECT_CLASS}
            />
          </div>
          <div className="w-28 shrink-0">
            <CustomSelect
              aria-label="场景"
              value={occasion ?? ""}
              onChange={(next) => updateParams({ occasion: next || undefined })}
              placeholder="全部场景"
              options={occasionOptions}
              className={FILTER_SELECT_CLASS}
            />
          </div>
          <div className="w-28 shrink-0">
            <CustomSelect
              aria-label="节日"
              value={festival ?? ""}
              onChange={(next) => updateParams({ festival: next || undefined })}
              placeholder="全部节日"
              options={festivalOptions}
              className={FILTER_SELECT_CLASS}
            />
          </div>
          <div className="w-28 shrink-0">
            <CustomSelect
              aria-label="季节"
              value={season ?? ""}
              onChange={(next) => updateParams({ season: next || undefined })}
              placeholder="全部季节"
              options={seasonOptions}
              className={FILTER_SELECT_CLASS}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Input
              id="price-minPrice"
              type="number"
              min={0}
              step="0.01"
              placeholder="最低价"
              value={priceDraft.minPrice}
              onChange={(event) =>
                setPriceDraft((current) => ({ ...current, minPrice: event.target.value }))
              }
              className="h-9 w-24 rounded-lg px-3 text-center tabular-nums shadow-xs"
              aria-label="最低价格"
              onBlur={() => applyPrice("minPrice")}
              onKeyDown={(event) => {
                if (event.key === "Enter") applyPrice("minPrice");
              }}
            />
            <span className="text-muted-foreground select-none" aria-hidden>
              -
            </span>
            <Input
              id="price-maxPrice"
              type="number"
              min={0}
              step="0.01"
              placeholder="最高价"
              value={priceDraft.maxPrice}
              onChange={(event) =>
                setPriceDraft((current) => ({ ...current, maxPrice: event.target.value }))
              }
              className="h-9 w-24 rounded-lg px-3 text-center tabular-nums shadow-xs"
              aria-label="最高价格"
              onBlur={() => applyPrice("maxPrice")}
              onKeyDown={(event) => {
                if (event.key === "Enter") applyPrice("maxPrice");
              }}
            />
          </div>

          <div className="ml-auto w-36 shrink-0">
            <CustomSelect
              aria-label="排序"
              value={sort}
              onChange={(next) => updateParams({ sort: next })}
              options={SORT_OPTIONS}
              className={FILTER_SELECT_CLASS}
            />
          </div>
        </div>

        {activeChips.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
            <Filter className="mr-0.5 h-3.5 w-3.5 text-muted-foreground" />
            {activeChips.map((chip) => (
              <Badge key={chip.key} variant="secondary" className="gap-1 pr-1">
                {chip.label}
                <button
                  type="button"
                  aria-label={`移除筛选 ${chip.label}`}
                  onClick={chip.onRemove}
                  className="rounded-full p-0.5 hover:bg-foreground/10"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
            <Button variant="link" size="sm" className="h-7 text-xs" onClick={clearAll}>
              清除全部
            </Button>
          </div>
        ) : null}
      </div>

      <div className="flex min-h-5 items-center justify-between gap-3 text-xs text-muted-foreground">
        <p aria-live="polite">
          {listState === "loading"
            ? "正在整理花礼…"
            : listState === "error"
              ? "花礼加载失败"
              : products.data
                ? `共 ${products.data.total} 件花礼`
                : "正在整理花礼…"}
        </p>
        {isUpdating ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-primary">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            更新中
          </span>
        ) : null}
      </div>

      {listState === "loading" ? (
        <ProductGridSkeleton count={size} />
      ) : listState === "error" ? (
        <ErrorState
          description={getErrorMessage(products.error)}
          onRetry={() => void products.refetch()}
        />
      ) : listState === "empty" ? (
        <EmptyState
          icon={Search}
          title="没有找到相关花礼"
          description="换个关键词或清除筛选试试，当季花礼还有很多。"
          action={
            <Button variant="outline" onClick={clearAll}>
              清除全部筛选
            </Button>
          }
        />
      ) : (
        <>
          <ProductGrid
            products={records}
            favoriteIds={favoriteIds}
            favoritePendingIds={favoritePendingIds}
            addPendingIds={addPendingIds}
            couponPrices={couponPrices}
            stockLowThreshold={stockLowThreshold}
            onFavorite={handleFavorite}
            onAddToCart={handleAdd}
            busy={products.isFetching}
          />
          <Pagination
            page={page}
            pages={products.data?.pages ?? 0}
            total={products.data?.total ?? 0}
            pageSize={size}
            onPageChange={(next) => updateParams({ page: String(next) }, false)}
            onPageSizeChange={(next) => updateParams({ size: String(next) }, true)}
            pageSizeOptions={PAGE_SIZE_OPTIONS.cardGrid}
            className="pt-2"
          />
        </>
      )}
    </div>
  );
}
