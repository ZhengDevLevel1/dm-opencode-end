import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Flower2,
  Gift,
  Leaf,
  PackageCheck,
  Sparkles,
  TicketPercent,
  Truck,
} from "lucide-react";
import { queryKeys, queryPolicy } from "@/lib/query-keys";
import {
  cartService,
  favoriteService,
  productService,
  recommendationService,
} from "@/lib/services";
import {
  useAnnouncementsQuery,
  useBusinessHoursQuery,
  useClaimableCouponsQuery,
  useDict,
  useFavoritesQuery,
  useMyCouponsQuery,
} from "@/hooks/queries";
import {
  couponPricesForProducts,
  couponPricesForRecommendations,
  useCouponChoicePool,
} from "@/hooks/use-coupon-price";
import { useLoginGuard } from "@/hooks/use-login-guard";
import { getErrorMessage } from "@/lib/api-client";
import { businessHourFor, timeToMinutes } from "@/lib/business-hours";
import { cn } from "@/lib/cn";
import { canUseCoupons } from "@/lib/permissions";
import { OCCASION_TAG_OPTIONS } from "@/lib/product-tags";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/toast";
import { AnnouncementBoard } from "@/components/domain/announcement-board";
import { CouponClaimSection } from "@/components/domain/coupon-claim-section";
import { FlowerClock } from "@/components/domain/flower-clock";
import {
  BotanicalSprig,
  GrassMeadow,
  HeroFrameDecor,
} from "@/components/domain/hero-frame-decor";
import { ProductCard } from "@/components/domain/product-card";
import { RecommendationCard } from "@/components/domain/recommendation-card";
import { SectionHeading } from "@/components/domain/section-heading";
import { ProductImage } from "@/components/domain/product-image";
import { Button } from "@/components/ui/button";
import {
  ProductGridSkeleton,
  RecommendationCardSkeleton,
  Skeleton,
} from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import type { ProductVO } from "@/types/api";

const categoryColors = [
  "var(--flower-rose)",
  "var(--flower-amber)",
  "var(--primary)",
  "var(--flower-leaf)",
  "var(--flower-lilac)",
];

export function HomePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isLoggedIn, requireLogin } = useLoginGuard();
  const dict = useDict();
  const favorites = useFavoritesQuery();
  const announcements = useAnnouncementsQuery();
  const businessHours = useBusinessHoursQuery();
  const claimableCoupons = useClaimableCouponsQuery();
  const canClaimCoupons = useAuthStore((state) => canUseCoupons(state.user?.role));
  const myCoupons = useMyCouponsQuery(canClaimCoupons);
  const [favPendingId, setFavPendingId] = useState<number | null>(null);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [heroImageRatio, setHeroImageRatio] = useState<number | null>(null);
  const heroRatioStyle = {
    "--hero-ratio": heroImageRatio ? String(heroImageRatio) : "4 / 5",
  } as CSSProperties;

  const hot = useQuery({
    queryKey: queryKeys.hotProducts,
    queryFn: productService.hot,
    staleTime: 5 * 60 * 1000,
  });

  const newest = useQuery({
    queryKey: queryKeys.products({ page: 1, size: 8, sort: "newest" }),
    queryFn: () => productService.list({ page: 1, size: 8, sort: "newest" }),
    staleTime: queryPolicy.products.staleTime,
  });

  const recommendations = useQuery({
    queryKey: queryKeys.recommendations({ limit: 8, scene: "home" }),
    queryFn: () => recommendationService.get({ limit: 8, scene: "home" }),
    staleTime: queryPolicy.recommendations.staleTime,
  });

  const favoriteIds = useMemo(
    () => new Set(favorites.data?.map((product) => product.id) ?? []),
    [favorites.data],
  );
  const favoriteIdsRef = useRef(favoriteIds);
  useEffect(() => {
    favoriteIdsRef.current = favoriteIds;
  }, [favoriteIds]);

  const hotProducts = useMemo(() => hot.data?.slice(0, 4) ?? [], [hot.data]);
  const newestProducts = useMemo(
    () => newest.data?.records.slice(0, 4) ?? [],
    [newest.data],
  );
  const recommendationCards = useMemo(
    () => recommendations.data?.items.slice(1, 5) ?? [],
    [recommendations.data],
  );
  const couponPool = useCouponChoicePool();
  const hotCouponPrices = useMemo(
    () => couponPricesForProducts(couponPool, hotProducts),
    [couponPool, hotProducts],
  );
  const newestCouponPrices = useMemo(
    () => couponPricesForProducts(couponPool, newestProducts),
    [couponPool, newestProducts],
  );
  const recommendationCouponPrices = useMemo(
    () => couponPricesForRecommendations(couponPool, recommendationCards),
    [couponPool, recommendationCards],
  );
  const stockLowThreshold = dict.data?.metrics?.stockLowThreshold ?? 10;

  const addMutation = useMutation({
    mutationFn: (product: ProductVO) =>
      cartService.add({ productId: product.id, quantity: 1 }),
    onSuccess: (_, product) => {
      toast.success("已加入购物车", `${product.name} 正在购物车里等你。`);
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
    },
    onError: (error) => toast.error("加入购物车失败", getErrorMessage(error)),
  });

  const favoriteMutation = useMutation({
    mutationFn: ({ productId, favorite }: { productId: number; favorite: boolean }) =>
      favorite
        ? favoriteService.add(productId)
        : favoriteService.remove(productId),
    onSuccess: (_, variables) => {
      toast.success(variables.favorite ? "已收藏" : "已取消收藏");
      void queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
    },
    onError: (error) => toast.error("收藏操作失败", getErrorMessage(error)),
  });

  const { mutateAsync: addToCart } = addMutation;
  const { mutateAsync: toggleFavorite } = favoriteMutation;

  const handleAdd = useCallback(
    async (product: ProductVO) => {
      if (!requireLogin()) return;
      setAddingId(product.id);
      try {
        await addToCart(product);
      } finally {
        setAddingId(null);
      }
    },
    [addToCart, requireLogin],
  );

  const handleFavorite = useCallback(
    async (product: ProductVO) => {
      if (!requireLogin()) return;
      const favorite = !favoriteIdsRef.current.has(product.id);
      setFavPendingId(product.id);
      try {
        await toggleFavorite({ productId: product.id, favorite });
      } finally {
        setFavPendingId(null);
      }
    },
    [requireLogin, toggleFavorite],
  );

  const handleRecommendationFavorite = useCallback(
    async (item: { productId: number; name: string }) => {
      if (!requireLogin()) return;
      const favorite = !favoriteIdsRef.current.has(item.productId);
      setFavPendingId(item.productId);
      try {
        await toggleFavorite({ productId: item.productId, favorite });
      } finally {
        setFavPendingId(null);
      }
    },
    [requireLogin, toggleFavorite],
  );

  const handleRecommendationAdd = useCallback(
    async (item: { productId: number; name: string }) => {
      if (!requireLogin()) return;
      setAddingId(item.productId);
      try {
        await cartService.add({ productId: item.productId, quantity: 1 });
        toast.success("已加入购物车", `${item.name} 正在购物车里等你。`);
        void queryClient.invalidateQueries({ queryKey: queryKeys.cart });
      } catch (error) {
        toast.error("加入购物车失败", getErrorMessage(error));
      } finally {
        setAddingId(null);
      }
    },
    [queryClient, requireLogin],
  );

  const heroRec = recommendations.data?.items[0];
  const categories = dict.data?.homeCategories ?? dict.data?.categories ?? [];
  const occasions =
    dict.data?.homeOccasions ?? (dict.data?.occasions ?? OCCASION_TAG_OPTIONS).slice(0, 6);
  const recData = recommendations.data;
  const coldStart = recData?.coldStart ?? !isLoggedIn;
  const topCoupon = claimableCoupons.data?.[0];
  const savedAmount = (myCoupons.data ?? []).reduce(
    (sum, coupon) => sum + (coupon.status === "UNUSED" ? coupon.discountAmount : 0),
    0,
  );
  const now = new Date();
  const todayBusinessHour = businessHours.data
    ? businessHourFor(now, businessHours.data)
    : null;
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const openNow = Boolean(
    todayBusinessHour?.enabled &&
      minutesNow >= timeToMinutes(todayBusinessHour.openTime) &&
      minutesNow <= timeToMinutes(todayBusinessHour.closeTime),
  );
  const statusLabel = !todayBusinessHour
    ? "营业时间加载中"
    : !todayBusinessHour.enabled
      ? "今日休息"
      : openNow
        ? `营业中 · ${todayBusinessHour.closeTime} 打烊`
        : minutesNow < timeToMinutes(todayBusinessHour.openTime)
          ? `未营业 · ${todayBusinessHour.openTime} 开门`
          : `已打烊 · 明日 ${todayBusinessHour.openTime} 开门`;
  const storeFacts: Array<[string, string]> = [
    [
      "今日营业",
      todayBusinessHour?.enabled
        ? `${todayBusinessHour.openTime} - ${todayBusinessHour.closeTime}`
        : "休息",
    ],
    ["配送方式", "同城配送 / 快递"],
    ["服务方式", "现扎现送"],
    ["今日花材", heroRec?.name ?? "当季鲜花"],
  ];
  const scrollToCoupons = () => {
    const target = document.getElementById("coupon-center");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    navigate("/coupons");
  };
  const scrollToRecommendations = () => {
    document
      .getElementById("for-you")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-10 md:space-y-12">
      <section className="relative pb-4">
        <div className="pointer-events-none absolute -top-8 -left-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute top-36 right-0 h-80 w-80 rounded-full bg-flower-amber/10 blur-3xl" />

        <div className="relative grid items-center gap-10 pb-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card/80 px-3.5 py-1.5 text-xs font-medium text-primary shadow-[var(--shadow-card)] backdrop-blur">
              <Truck className="h-3.5 w-3.5" />
              同城配送 · 当季鲜花每日到店
            </span>

            <h1 className="mt-5 max-w-xl font-display text-4xl leading-[1.15] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              把今天的花，
              <span className="relative mx-1 inline-block text-primary">
                送给在意的人
                <svg
                  viewBox="0 0 120 10"
                  className="absolute -bottom-1 left-0 h-2.5 w-full text-primary/30"
                  preserveAspectRatio="none"
                  aria-hidden
                >
                  <path
                    d="M2 6c30-4 60 4 116-2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
              花屿是一家开在城市里的花艺工作室。每日从产地直采，冷链直达门店；花艺师现场手作，附手写卡片，让每一束花都带着温度出发。
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                className="rounded-full px-6"
                onClick={scrollToRecommendations}
              >
                逛逛本周花单
                <ArrowRight className="h-4 w-4" />
              </Button>
              {!isLoggedIn || canClaimCoupons ? (
                <Button
                  size="lg"
                  variant="outline"
                  className="rounded-full border-primary/30 bg-card/80 px-6 text-primary hover:border-primary/60 hover:bg-primary/5"
                  onClick={scrollToCoupons}
                >
                  <TicketPercent className="h-4 w-4" />
                  领取新人优惠券
                </Button>
              ) : (
                <Button
                  size="lg"
                  variant="outline"
                  className="rounded-full border-primary/30 bg-card/80 px-6 text-primary hover:border-primary/60 hover:bg-primary/5"
                  onClick={() => navigate("/recommendations")}
                >
                  <Sparkles className="h-4 w-4" />
                  看智能推荐
                </Button>
              )}
            </div>

          </div>

          <div className="relative">
            <div className="relative h-[20rem] w-full overflow-hidden rounded-[2rem] border border-primary/15 bg-gradient-to-br from-flower-rose/25 via-card to-primary/20 p-[7px] shadow-[var(--shadow-card)] sm:h-[24rem] lg:h-[28rem]">
              <div className="@container relative h-full w-full overflow-hidden rounded-[1.65rem] border border-card/80 bg-card/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_1px_2px_rgba(99,41,63,0.08)]">
                <HeroFrameDecor />
                {recommendations.isLoading ? (
                  <div className="relative z-10 flex h-full w-full items-center pl-4 sm:pl-7 lg:pl-9">
                    <Skeleton className="aspect-[4/5] h-[calc(100%-2.5rem)] max-w-full rounded-[1.25rem] sm:h-[calc(100%-3rem)]" />
                  </div>
                ) : heroRec ? (
                  <div className="relative z-10 flex h-full w-full items-center">
                    <Link
                      to={`/products/${heroRec.productId}`}
                      className="group flex h-full shrink-0 items-center py-5 pr-3 pl-4 sm:py-6 sm:pr-4 sm:pl-7 lg:pr-3 lg:pl-9"
                    >
                      <div
                        className="relative aspect-[var(--hero-ratio)] h-full max-h-full max-w-full overflow-hidden rounded-[1.35rem] border-[5px] border-white/90 shadow-[0_24px_46px_-22px_rgba(99,41,63,0.55)] ring-1 ring-primary/10"
                        style={heroRatioStyle}
                      >
                        <ProductImage
                          src={heroRec.imageUrl}
                          alt={heroRec.name}
                          seed={heroRec.name}
                          fit="contain"
                          className="h-full w-full"
                          imageClassName="duration-[600ms] ease-[var(--ease-out-soft)] group-hover:scale-[1.02]"
                          onImageLoad={(width, height) => {
                            if (width > 0 && height > 0) setHeroImageRatio(width / height);
                          }}
                          overlay={
                            <>
                              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                              <div className="absolute bottom-3 left-3 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-full bg-card/85 px-3 py-1.5 text-[11px] font-semibold text-success shadow-sm backdrop-blur">
                                <Leaf className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">今日到货 · {heroRec.name}</span>
                              </div>
                            </>
                          }
                        />
                      </div>
                    </Link>
                  </div>
                ) : (
                  <div className="image-fallback relative z-10 flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
                    <Flower2 className="h-9 w-9 text-foreground/25" />
                    <p className="text-xs text-muted-foreground">当季花礼正在准备中</p>
                  </div>
                )}
              </div>
            </div>

            {!isLoggedIn || canClaimCoupons ? (
              <button
                type="button"
                onClick={scrollToCoupons}
                className="absolute -bottom-16 -left-2 flex w-60 rotate-[-4deg] items-center gap-3 rounded-2xl border border-flower-rose/25 bg-card/95 p-3.5 text-left shadow-[var(--shadow-card)] backdrop-blur transition hover:rotate-0 hover:shadow-lg sm:-left-6"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-flower-rose to-flower-lilac font-display text-sm font-bold text-white">
                  {topCoupon ? `¥${topCoupon.discountAmount}` : "券"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold">
                    {topCoupon?.name ??
                      (savedAmount > 0 ? "我的优惠券" : "优惠券中心")}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    {savedAmount > 0
                      ? `卡包已可省 ¥${savedAmount}`
                      : topCoupon
                        ? `${
                            topCoupon.thresholdAmount > 0
                              ? `满 ¥${topCoupon.thresholdAmount} 可用`
                              : "无门槛"
                          } · 限时领取`
                        : "登录后领取"}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-flower-rose px-2.5 py-1 text-[10px] font-bold text-white">
                  领取
                </span>
              </button>
            ) : null}

            <FlowerClock businessHours={businessHours.data} />
          </div>
        </div>
      </section>

      {announcements.data?.length ? (
        <section id="notice-board" className="scroll-mt-24">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
            <AnnouncementBoard notices={announcements.data} />

            <aside className="flex flex-col gap-4">
              <div className="rounded-3xl border border-border/60 bg-card/90 p-5 shadow-[var(--shadow-card)]">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold tracking-widest text-muted-foreground">
                    今日营业状态
                  </p>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                      openNow
                        ? "bg-success/15 text-success"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    <span className="relative flex h-1.5 w-1.5">
                      {openNow ? (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-70" />
                      ) : null}
                      <span
                        className={cn(
                          "relative inline-flex h-1.5 w-1.5 rounded-full",
                          openNow ? "bg-success" : "bg-muted-foreground/60",
                        )}
                      />
                    </span>
                    {statusLabel}
                  </span>
                </div>
                <dl className="mt-4 space-y-2.5 text-sm">
                  {storeFacts.map(([label, value]) => (
                    <div key={label} className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-muted-foreground">{label}</dt>
                      <dd className="max-w-[11rem] truncate text-right font-display text-base font-semibold">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-5 h-px bg-gradient-to-r from-transparent via-border to-transparent" />
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  <span className="font-semibold text-primary">小贴士：</span>
                  领取的优惠券会自动同步到「我的优惠券」，结算时勾选即可抵扣。
                </p>
              </div>

              <Link
                to={heroRec ? `/products/${heroRec.productId}` : "/products"}
                className="group relative block h-[22rem] w-full shrink-0 overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-flower-rose/10 via-card to-flower-lilac/15 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-300 hover:border-primary/30 hover:shadow-lg xl:h-[24rem]"
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 right-0 z-0 w-[42%] overflow-hidden"
                >
                  <div className="absolute top-1/2 -right-12 h-48 w-48 -translate-y-1/2 rounded-full bg-flower-rose/20 blur-2xl" />
                  <div className="absolute top-1/2 right-1 h-32 w-32 -translate-y-1/2 rounded-full border border-dashed border-primary/20 sm:right-4 sm:h-36 sm:w-36" />
                  <div className="absolute right-0 bottom-0 h-[46px] w-[118px] opacity-80">
                    <GrassMeadow />
                  </div>
                  <div
                    className="hero-botanical-sway absolute right-1 bottom-1 aspect-[150/280] w-[86px] sm:w-[96px] xl:w-[108px]"
                    style={{ animationDelay: "-1.4s", animationDuration: "8s" }}
                  >
                    <BotanicalSprig mirrored className="h-full w-full" />
                  </div>
                  <Sparkles
                    className="motion-icon-float absolute top-7 right-7 h-4 w-4 text-flower-amber/70"
                    strokeWidth={1.6}
                  />
                  <span className="absolute top-16 right-12 h-1.5 w-1.5 rounded-full bg-flower-rose/40" />
                </div>

                <div className="relative z-10 h-full w-[64%]">
                  <ProductImage
                    src={heroRec?.imageUrl}
                    alt={heroRec?.name ?? "门店当日鲜花"}
                    seed={heroRec?.name ?? "今日鲜花"}
                    fit="cover"
                    className="h-full w-full"
                    imageClassName="object-left duration-[600ms] ease-[var(--ease-out-soft)] group-hover:scale-[1.02]"
                    onImageLoad={(width, height) => {
                      if (width > 0 && height > 0) setHeroImageRatio(width / height);
                    }}
                    overlay={
                      <>
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                          <p className="text-[10px] tracking-[0.3em] text-white/70 uppercase">
                            Today&apos;s fresh
                          </p>
                          <p className="truncate font-display text-lg font-semibold">
                            今日现扎 · {heroRec?.name ?? "当季花材"}
                          </p>
                        </div>
                      </>
                    }
                  />
                </div>
              </Link>
            </aside>
          </div>
        </section>
      ) : null}

      <CouponClaimSection />

      <section>
        <SectionHeading
          eyebrow="品类精选"
          title="按品类挑花"
          description="从玫瑰到绿植，每一种都有适合的场景。"
          action={
            <Button variant="ghost" size="sm" onClick={() => navigate("/products")}>
              全部花礼 <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          }
        />
        {dict.isLoading ? (
          <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
            {Array.from({ length: 9 }).map((_, index) => (
              <Skeleton key={index} className="h-[74px] w-full" />
            ))}
          </div>
        ) : dict.isError ? (
          <ErrorState
            className="mt-4"
            compact
            description="品类选项没有加载成功。"
            onRetry={() => void dict.refetch()}
          />
        ) : categories.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
            更多类别正在整理中，先看看全部花礼吧。
          </p>
        ) : (
          <div className="stagger-list mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
            {categories.map((category, index) => (
              <button
                key={category}
                type="button"
                onClick={() => navigate(`/products?category=${encodeURIComponent(category)}`)}
                className="ui-card group flex cursor-pointer flex-col items-center gap-2 px-2 py-3 transition-[border-color,background-color] hover:border-primary/40 hover:bg-accent/30"
              >
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{
                    background: `color-mix(in oklab, ${categoryColors[index % categoryColors.length]} 12%, transparent)`,
                    color: categoryColors[index % categoryColors.length],
                  }}
                >
                  <Flower2 className="h-4 w-4" strokeWidth={1.8} />
                </span>
                <span className="text-[11px] font-medium">{category}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section id="for-you" className="scroll-mt-24">
        <SectionHeading
          eyebrow={coldStart ? "当季新选" : "为你推荐"}
          title="为今天挑的推荐"
          description={
            coldStart
              ? "正在按当季与热度推荐，登录后会更懂你。"
              : "结合你的收藏、评价与近期订单，按内容与热度综合排序。"
          }
          action={
            <Button variant="ghost" size="sm" onClick={() => navigate("/recommendations")}>
              查看全部 <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          }
        />
        {recommendations.isLoading ? (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <RecommendationCardSkeleton key={index} />
            ))}
          </div>
        ) : recommendations.isError ? (
          <ErrorState
            className="mt-4"
            compact
            description="推荐结果加载失败，请稍后重试。"
            onRetry={() => void recommendations.refetch()}
          />
        ) : (recommendations.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            className="mt-4"
            icon={Sparkles}
            title="当季花礼正在准备中"
            description="稍后再来看看，或先浏览全部花礼。"
            action={
              <Button variant="outline" size="sm" onClick={() => navigate("/products")}>
                浏览全部花礼
              </Button>
            }
          />
        ) : (
          <div className="stagger-list mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {recommendationCards.map((item) => (
              <RecommendationCard
                key={item.productId}
                item={item}
                isFavorite={favoriteIds.has(item.productId)}
                favoritePending={favPendingId === item.productId}
                addPending={addingId === item.productId}
                couponPrice={recommendationCouponPrices.get(item.productId) ?? null}
                onFavorite={handleRecommendationFavorite}
                onAddToCart={handleRecommendationAdd}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionHeading
          eyebrow="人气热销"
          title="热销花礼"
          description="被更多人选择的花，也许正适合今天。"
        />
        {hot.isLoading ? (
          <div className="mt-4">
            <ProductGridSkeleton count={4} />
          </div>
        ) : hot.isError ? (
          <ErrorState
            className="mt-4"
            compact
            description="热销花礼没有加载成功。"
            onRetry={() => void hot.refetch()}
          />
        ) : (hot.data?.length ?? 0) === 0 ? (
          <EmptyState className="mt-4" title="热销花礼正在补货" />
        ) : (
          <div className="stagger-list mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {hotProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isFavorite={favoriteIds.has(product.id)}
                favoritePending={favPendingId === product.id}
                addPending={addingId === product.id}
                couponPrice={hotCouponPrices.get(product.id) ?? null}
                stockLowThreshold={stockLowThreshold}
                onFavorite={handleFavorite}
                onAddToCart={handleAdd}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionHeading
          eyebrow="本周上新"
          title="新品上架"
          description="新到的花材与刚刚完成的花束。"
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/products?sort=newest")}
            >
              查看新品 <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          }
        />
        {newest.isLoading ? (
          <div className="mt-4">
            <ProductGridSkeleton count={4} />
          </div>
        ) : newest.isError ? (
          <ErrorState
            className="mt-4"
            compact
            description="新品列表没有加载成功。"
            onRetry={() => void newest.refetch()}
          />
        ) : (newest.data?.records.length ?? 0) === 0 ? (
          <EmptyState className="mt-4" title="新品正在整理中" />
        ) : (
          <div className="stagger-list mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {newestProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isFavorite={favoriteIds.has(product.id)}
                favoritePending={favPendingId === product.id}
                addPending={addingId === product.id}
                couponPrice={newestCouponPrices.get(product.id) ?? null}
                stockLowThreshold={stockLowThreshold}
                onFavorite={handleFavorite}
                onAddToCart={handleAdd}
              />
            ))}
          </div>
        )}
      </section>

      <section className="stagger-list grid gap-4 md:grid-cols-3">
        {[
          {
            icon: Leaf,
            title: "当季花材",
            description: "按季节与花期挑选，花礼更耐看也更自然。",
          },
          {
            icon: Gift,
            title: "手工包装",
            description: "花艺师逐束整理，保留花材原本的呼吸感。",
          },
          {
            icon: PackageCheck,
            title: "履约可追踪",
            description: "接单、备花、配送、签收，节点都清清楚楚。",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="ui-card flex items-start gap-3 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card px-5 py-5">
        <div>
          <p className="text-sm font-semibold">不知道送什么？先从场景开始。</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            生日、表白、纪念日、探望……按场合挑一束更合适的花。
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {occasions.map((occasion) => (
            <Link
              key={occasion}
              to={`/products?occasion=${encodeURIComponent(occasion)}`}
              className="inline-flex items-center gap-1 rounded-full border border-border/70 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <Flower2 className="h-3 w-3" />
              {occasion}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
