import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Flower2, Loader2, ShoppingBag, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { couponShortLabel } from "@/lib/coupon-price";
import { formatSalesVolume, formatScore } from "@/lib/format";
import type { RecommendationItemVO } from "@/types/api";
import { useCouponPrice } from "@/hooks/use-coupon-price";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ProductImage } from "./product-image";
import { ProductPriceBlock } from "./product-price-block";
import { TagList } from "./tag-list";

interface RecommendationCardProps {
  item: RecommendationItemVO;
  isFavorite?: boolean;
  favoritePending?: boolean;
  addPending?: boolean;
  onFavorite?: (item: RecommendationItemVO) => void;
  onAddToCart?: (item: RecommendationItemVO) => void;
  showScores?: boolean;
}

const scoreItems = [
  { key: "contentSimilarity", label: "内容相似度" },
  { key: "popularityScore", label: "销量热度" },
  { key: "festivalSeasonScore", label: "节日 / 季节" },
  { key: "ratingScore", label: "评分表现" },
] as const;

export function RecommendationCard({
  item,
  isFavorite,
  favoritePending,
  addPending,
  onFavorite,
  onAddToCart,
  showScores,
}: RecommendationCardProps) {
  const [expanded, setExpanded] = useState(false);
  const couponPrice = useCouponPrice(item.productId, item.price);
  const tags = [...item.matchedTags, ...item.occasionTags, ...item.festivalTags].filter(
    (tag, index, list) => list.indexOf(tag) === index,
  );

  const strikePrice =
    item.originalPrice !== undefined && item.originalPrice > item.price
      ? item.originalPrice
      : undefined;
  const couponUnit = couponPrice ? couponPrice.finalCents / 100 : null;
  const couponDiscount = couponPrice ? couponPrice.discountCents / 100 : 0;

  return (
    <article className="ui-card flex flex-col overflow-hidden transition-[border-color,box-shadow,transform,translate] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-primary/30 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="relative">
        <Link to={`/products/${item.productId}`} className="group block overflow-hidden">
          <ProductImage
            src={item.imageUrl}
            alt={item.name}
            seed={item.name}
            fit="contain"
            className="aspect-[4/5] w-full bg-muted/20"
            imageClassName="transition-transform duration-300 group-hover:scale-[1.01]"
            overlay={
              <>
                <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-2.5">
                  <Badge variant="overlay" className="text-[10px]">
                    {item.priceBand}
                  </Badge>
                  <Badge variant="solid" className="bg-primary-solid/90 text-[10px]">
                    <Sparkles className="h-3 w-3" />
                    {formatScore(item.score)}
                  </Badge>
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

      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/products/${item.productId}`}
            className="line-clamp-1 text-sm font-semibold tracking-tight hover:text-primary"
          >
            {item.name}
          </Link>
          <span className="shrink-0 text-[10px] text-muted-foreground">{item.seasonLabel}</span>
        </div>
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{item.reason}</p>
        <TagList tags={tags} max={3} tone="flower" />

        <div className="flex items-center justify-between gap-2">
          <p className="flex flex-wrap items-center gap-x-1 text-[12px] text-muted-foreground tabular">
            <span>月销 {formatSalesVolume(item.salesCount)}</span>
            {item.ratingCount > 0 ? (
              <>
                <span>·</span>
                <span>好评 {item.ratingAvg.toFixed(1)}</span>
              </>
            ) : null}
          </p>
          {showScores ? (
            <button
              type="button"
              className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-muted-foreground transition hover:text-primary"
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
            >
              推荐依据
              <ChevronDown
                className={cn("h-3 w-3 transition-transform", expanded && "rotate-180")}
              />
            </button>
          ) : null}
        </div>

        <div className="mt-auto flex items-end justify-between gap-2 border-t border-border/60 pt-2.5">
          <ProductPriceBlock
            strikePrice={strikePrice}
            salePrice={item.price}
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
                onClick={() => onFavorite(item)}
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
                disabled={addPending}
                onClick={() => onAddToCart(item)}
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

        {showScores && expanded ? (
          <div className="space-y-2 rounded-lg bg-muted/60 p-2.5">
            {scoreItems.map((score) => (
              <div key={score.key} className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                  <span>{score.label}</span>
                  <span className="tabular">{formatScore(item[score.key])}</span>
                </div>
                <Progress value={item[score.key] * 100} className="h-1" />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}
