import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "./query-keys";

export function invalidateCatalogQueries(queryClient: QueryClient, productId?: number) {
  const prefixes: ReadonlyArray<ReadonlyArray<string>> = [
    queryKeys.productsRoot,
    queryKeys.hotProducts,
    queryKeys.recommendationsRoot,
    queryKeys.staffProductsRoot,
    queryKeys.staffInventoryRoot,
    queryKeys.adminProductsRoot,
    queryKeys.adminOverviewRoot,
    queryKeys.adminTopProductsRoot,
    queryKeys.adminCategorySalesRoot,
    queryKeys.flowerMaterials,
    queryKeys.wrapColors,
    queryKeys.adminFlowerMaterials,
    queryKeys.adminWrapColors,
    queryKeys.staffFlowerMaterials,
    queryKeys.staffWrapColors,
  ];

  prefixes.forEach((queryKey) => {
    void queryClient.invalidateQueries({ queryKey });
  });

  if (productId === undefined) return;
  void queryClient.invalidateQueries({ queryKey: queryKeys.product(productId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.adminProduct(productId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.staffProduct(productId) });
}
