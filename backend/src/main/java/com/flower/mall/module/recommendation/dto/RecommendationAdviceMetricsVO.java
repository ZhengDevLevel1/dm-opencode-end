package com.flower.mall.module.recommendation.dto;

import com.flower.mall.module.stats.dto.CategorySalesVO;
import com.flower.mall.module.stats.dto.OrderStatusVO;
import com.flower.mall.module.stats.dto.SalesTrendVO;
import com.flower.mall.module.stats.dto.TopProductVO;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecommendationAdviceMetricsVO {

    private String scene;
    private String sceneLabel;
    private int days;
    private LocalDate windowStart;
    private LocalDate windowEnd;
    private String dataQuality;
    @Builder.Default
    private List<String> dataNotes = new ArrayList<>();
    @Builder.Default
    private Map<String, Double> currentWeights = new LinkedHashMap<>();
    private int maxPerCategory;
    private boolean seedRequired;
    private BusinessMetrics business;
    private EngagementMetrics engagement;
    private ExposureMetrics exposure;
    private CatalogMetrics catalog;
    private EvaluationMetrics evaluation;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BusinessMetrics {
        private long orderCount;
        private long paidOrderCount;
        private BigDecimal gmv;
        private BigDecimal avgOrderValue;
        private long pendingFulfillment;
        @Builder.Default
        private List<SalesTrendVO> salesTrend = new ArrayList<>();
        @Builder.Default
        private List<CategorySalesVO> categorySales = new ArrayList<>();
        @Builder.Default
        private List<OrderStatusVO> orderStatus = new ArrayList<>();
        @Builder.Default
        private List<TopProductVO> topProducts = new ArrayList<>();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EngagementMetrics {
        private long activeUsers;
        private long views;
        private long clicks;
        private double clickViewRate;
        private long favoritesAdded;
        private long cartItems;
        private long cartQuantity;
        private long reviewsCreated;
        private BigDecimal averageRating;
        private double lowRatingShare;
        @Builder.Default
        private List<ProductSignal> topViewedProducts = new ArrayList<>();
        @Builder.Default
        private List<ProductSignal> topClickedProducts = new ArrayList<>();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ExposureMetrics {
        private String source;
        private long requests;
        private long distinctUsers;
        private long distinctProducts;
        private long onSaleProducts;
        private double coverage;
        private double coldStartRatio;
        @Builder.Default
        private Map<String, Long> seasonMix = new LinkedHashMap<>();
        @Builder.Default
        private Map<String, Long> festivalMix = new LinkedHashMap<>();
        @Builder.Default
        private Map<String, Double> averageFactorScores = new LinkedHashMap<>();
        @Builder.Default
        private List<ProductSignal> topProducts = new ArrayList<>();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CatalogMetrics {
        private long onSaleProducts;
        private long lowStockProducts;
        private long outOfStockProducts;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EvaluationMetrics {
        private Double hitRate;
        private Double precisionAt10;
        private Double recallAt10;
        private Double coverage;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ProductSignal {
        private Long productId;
        private String productName;
        private long count;
    }
}
