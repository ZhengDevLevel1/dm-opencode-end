import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Flower2, Search } from "lucide-react";
import { useDict, useFavoritesQuery } from "@/hooks/queries";
import { useClientPagination } from "@/hooks/use-client-pagination";
import { usePendingIds } from "@/hooks/use-pending-ids";
import { useProductCouponPrices } from "@/hooks/use-coupon-price";
import { cartService, favoriteService } from "@/lib/services";
import { getErrorMessage } from "@/lib/api-client";
import { PAGE_SIZE_OPTIONS } from "@/lib/page-size-options";
import { queryKeys } from "@/lib/query-keys";
import { toast } from "@/stores/toast";
import type { ProductVO } from "@/types/api";
import { ProductGrid } from "@/components/domain/product-grid";
import { ProductGridSkeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { ListSearch } from "@/components/ui/list-search";
import { Pagination } from "@/components/ui/pagination";
import { Button } from "@/components/ui/button";

const FAVORITES_PAGE_SIZE = 12;

export function FavoritesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const favorites = useFavoritesQuery();
  const dict = useDict();
  const {
    pendingIds: favoritePendingIds,
    markPending: markFavoritePending,
  } = usePendingIds();
  const { pendingIds: addPendingIds, markPending: markAddPending } = usePendingIds();
  const [keyword, setKeyword] = useState("");

  const handleFavorite = useCallback(
    async (product: ProductVO) => {
      markFavoritePending(product.id, true);
      try {
        await favoriteService.remove(product.id);
        toast.success("已取消收藏");
        await queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
      } catch (error) {
        toast.error("取消收藏失败", getErrorMessage(error));
      } finally {
        markFavoritePending(product.id, false);
      }
    },
    [markFavoritePending, queryClient],
  );

  const handleAddToCart = useCallback(
    async (product: ProductVO) => {
      markAddPending(product.id, true);
      try {
        await cartService.add({ productId: product.id, quantity: 1 });
        toast.success("已加入购物车", product.name);
        void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      } catch (error) {
        toast.error("加入购物车失败", getErrorMessage(error));
      } finally {
        markAddPending(product.id, false);
      }
    },
    [markAddPending, queryClient],
  );

  const products = useMemo(() => favorites.data ?? [], [favorites.data]);
  const favoriteIds = useMemo(
    () => new Set(products.map((product) => product.id)),
    [products],
  );
  const search = keyword.trim().toLowerCase();
  const filteredProducts = useMemo(() => {
    if (!search) return products;
    return products.filter((product) =>
      [
        product.name,
        product.category,
        product.flowerMeaning,
        product.occasionTags,
        product.festivalTags,
        product.description,
      ].some((value) => value?.toLowerCase().includes(search)),
    );
  }, [products, search]);

  const { page, pages, total, pageSize, records, setPage, setPageSize, resetPage } =
    useClientPagination(filteredProducts, FAVORITES_PAGE_SIZE);
  const couponPrices = useProductCouponPrices(records);
  const stockLowThreshold = dict.data?.metrics?.stockLowThreshold ?? 10;

  useEffect(() => {
    resetPage();
  }, [search, resetPage]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">我的收藏</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            收好每一份心动，随时回来看看。
            {products.length > 0
              ? search
                ? ` 当前收藏 ${products.length} 件，筛选出 ${filteredProducts.length} 件。`
                : ` 当前收藏 ${products.length} 件花礼。`
              : ""}
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link to="/products">
            <Flower2 className="h-3.5 w-3.5" />
            去发现更多
          </Link>
        </Button>
      </div>

      {!favorites.isLoading && !favorites.isError && products.length > 0 ? (
        <div className="ui-card p-3">
          <ListSearch
            value={keyword}
            onChange={setKeyword}
            placeholder="搜索商品名、品类、花语或标签"
            aria-label="搜索收藏"
          />
        </div>
      ) : null}

      {favorites.isLoading ? (
        <ProductGridSkeleton count={8} />
      ) : favorites.isError ? (
        <ErrorState
          title="收藏夹加载失败"
          description={getErrorMessage(favorites.error)}
          onRetry={() => void favorites.refetch()}
        />
      ) : products.length === 0 ? (
        <EmptyState
          icon={Flower2}
          title="收藏夹还是空的"
          description="浏览花礼时点一下花朵，就能把喜欢的款式收在这里。"
          action={
            <Button onClick={() => navigate("/products")}>去逛逛花礼</Button>
          }
          className="py-24"
        />
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          icon={Search}
          title="没有找到相关收藏"
          description={`没有匹配“${keyword.trim()}”的花礼，换个商品名、品类或标签试试。`}
          action={<Button variant="outline" onClick={() => setKeyword("")}>清空搜索</Button>}
          className="py-24"
        />
      ) : (
        <div className="space-y-4">
          <ProductGrid
            products={records}
            favoriteIds={favoriteIds}
            favoritePendingIds={favoritePendingIds}
            addPendingIds={addPendingIds}
            couponPrices={couponPrices}
            stockLowThreshold={stockLowThreshold}
            onFavorite={handleFavorite}
            onAddToCart={handleAddToCart}
            busy={favorites.isFetching}
            className="gap-3 sm:gap-4"
          />
          <Pagination
            page={page}
            pages={pages}
            total={total}
            pageSize={pageSize}
            pageSizeOptions={PAGE_SIZE_OPTIONS.cardGrid}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}
    </div>
  );
}
