import { memo } from "react";
import type { ProductVO } from "@/types/api";
import type { ProductCouponPrice } from "@/lib/coupon-price";
import { cn } from "@/lib/cn";
import { ProductCard } from "./product-card";

interface ProductGridProps {
  products: readonly ProductVO[];
  favoriteIds: ReadonlySet<number>;
  favoritePendingIds: ReadonlySet<number>;
  addPendingIds: ReadonlySet<number>;
  couponPrices: ReadonlyMap<number, ProductCouponPrice | null>;
  stockLowThreshold: number;
  onFavorite: (product: ProductVO) => void;
  onAddToCart: (product: ProductVO) => void;
  busy?: boolean;
  className?: string;
}

export const ProductGrid = memo(function ProductGrid({
  products,
  favoriteIds,
  favoritePendingIds,
  addPendingIds,
  couponPrices,
  stockLowThreshold,
  onFavorite,
  onAddToCart,
  busy = false,
  className,
}: ProductGridProps) {
  return (
    <div
      className={cn(
        "stagger-list grid grid-cols-2 gap-4 transition-opacity duration-300 md:grid-cols-3 xl:grid-cols-4",
        busy && "pointer-events-none opacity-55",
        className,
      )}
      aria-busy={busy}
    >
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          isFavorite={favoriteIds.has(product.id)}
          favoritePending={favoritePendingIds.has(product.id)}
          addPending={addPendingIds.has(product.id)}
          couponPrice={couponPrices.get(product.id) ?? null}
          stockLowThreshold={stockLowThreshold}
          onFavorite={onFavorite}
          onAddToCart={onAddToCart}
        />
      ))}
    </div>
  );
});
