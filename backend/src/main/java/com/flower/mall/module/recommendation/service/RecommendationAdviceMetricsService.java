package com.flower.mall.module.recommendation.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.activity.mapper.CustomerActivityEventMapper;
import com.flower.mall.module.cart.mapper.CartItemMapper;
import com.flower.mall.module.favorite.mapper.UserFavoriteMapper;
import com.flower.mall.module.product.entity.Product;
import com.flower.mall.module.product.mapper.ProductMapper;
import com.flower.mall.module.recommendation.dto.RecommendationAdviceMetricsVO;
import com.flower.mall.module.recommendation.dto.RecommendationEvaluationVO;
import com.flower.mall.module.recommendation.dto.RecommendationSceneWeightVO;
import com.flower.mall.module.recommendation.dto.RecommendationSignalRow;
import com.flower.mall.module.recommendation.entity.RecommendationLog;
import com.flower.mall.module.recommendation.mapper.RecommendationLogMapper;
import com.flower.mall.module.recommendation.model.RecommendationScene;
import com.flower.mall.module.review.mapper.ReviewMapper;
import com.flower.mall.module.stats.dto.CategorySalesVO;
import com.flower.mall.module.stats.dto.OrderStatusVO;
import com.flower.mall.module.stats.dto.OverviewStatsVO;
import com.flower.mall.module.stats.dto.SalesTrendVO;
import com.flower.mall.module.stats.dto.TopProductVO;
import com.flower.mall.module.stats.service.StatsService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class RecommendationAdviceMetricsService {

    private static final Set<String> PAID_STATUSES =
            Set.of("PAID", "FULFILLING", "COMPLETED", "AFTER_SALE");
    private static final int MAX_TREND_POINTS = 14;
    private static final int MAX_CATEGORY_ROWS = 8;
    private static final int TOP_SIGNAL_LIMIT = 5;

    private final RecommendationService recommendationService;
    private final StatsService statsService;
    private final CustomerActivityEventMapper eventMapper;
    private final UserFavoriteMapper favoriteMapper;
    private final ReviewMapper reviewMapper;
    private final CartItemMapper cartItemMapper;
    private final RecommendationLogMapper logMapper;
    private final ProductMapper productMapper;
    private final ObjectMapper objectMapper;
    private final AppProperties properties;

    public RecommendationAdviceMetricsVO build(String sceneCode, Integer requestedDays) {
        RecommendationScene scene = RecommendationScene.parse(sceneCode);
        if (!scene.configurable()) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "推荐场景不合法");
        }
        int days = requestedDays == null ? 30 : Math.max(1, Math.min(90, requestedDays));
        LocalDate windowEnd = LocalDate.now();
        LocalDate windowStart = windowEnd.minusDays(days - 1L);
        LocalDateTime startAt = windowStart.atStartOfDay();
        LocalDateTime endBefore = windowEnd.plusDays(1).atStartOfDay();

        RecommendationSceneWeightVO current = findScene(scene.code());
        Map<String, Double> currentWeights = toWeights(current);

        OverviewStatsVO overview = statsService.overview(windowStart, windowEnd);
        List<OrderStatusVO> orderStatus = statsService.orderStatusDistribution(windowStart, windowEnd);
        long paidOrders = orderStatus.stream()
                .filter(item -> PAID_STATUSES.contains(item.getStatus()))
                .mapToLong(OrderStatusVO::getCount)
                .sum();
        BigDecimal gmv = overview.getTotalSales() == null ? BigDecimal.ZERO : overview.getTotalSales();
        BigDecimal avgOrderValue = paidOrders == 0
                ? BigDecimal.ZERO
                : gmv.divide(BigDecimal.valueOf(paidOrders), 2, RoundingMode.HALF_UP);
        List<SalesTrendVO> trend = statsService.salesTrend(days, windowStart, windowEnd);
        if (trend.size() > MAX_TREND_POINTS) {
            trend = new ArrayList<>(trend.subList(trend.size() - MAX_TREND_POINTS, trend.size()));
        }
        List<CategorySalesVO> categorySales = statsService.categorySales(windowStart, windowEnd);
        if (categorySales.size() > MAX_CATEGORY_ROWS) {
            categorySales = new ArrayList<>(categorySales.subList(0, MAX_CATEGORY_ROWS));
        }

        long views = eventMapper.countByType("VIEW_PRODUCT", startAt, endBefore);
        long clicks = eventMapper.countByType("CLICK_PRODUCT", startAt, endBefore);
        long activeUsers = eventMapper.countDistinctUsers(startAt, endBefore);
        ReviewMapper.WindowRatingStats ratingStats = reviewMapper.selectWindowStats(startAt, endBefore);
        long reviewCount = ratingStats == null ? 0 : ratingStats.reviewCount();
        long lowCount = ratingStats == null ? 0 : ratingStats.lowCount();
        BigDecimal averageRating = ratingStats == null || ratingStats.avgRating() == null
                ? BigDecimal.ZERO : ratingStats.avgRating().setScale(2, RoundingMode.HALF_UP);

        RecommendationAdviceMetricsVO.EngagementMetrics engagement =
                RecommendationAdviceMetricsVO.EngagementMetrics.builder()
                        .activeUsers(activeUsers)
                        .views(views)
                        .clicks(clicks)
                        .clickViewRate(views == 0 ? 0 : round4(clicks * 1.0 / views))
                        .favoritesAdded(favoriteMapper.countCreatedBetween(startAt, endBefore))
                        .cartItems(cartItemMapper.countItems())
                        .cartQuantity(cartItemMapper.sumQuantity())
                        .reviewsCreated(reviewCount)
                        .averageRating(averageRating)
                        .lowRatingShare(reviewCount == 0 ? 0 : round4(lowCount * 1.0 / reviewCount))
                        .topViewedProducts(toSignals(
                                eventMapper.selectTopProducts("VIEW_PRODUCT", startAt, endBefore,
                                        TOP_SIGNAL_LIMIT)))
                        .topClickedProducts(toSignals(
                                eventMapper.selectTopProducts("CLICK_PRODUCT", startAt, endBefore,
                                        TOP_SIGNAL_LIMIT)))
                        .build();

        RecommendationAdviceMetricsVO.BusinessMetrics business =
                RecommendationAdviceMetricsVO.BusinessMetrics.builder()
                        .orderCount(overview.getTotalOrders())
                        .paidOrderCount(paidOrders)
                        .gmv(gmv.setScale(2, RoundingMode.HALF_UP))
                        .avgOrderValue(avgOrderValue)
                        .pendingFulfillment(overview.getPendingFulfillment())
                        .salesTrend(trend)
                        .categorySales(categorySales)
                        .orderStatus(orderStatus)
                        .topProducts(statsService.topProducts(windowStart, windowEnd))
                        .build();

        ExposureAccumulator exposure = collectExposure(scene, startAt, endBefore, overview.getOnSaleProducts());

        RecommendationAdviceMetricsVO.EvaluationMetrics evaluation = collectEvaluation(scene.code());

        List<String> notes = new ArrayList<>();
        if ("ALL_SCENES".equals(exposure.source)) {
            notes.add("当前窗口没有该场景的推荐日志，已使用全部场景日志估算推荐日志。");
        }
        if ("NONE".equals(exposure.source)) {
            notes.add("当前窗口没有推荐日志，覆盖指标暂不可用。");
        }
        if (business.getOrderCount() == 0) {
            notes.add("窗口内没有订单，销量信号不可用。");
        }
        if (engagement.getReviewsCreated() == 0) {
            notes.add("窗口内没有新增评价，评分信号参考价值较低。");
        }
        String dataQuality = resolveQuality(exposure.requests,
                business.getOrderCount(), views + clicks);
        if ("LOW".equals(dataQuality)) {
            notes.add("样本量偏少，建议单因子调整不超过 0.03，并延长观察窗口。");
        }

        return RecommendationAdviceMetricsVO.builder()
                .scene(current.getScene())
                .sceneLabel(current.getSceneLabel())
                .days(days)
                .windowStart(windowStart)
                .windowEnd(windowEnd)
                .dataQuality(dataQuality)
                .dataNotes(notes)
                .currentWeights(currentWeights)
                .maxPerCategory(current.getMaxPerCategory())
                .seedRequired(current.isSeedRequired())
                .business(business)
                .engagement(engagement)
                .exposure(exposure.toMetrics())
                .catalog(RecommendationAdviceMetricsVO.CatalogMetrics.builder()
                        .onSaleProducts(overview.getOnSaleProducts())
                        .lowStockProducts(overview.getLowStockProducts())
                        .outOfStockProducts(statsService.outOfStockProducts())
                        .build())
                .evaluation(evaluation)
                .build();
    }

    private ExposureAccumulator collectExposure(RecommendationScene scene,
                                                LocalDateTime startAt,
                                                LocalDateTime endBefore,
                                                long onSaleProducts) {
        int limit = Math.max(1, Math.min(properties.getRecommendation().getAdviceLogLimit(), 10000));
        List<RecommendationLog> logs = logMapper.selectRecent(scene.code(), startAt, endBefore, limit);
        String source = "SCENE";
        if (logs.isEmpty()) {
            logs = logMapper.selectRecent(null, startAt, endBefore, limit);
            source = logs.isEmpty() ? "NONE" : "ALL_SCENES";
        }
        return ExposureAccumulator.of(logs, source, onSaleProducts, objectMapper, productMapper);
    }

    private RecommendationAdviceMetricsVO.EvaluationMetrics collectEvaluation(String sceneCode) {
        try {
            RecommendationEvaluationVO evaluation = recommendationService.evaluateScenes();
            if (evaluation == null || evaluation.getScenes() == null) {
                return null;
            }
            return evaluation.getScenes().stream()
                    .filter(item -> sceneCode.equalsIgnoreCase(item.getScene()))
                    .findFirst()
                    .map(item -> RecommendationAdviceMetricsVO.EvaluationMetrics.builder()
                            .hitRate(item.getHitRate())
                            .precisionAt10(item.getPrecisionAt10())
                            .recallAt10(item.getRecallAt10())
                            .coverage(item.getCoverage())
                            .build())
                    .orElse(null);
        } catch (Exception exception) {
            log.warn("推荐场景评估聚合失败: {}", exception.getMessage());
            return null;
        }
    }

    private String resolveQuality(long requests, long orders, long events) {
        if (requests >= 50 && orders >= 10 && events >= 100) {
            return "HIGH";
        }
        if (requests >= 10 && orders >= 3 && events >= 20) {
            return "MEDIUM";
        }
        return "LOW";
    }

    private RecommendationSceneWeightVO findScene(String scene) {
        return recommendationService.getSceneWeights().stream()
                .filter(item -> item.getScene().equalsIgnoreCase(scene))
                .findFirst()
                .orElseThrow(() -> BusinessException.of(ErrorCode.BAD_REQUEST, "推荐场景不合法"));
    }

    private Map<String, Double> toWeights(RecommendationSceneWeightVO scene) {
        Map<String, Double> weights = new LinkedHashMap<>();
        weights.put("content", scene.getContentWeight().doubleValue());
        weights.put("popularity", scene.getPopularityWeight().doubleValue());
        weights.put("festival", scene.getFestivalWeight().doubleValue());
        weights.put("rating", scene.getRatingWeight().doubleValue());
        return weights;
    }

    private List<RecommendationAdviceMetricsVO.ProductSignal> toSignals(
            List<RecommendationSignalRow> rows) {
        if (rows == null) {
            return List.of();
        }
        return rows.stream()
                .map(row -> RecommendationAdviceMetricsVO.ProductSignal.builder()
                        .productId(row.getProductId())
                        .productName(row.getProductName())
                        .count(row.getSignalCount())
                        .build())
                .toList();
    }

    private static double round4(double value) {
        return Math.round(value * 10000.0) / 10000.0;
    }

    private static final class ExposureAccumulator {

        private final String source;
        private final long onSaleProducts;
        private final long requests;
        private final long distinctUsers;
        private final long distinctProducts;
        private final double coverage;
        private final double coldStartRatio;
        private final Map<String, Long> seasonMix;
        private final Map<String, Long> festivalMix;
        private final Map<String, Double> averageFactorScores;
        private final List<RecommendationAdviceMetricsVO.ProductSignal> topProducts;

        private ExposureAccumulator(int requestCount, String source,
                                    long onSaleProducts, long distinctUsers,
                                    Set<Long> productIds, double coldStartRatio,
                                    Map<String, Long> seasonMix, Map<String, Long> festivalMix,
                                    Map<String, Double> averageFactorScores,
                                    List<RecommendationAdviceMetricsVO.ProductSignal> topProducts) {
            this.source = source;
            this.onSaleProducts = onSaleProducts;
            this.requests = requestCount;
            this.distinctUsers = distinctUsers;
            this.distinctProducts = productIds.size();
            this.coverage = onSaleProducts == 0
                    ? 0 : round4(Math.min(1.0, productIds.size() * 1.0 / onSaleProducts));
            this.coldStartRatio = coldStartRatio;
            this.seasonMix = seasonMix;
            this.festivalMix = festivalMix;
            this.averageFactorScores = averageFactorScores;
            this.topProducts = topProducts;
        }

        static ExposureAccumulator of(List<RecommendationLog> logs, String source,
                                      long onSaleProducts, ObjectMapper objectMapper,
                                      ProductMapper productMapper) {
            Map<Long, Long> frequencies = new LinkedHashMap<>();
            Map<String, Long> seasonMix = new LinkedHashMap<>();
            Map<String, Long> festivalMix = new LinkedHashMap<>();
            Map<String, double[]> factorStats = new LinkedHashMap<>();
            Set<Long> productIds = new LinkedHashSet<>();
            long coldStart = 0;
            for (RecommendationLog log : logs) {
                if (Integer.valueOf(1).equals(log.getColdStart())) {
                    coldStart++;
                }
                if (StringUtils.hasText(log.getSeason())) {
                    seasonMix.merge(log.getSeason().trim(), 1L, Long::sum);
                }
                if (StringUtils.hasText(log.getFestival())) {
                    festivalMix.merge(log.getFestival().trim(), 1L, Long::sum);
                }
                if (StringUtils.hasText(log.getProductIds())) {
                    for (String part : log.getProductIds().split(",")) {
                        String text = part.trim();
                        if (text.isEmpty()) {
                            continue;
                        }
                        try {
                            Long productId = Long.valueOf(text);
                            productIds.add(productId);
                            frequencies.merge(productId, 1L, Long::sum);
                        } catch (NumberFormatException ignored) {
                            // 跳过非法历史商品 ID
                        }
                    }
                }
                accumulateFactors(log.getDetailJson(), factorStats, objectMapper);
            }

            long distinctUsers = logs.stream()
                    .map(RecommendationLog::getUserId)
                    .filter(Objects::nonNull)
                    .distinct()
                    .count();
            double coldStartRatio = logs.isEmpty() ? 0 : round4(coldStart * 1.0 / logs.size());

            Map<String, Double> averageFactorScores = new LinkedHashMap<>();
            for (String key : List.of("content", "popularity", "festival", "rating")) {
                double[] stat = factorStats.get(key);
                if (stat != null && stat[1] > 0) {
                    averageFactorScores.put(key, round4(stat[0] / stat[1]));
                }
            }

            List<Map.Entry<Long, Long>> topEntries = frequencies.entrySet().stream()
                    .sorted(Map.Entry.<Long, Long>comparingByValue(Comparator.reverseOrder())
                            .thenComparing(Map.Entry.comparingByKey()))
                    .limit(TOP_SIGNAL_LIMIT)
                    .toList();
            Map<Long, String> names = loadProductNames(topEntries.stream()
                    .map(Map.Entry::getKey).toList(), productMapper);
            List<RecommendationAdviceMetricsVO.ProductSignal> topProducts = topEntries.stream()
                    .map(entry -> RecommendationAdviceMetricsVO.ProductSignal.builder()
                            .productId(entry.getKey())
                            .productName(names.getOrDefault(entry.getKey(),
                                    "商品 #" + entry.getKey()))
                            .count(entry.getValue())
                            .build())
                    .toList();

            return new ExposureAccumulator(logs.size(), source, onSaleProducts, distinctUsers,
                    productIds, coldStartRatio, seasonMix, festivalMix,
                    averageFactorScores, topProducts);
        }

        private static void accumulateFactors(String detailJson, Map<String, double[]> factorStats,
                                              ObjectMapper objectMapper) {
            if (!StringUtils.hasText(detailJson)) {
                return;
            }
            try {
                JsonNode details = objectMapper.readTree(detailJson);
                if (details == null || !details.isArray()) {
                    return;
                }
                for (JsonNode item : details) {
                    mergeFactor(factorStats, "content", item.get("content"));
                    mergeFactor(factorStats, "popularity", item.get("popularity"));
                    mergeFactor(factorStats, "festival", item.get("festivalSeason"));
                    mergeFactor(factorStats, "rating", item.get("rating"));
                }
            } catch (Exception exception) {
                log.debug("推荐日志明细解析失败: {}", exception.getMessage());
            }
        }

        private static void mergeFactor(Map<String, double[]> factorStats,
                                        String key, JsonNode value) {
            if (value == null || !value.isNumber()) {
                return;
            }
            double[] stat = factorStats.computeIfAbsent(key, ignored -> new double[2]);
            stat[0] += value.asDouble();
            stat[1] += 1;
        }

        private static Map<Long, String> loadProductNames(List<Long> productIds,
                                                          ProductMapper productMapper) {
            if (productIds.isEmpty()) {
                return Map.of();
            }
            try {
                List<Product> products = productMapper.selectBatchIds(productIds);
                return products.stream().collect(Collectors.toMap(Product::getId,
                        product -> StringUtils.hasText(product.getName())
                                ? product.getName() : "商品 #" + product.getId(),
                        (left, right) -> left));
            } catch (Exception exception) {
                return Map.of();
            }
        }

        RecommendationAdviceMetricsVO.ExposureMetrics toMetrics() {
            return RecommendationAdviceMetricsVO.ExposureMetrics.builder()
                    .source(source)
                    .requests(requests)
                    .distinctUsers(distinctUsers)
                    .distinctProducts(distinctProducts)
                    .onSaleProducts(onSaleProducts)
                    .coverage(coverage)
                    .coldStartRatio(coldStartRatio)
                    .seasonMix(seasonMix)
                    .festivalMix(festivalMix)
                    .averageFactorScores(averageFactorScores)
                    .topProducts(topProducts)
                    .build();
        }
    }
}
