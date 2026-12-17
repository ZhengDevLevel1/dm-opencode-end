import { memo } from "react";
import { Flower2, Loader2, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import { trackProductClick } from "@/lib/activity-tracker";
import { cn } from "@/lib/cn";
import { couponShortLabel, type ProductCouponPrice } from "@/lib/coupon-price";
import { formatSalesVolume } from "@/lib/format";
import type { ProductVO } from "@/types/api";
import { useCouponPrice } from "@/hooks/use-coupon-price";
import { useDict } from "@/hooks/queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductImage } from "./product-image";
import { ProductPriceBlock } from "./product-price-block";

interface ProductCardProps {
  product: ProductVO;
  isFavorite?: boolean;
  favoritePending?: boolean;
  addPending?: boolean;
  onFavorite?: (product: ProductVO) => void;
  onAddToCart?: (product: ProductVO) => void;
  className?: string;
  couponPrice?: ProductCouponPrice | null;
  stockLowThreshold?: number;
}

interface ProductCardViewProps extends ProductCardProps {
  couponPrice: ProductCouponPrice | null;
  stockLowThreshold: number;
}

function ProductCardView({
  product,
  isFavorite,
  favoritePending,
  addPending,
  onFavorite,
  onAddToCart,
  className,
  couponPrice,
  stockLowThreshold,
}: ProductCardViewProps) {
  const offShelf = product.status === "OFF_SHELF";
  const soldOut = product.stock <= 0;
  const unavailable = offShelf || soldOut;
  const lowStock = !offShelf && product.stock > 0 && product.stock < stockLowThreshold;

  const strikePrice =
    product.originalPrice !== undefined && product.originalPrice > product.price
      ? product.originalPrice
      : undefined;
  const couponUnit = couponPrice ? couponPrice.finalCents / 100 : null;
  const couponDiscount = couponPrice ? couponPrice.discountCents / 100 : 0;

  return (
    <article
      className={cn(
        "ui-card group relative flex flex-col overflow-hidden transition-[border-color,box-shadow,transform,translate] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-primary/30 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        className,
      )}
    >
      <div className="relative">
        <Link
          to={`/products/${product.id}`}
          onClick={() => trackProductClick(product.id)}
          className="block overflow-hidden focus-visible:outline-none"
        >
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            seed={product.name}
            fit="contain"
            className="aspect-[4/5] w-full bg-muted/20"
            imageClassName="transition-transform duration-500 group-hover:scale-[1.02]"
            overlay={
              <>
                <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-2.5">
                  <Badge variant="overlay" className="text-[10px]">
                    {product.priceBand}
                  </Badge>
                  {offShelf ? (
                    <Badge variant="overlay" className="text-[10px]">
                      已下架
                    </Badge>
                  ) : soldOut ? (
                    <span className="rounded-full bg-destructive/90 px-2 py-0.5 text-[10px] font-medium text-destructive-foreground">
                      售罄
                    </span>
                  ) : lowStock ? (
                    <Badge variant="warning" className="text-[10px]">
                      仅剩 {product.stock} 件
                    </Badge>
                  ) : null}
                </div>
                {couponPrice ? (
                  <span className="absolute bottom-2.5 left-2.5 z-10 rounded bg-gradient-to-r from-destructive to-[#ff5a36] px-2 py-0.5 text-[10px] font-semibold text-destructive-foreground shadow-sm">
                    {couponShortLabel(couponPrice.coupon)}
                  </span>
                ) : null}
              </>
            }
          />
        </Link>
      </div>

      <div className="flex flex-1 flex-col p-3">
        <Link
          to={`/products/${product.id}`}
          onClick={() => trackProductClick(product.id)}
          className="line-clamp-2 text-sm font-semibold leading-snug tracking-tight hover:text-primary focus-visible:outline-none"
        >
          {product.name}
        </Link>

        <p className="mt-1 flex flex-wrap items-center gap-x-1 text-[12px] text-muted-foreground tabular">
          <span>月销 {formatSalesVolume(product.salesCount)}</span>
          {product.ratingCount > 0 ? (
            <>
              <span>·</span>
              <span>好评 {product.ratingAvg.toFixed(1)}</span>
            </>
          ) : null}
          {offShelf ? (
            <span className="text-destructive">· 已下架</span>
          ) : soldOut ? (
            <span className="text-destructive">· 暂不可购买</span>
          ) : lowStock ? (
            <span className="text-warning">· 仅剩 {product.stock} 件</span>
          ) : null}
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 border-t border-border/60 pt-2.5">
          <ProductPriceBlock
            strikePrice={strikePrice}
            salePrice={product.price}
            couponFinalPrice={couponUnit}
            couponDiscount={couponDiscount}
          />

          <div className="flex shrink-0 items-center gap-1">
            {onFavorite ? (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={isFavorite ? "取消收藏" : "收藏"}
                aria-pressed={Boolean(isFavorite)}
                aria-busy={favoritePending}
                disabled={favoritePending}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onFavorite(product);
                }}
              >
                <Flower2
                  className={cn(
                    "h-4 w-4 transition-colors",
                    isFavorite
                      ? "fill-flower-rose/15 text-flower-rose"
                      : "text-muted-foreground",
                  )}
                />
              </Button>
            ) : null}
            {onAddToCart ? (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="加入购物车"
                disabled={unavailable || addPending}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onAddToCart(product);
                }}
              >
                {addPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShoppingBag className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

function ProductCardWithData(props: ProductCardProps) {
  const dict = useDict();
  const { product } = props;
  const unavailable = product.status === "OFF_SHELF" || product.stock <= 0;
  const couponPrice = useCouponPrice(product.id, product.price, !unavailable);

  return (
    <ProductCardView
      {...props}
      couponPrice={couponPrice}
      stockLowThreshold={dict.data?.metrics?.stockLowThreshold ?? 10}
    />
  );
}

export const ProductCard = memo(function ProductCard(props: ProductCardProps) {
  if (props.stockLowThreshold !== undefined) {
    return (
      <ProductCardView
        {...props}
        couponPrice={props.couponPrice ?? null}
        stockLowThreshold={props.stockLowThreshold}
      />
    );
  }
  return <ProductCardWithData {...props} />;
});
