package com.flower.mall.module.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.ai.dto.AiCareGuideRequest;
import com.flower.mall.module.ai.dto.AiCareGuideVO;
import com.flower.mall.module.ai.dto.AiWeightAdviceApplyRequest;
import com.flower.mall.module.ai.dto.AiWeightAdviceRequest;
import com.flower.mall.module.ai.dto.AiWeightAdviceVO;
import com.flower.mall.module.ai.entity.AiCallLog;
import com.flower.mall.module.product.entity.Product;
import com.flower.mall.module.product.service.ProductService;
import com.flower.mall.module.recommendation.dto.RecommendationAdviceHistoryVO;
import com.flower.mall.module.recommendation.dto.RecommendationAdviceMetricsVO;
import com.flower.mall.module.recommendation.dto.RecommendationSceneWeightRequest;
import com.flower.mall.module.recommendation.dto.RecommendationSceneWeightVO;
import com.flower.mall.module.recommendation.dto.RecommendationSceneWeightsRequest;
import com.flower.mall.module.recommendation.entity.RecommendationAdviceLog;
import com.flower.mall.module.recommendation.service.RecommendationAdviceLogService;
import com.flower.mall.module.recommendation.service.RecommendationAdviceMetricsService;
import com.flower.mall.module.recommendation.service.RecommendationService;
import com.flower.mall.security.AuthUser;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiMerchantService {

    private static final List<String> WEIGHT_KEYS = List.of("content", "popularity", "festival", "rating");

    private static final Pattern[] ADVICE_PATTERNS = {
            Pattern.compile("推荐曝光日志"),
            Pattern.compile("推荐曝光"),
            Pattern.compile("曝光商品"),
            Pattern.compile("曝光数据"),
            Pattern.compile("曝光与覆盖"),
            Pattern.compile("高频曝光"),
            Pattern.compile("曝光来源"),
            Pattern.compile("GMV", Pattern.CASE_INSENSITIVE),
            Pattern.compile("CTR", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bP95\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("Precision@10", Pattern.CASE_INSENSITIVE),
            Pattern.compile("Recall@10", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bHitRate\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bROAS\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bSKU\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bUV\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bPV\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bTop\\s*5\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("曝光", Pattern.CASE_INSENSITIVE),
    };

    private static final String[] ADVICE_REPLACEMENTS = {
            "推荐日志", "推荐日志", "推荐日志商品", "推荐日志数据", "推荐日志与覆盖",
            "高频推荐商品", "日志来源", "成交额", "点击率", "95 分位",
            "前 10 推荐准确率", "前 10 召回率", "命中率", "投入产出比",
            "商品规格", "访客数", "浏览量", "前 5", "推荐日志",
    };

    private static final Pattern RAW_ADVICE_PARAMETER_PATTERN = Pattern.compile(
            "(?i).*(?:[a-z_][a-z0-9_]*\\s*=|\\b(?:exposure|engagement|business|evaluation|"
                    + "catalog|distinctUsers|distinctProducts|activeUsers|festivalMix|"
                    + "averageFactorScores|avgFactorScores|factorScores|maxPerCategory|"
                    + "coldStartRatio|popularity|coverage|precisionAt10|recallAt10|hitRate|"
                    + "requests|orderCount|paidOrderCount|averageRating|lowRatingShare|"
                    + "reviewsCreated|clickViewRate|LOW|MEDIUM|HIGH)\\b).*");

    private final AiClient aiClient;
    private final AiCallLogService callLogService;
    private final ProductService productService;
    private final RecommendationService recommendationService;
    private final RecommendationAdviceMetricsService adviceMetricsService;
    private final RecommendationAdviceLogService adviceLogService;
    private final AppProperties properties;

    public AiCareGuideVO careGuide(AiCareGuideRequest request) {
        requireMerchantEnabled();
        Product product = request.getProductId() == null
                ? null : productService.getRequired(request.getProductId());
        String name = firstText(request.getName(), product == null ? null : product.getName());
        if (!StringUtils.hasText(name)) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "请填写商品名称或选择商品");
        }
        String category = firstText(request.getCategory(), product == null ? null : product.getCategory());
        String description = firstText(request.getDescription(),
                product == null ? null : product.getDescription());
        String flowerMeaning = firstText(request.getFlowerMeaning(),
                product == null ? null : product.getFlowerMeaning());
        String currentCareGuide = firstText(request.getCurrentCareGuide(), null);

        Map<String, Object> productBody = new LinkedHashMap<>();
        productBody.put("id", product == null ? null : product.getId());
        productBody.put("name", name);
        productBody.put("category", category);
        productBody.put("description", description);
        productBody.put("flowerMeaning", flowerMeaning);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("product", productBody);
        body.put("currentCareGuide", currentCareGuide);
        long startedAt = System.currentTimeMillis();
        try {
            JsonNode response = aiClient.post("/internal/ai/care-guide", body,
                    properties.getAi().getTimeoutMs());
            String generated = response.path("careGuide").asText("").trim();
            if (!StringUtils.hasText(generated)) {
                AiCareGuideVO fallback = fallbackCareGuide("AI 返回内容为空");
                logMerchant("PRODUCT_CARE_GUIDE", "FALLBACK", true, "ai-service",
                        fallback.getFallbackReason(), startedAt, body, null);
                return fallback;
            }
            AiCareGuideVO vo = AiCareGuideVO.builder()
                    .careGuide(truncate(generated, 2000))
                    .degraded(response.path("degraded").asBoolean(false))
                    .fallbackReason(response.path("fallbackReason").asText(null))
                    .build();
            logMerchant("PRODUCT_CARE_GUIDE", vo.isDegraded() ? "FALLBACK" : "SUCCESS",
                    vo.isDegraded(), response.path("degradedStage").asText(
                            vo.isDegraded() ? "ai-service" : null),
                    vo.getFallbackReason(), startedAt, body, response);
            return vo;
        } catch (BusinessException ex) {
            if (ex.getCode() != ErrorCode.AI_UNAVAILABLE.getCode()
                    && ex.getCode() != ErrorCode.AI_DISABLED.getCode()) {
                throw ex;
            }
            AiCareGuideVO fallback = fallbackCareGuide(
                    "AI 服务暂不可用，已使用模板养护指南");
            logMerchant("PRODUCT_CARE_GUIDE", "FALLBACK", true, "backend-fallback",
                    fallback.getFallbackReason(), startedAt, body, null);
            return fallback;
        }
    }

    public AiWeightAdviceVO recommendationAdvice(AiWeightAdviceRequest request) {
        requireMerchantEnabled();
        List<RecommendationSceneWeightVO> scenes = recommendationService.getSceneWeights();
        RecommendationSceneWeightVO current = findScene(scenes, request.getScene());
        Map<String, Double> currentWeights = toWeights(current);
        int days = request.getDays() == null ? 30 : Math.max(1, Math.min(90, request.getDays()));
        RecommendationAdviceMetricsVO signals = loadSignals(current.getScene(), days);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("scene", current.getScene());
        body.put("sceneLabel", current.getSceneLabel());
        body.put("weights", currentWeights);
        body.put("days", days);
        body.put("dataQuality", signals == null ? null : signals.getDataQuality());
        body.put("signals", compactSignals(signals));
        long startedAt = System.currentTimeMillis();
        try {
            JsonNode response = aiClient.post("/internal/ai/recommendation-advice", body,
                    properties.getAi().getTimeoutMs());
            Map<String, Double> candidate = normalize(readWeights(response.path("suggestedWeights")),
                    currentWeights);
            Map<String, Double> suggested = limitDelta(candidate, currentWeights,
                    adviceMaxDelta(signals));
            List<String> evidence = textList(response.path("evidence")).stream()
                    .filter(AiMerchantService::isReadableAdviceText)
                    .toList();
            if (evidence.isEmpty()) {
                evidence = signalEvidence(signals);
            }
            List<String> guardrails = textList(response.path("guardrails")).stream()
                    .filter(AiMerchantService::isReadableAdviceText)
                    .toList();
            if (guardrails.isEmpty()) {
                guardrails = defaultGuardrails(signals);
            }
            String rawReason = response.path("reason").asText(
                    "建议小幅提高内容匹配权重，观察点击率与加购率变化。");
            String reason = isReadableAdviceText(rawReason)
                    ? rawReason : readableAdviceReason(days);
            AiWeightAdviceVO vo = buildAdviceVO(current, currentWeights, suggested,
                    reason,
                    clampConfidence(response.path("confidence").asDouble(0.5), signals),
                    guardrails,
                    evidence,
                    response.path("degraded").asBoolean(false),
                    response.path("fallbackReason").asText(null),
                    signals, days);
            logMerchant("RECOMMENDATION_ADVICE", vo.isDegraded() ? "FALLBACK" : "SUCCESS",
                    vo.isDegraded(),
                    response.path("degradedStage").asText(vo.isDegraded() ? "ai-service" : null),
                    vo.getFallbackReason(), startedAt, body, response);
            return vo;
        } catch (BusinessException ex) {
            if (ex.getCode() != ErrorCode.AI_UNAVAILABLE.getCode()
                    && ex.getCode() != ErrorCode.AI_DISABLED.getCode()) {
                throw ex;
            }
            AiWeightAdviceVO fallback = fallbackAdvice(current, currentWeights, signals, days);
            logMerchant("RECOMMENDATION_ADVICE", "FALLBACK", true, "backend-fallback",
                    fallback.getFallbackReason(), startedAt, body, null);
            return fallback;
        }
    }

    @Transactional
    public List<RecommendationSceneWeightVO> applyRecommendationAdvice(AiWeightAdviceApplyRequest request) {
        List<RecommendationSceneWeightVO> scenes = recommendationService.getSceneWeights();
        RecommendationSceneWeightVO current = findScene(scenes, request.getScene());
        Map<String, Double> suggested = normalize(request.getWeights(), toWeights(current));
        RecommendationSceneWeightsRequest update = new RecommendationSceneWeightsRequest();
        List<RecommendationSceneWeightRequest> items = new ArrayList<>();
        for (RecommendationSceneWeightVO scene : scenes) {
            Map<String, Double> weights = scene.getScene().equalsIgnoreCase(current.getScene())
                    ? suggested
                    : toWeights(scene);
            RecommendationSceneWeightRequest item = new RecommendationSceneWeightRequest();
            item.setScene(scene.getScene());
            item.setContentWeight(BigDecimal.valueOf(weights.get("content")));
            item.setPopularityWeight(BigDecimal.valueOf(weights.get("popularity")));
            item.setFestivalWeight(BigDecimal.valueOf(weights.get("festival")));
            item.setRatingWeight(BigDecimal.valueOf(weights.get("rating")));
            item.setEnabled(scene.isEnabled());
            items.add(item);
        }
        update.setScenes(items);
        List<RecommendationSceneWeightVO> updated = recommendationService.updateSceneWeights(update);
        if (request.getAdviceId() != null) {
            try {
                adviceLogService.markApplied(request.getAdviceId(), SecurityUtils.currentUserId());
            } catch (Exception exception) {
                log.warn("推荐调参历史标记应用失败: {}", exception.getMessage());
            }
        }
        return updated;
    }

    public PageResult<RecommendationAdviceHistoryVO> adviceHistory(long page, long size, String scene,
                                                                   LocalDate start, LocalDate end) {
        return adviceLogService.page(page, size, scene, start, end);
    }

    public int clearAdviceHistory(String scene, LocalDate start, LocalDate end) {
        return adviceLogService.clear(scene, start, end);
    }

    private RecommendationAdviceMetricsVO loadSignals(String scene, int days) {
        try {
            return adviceMetricsService.build(scene, days);
        } catch (Exception exception) {
            log.warn("推荐调参数据聚合失败: {}", exception.getMessage());
            return null;
        }
    }

    private Map<String, Object> compactSignals(RecommendationAdviceMetricsVO signals) {
        if (signals == null) {
            return null;
        }
        Map<String, Object> compact = new LinkedHashMap<>();
        compact.put("scene", signals.getScene());
        compact.put("sceneLabel", signals.getSceneLabel());
        compact.put("days", signals.getDays());
        compact.put("dataQuality", signals.getDataQuality());
        compact.put("dataNotes", signals.getDataNotes());
        compact.put("currentWeights", signals.getCurrentWeights());
        compact.put("maxPerCategory", signals.getMaxPerCategory());
        compact.put("seedRequired", signals.isSeedRequired());
        if (signals.getBusiness() != null) {
            RecommendationAdviceMetricsVO.BusinessMetrics business = signals.getBusiness();
            Map<String, Object> summary = new LinkedHashMap<>();
            summary.put("orderCount", business.getOrderCount());
            summary.put("paidOrderCount", business.getPaidOrderCount());
            summary.put("gmv", business.getGmv());
            summary.put("avgOrderValue", business.getAvgOrderValue());
            summary.put("pendingFulfillment", business.getPendingFulfillment());
            compact.put("business", summary);
        }
        if (signals.getEngagement() != null) {
            RecommendationAdviceMetricsVO.EngagementMetrics engagement = signals.getEngagement();
            Map<String, Object> summary = new LinkedHashMap<>();
            summary.put("activeUsers", engagement.getActiveUsers());
            summary.put("views", engagement.getViews());
            summary.put("clicks", engagement.getClicks());
            summary.put("clickViewRate", engagement.getClickViewRate());
            summary.put("favoritesAdded", engagement.getFavoritesAdded());
            summary.put("cartItems", engagement.getCartItems());
            summary.put("cartQuantity", engagement.getCartQuantity());
            summary.put("reviewsCreated", engagement.getReviewsCreated());
            summary.put("averageRating", engagement.getAverageRating());
            summary.put("lowRatingShare", engagement.getLowRatingShare());
            compact.put("engagement", summary);
        }
        if (signals.getExposure() != null) {
            RecommendationAdviceMetricsVO.ExposureMetrics exposure = signals.getExposure();
            Map<String, Object> summary = new LinkedHashMap<>();
            summary.put("source", exposure.getSource());
            summary.put("requests", exposure.getRequests());
            summary.put("distinctUsers", exposure.getDistinctUsers());
            summary.put("distinctProducts", exposure.getDistinctProducts());
            summary.put("onSaleProducts", exposure.getOnSaleProducts());
            summary.put("coverage", exposure.getCoverage());
            summary.put("coldStartRatio", exposure.getColdStartRatio());
            summary.put("seasonMix", exposure.getSeasonMix());
            summary.put("festivalMix", exposure.getFestivalMix());
            summary.put("averageFactorScores", exposure.getAverageFactorScores());
            compact.put("exposure", summary);
        }
        if (signals.getCatalog() != null) {
            RecommendationAdviceMetricsVO.CatalogMetrics catalog = signals.getCatalog();
            Map<String, Object> summary = new LinkedHashMap<>();
            summary.put("onSaleProducts", catalog.getOnSaleProducts());
            summary.put("lowStockProducts", catalog.getLowStockProducts());
            summary.put("outOfStockProducts", catalog.getOutOfStockProducts());
            compact.put("catalog", summary);
        }
        if (signals.getEvaluation() != null) {
            RecommendationAdviceMetricsVO.EvaluationMetrics evaluation = signals.getEvaluation();
            Map<String, Object> summary = new LinkedHashMap<>();
            summary.put("hitRate", evaluation.getHitRate());
            summary.put("precisionAt10", evaluation.getPrecisionAt10());
            summary.put("recallAt10", evaluation.getRecallAt10());
            summary.put("coverage", evaluation.getCoverage());
            compact.put("evaluation", summary);
        }
        return compact;
    }

    private void requireMerchantEnabled() {
        if (!properties.getAi().isEnabled() || !properties.getAi().isMerchantEnabled()) {
            throw BusinessException.of(ErrorCode.AI_DISABLED);
        }
    }

    private AiCareGuideVO fallbackCareGuide(String reason) {
        String careGuide = String.join("\n\n",
                "01 45° 斜剪根\n收到花束后，在根部以上 2cm 处以 45° 斜剪，扩大吸水面积，避免平剪导致吸水面贴住瓶底。",
                "02 去叶入水\n摘除所有会浸入水中的叶片，避免叶片在水中腐烂滋生细菌，每两天清洗花瓶并更换清水。",
                "03 浅水养护\n水位控制在花瓶的 1/3，深水反而会加速茎秆腐烂。加入附赠保鲜剂，可延长 2–3 天花期。",
                "04 避开风口\n远离空调直吹、暖气与成熟水果（乙烯会催谢）。夜间可移至阴凉处，玫瑰会缓慢恢复挺立。",
                "常见小状况\n花头下垂：剪根后深水浸泡 1 小时（水位到花头下），多数可在 2 小时内恢复挺立。\n外层花瓣发软：玫瑰外层为保护瓣，属正常现象，请勿摘除。\n水质发浑：立即洗瓶换水并再次斜剪 1cm，避免细菌堵塞导管。");
        return AiCareGuideVO.builder()
                .careGuide(careGuide)
                .degraded(true)
                .fallbackReason(reason)
                .build();
    }

    private static String truncate(String value, int maxLength) {
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }

    private AiWeightAdviceVO buildAdviceVO(RecommendationSceneWeightVO scene,
                                           Map<String, Double> currentWeights,
                                           Map<String, Double> suggestedWeights,
                                           String reason, double confidence,
                                           List<String> guardrails, List<String> evidence,
                                           boolean degraded, String fallbackReason,
                                           RecommendationAdviceMetricsVO signals, int days) {
        String localizedReason = localizeAdviceText(reason);
        List<String> localizedGuardrails = guardrails.stream()
                .map(AiMerchantService::localizeAdviceText)
                .toList();
        List<String> localizedEvidence = evidence.stream()
                .map(AiMerchantService::localizeAdviceText)
                .toList();
        String localizedFallbackReason = localizeAdviceText(fallbackReason);
        Long adviceId = null;
        try {
            LocalDate windowStart = signals == null
                    ? LocalDate.now().minusDays(days - 1L) : signals.getWindowStart();
            LocalDate windowEnd = signals == null ? LocalDate.now() : signals.getWindowEnd();
            RecommendationAdviceLog saved = adviceLogService.save(scene.getScene(), days,
                    windowStart, windowEnd, currentWeights, suggestedWeights, signals,
                    localizedReason, confidence, localizedGuardrails, localizedEvidence,
                    degraded ? "FALLBACK" : "SUCCESS", degraded, localizedFallbackReason,
                    SecurityUtils.currentUserId());
            adviceId = saved.getId();
        } catch (Exception exception) {
            log.warn("推荐调参历史保存失败: {}", exception.getMessage());
        }

        return AiWeightAdviceVO.builder()
                .adviceId(adviceId)
                .scene(scene.getScene())
                .currentWeights(currentWeights)
                .suggestedWeights(suggestedWeights)
                .reason(localizedReason)
                .confidence(confidence)
                .guardrails(localizedGuardrails)
                .evidence(localizedEvidence)
                .windowStart(signals == null
                        ? LocalDate.now().minusDays(days - 1L) : signals.getWindowStart())
                .windowEnd(signals == null ? LocalDate.now() : signals.getWindowEnd())
                .dataQuality(signals == null ? null : signals.getDataQuality())
                .signals(signals)
                .degraded(degraded)
                .fallbackReason(localizedFallbackReason)
                .build();
    }

    private static String localizeAdviceText(String text) {
        if (text == null || text.isEmpty()) {
            return text;
        }
        String localized = text;
        for (int i = 0; i < ADVICE_PATTERNS.length; i++) {
            localized = ADVICE_PATTERNS[i].matcher(localized).replaceAll(ADVICE_REPLACEMENTS[i]);
        }
        return localized;
    }

    private static boolean isReadableAdviceText(String text) {
        return StringUtils.hasText(text) && !RAW_ADVICE_PARAMETER_PATTERN.matcher(text).matches();
    }

    private static String readableAdviceReason(int days) {
        return "已根据近 " + days + " 天的订单、浏览和推荐日志生成保守建议，请人工确认后应用。";
    }

    private List<String> defaultGuardrails(RecommendationAdviceMetricsVO signals) {
        List<String> guardrails = new ArrayList<>(List.of(
                "建议先小流量观察 3-7 天", "四项权重之和必须为 1", "关注降级率与 95 分位延迟"));
        if (signals == null) {
            guardrails.add("当前未获取到业务数据，请延长观察窗口后再评估");
            return guardrails;
        }
        if ("LOW".equals(signals.getDataQuality())) {
            guardrails.add("样本量偏少，单因子调整不超过 0.03");
        }
        if (signals.getExposure() != null
                && "NONE".equals(signals.getExposure().getSource())) {
            guardrails.add("当前缺少推荐日志，覆盖指标仅作参考");
        }
        return guardrails;
    }

    private AiWeightAdviceVO fallbackAdvice(RecommendationSceneWeightVO scene,
                                            Map<String, Double> current,
                                            RecommendationAdviceMetricsVO signals, int days) {
        Map<String, Double> candidate = new LinkedHashMap<>(current);
        if (signals == null) {
            candidate.put("content", current.getOrDefault("content", 0.4) + 0.03);
            candidate.put("popularity", Math.max(0, current.getOrDefault("popularity", 0.3) - 0.02));
            candidate.put("festival", Math.max(0, current.getOrDefault("festival", 0.2) - 0.01));
        } else {
            double contentDelta = 0;
            double popularityDelta = 0;
            double festivalDelta = 0;
            double ratingDelta = 0;
            RecommendationAdviceMetricsVO.EngagementMetrics engagement = signals.getEngagement();
            if (engagement != null && engagement.getViews() > 0) {
                contentDelta += engagement.getClickViewRate() >= 0.25 ? 0.02 : -0.02;
                if (engagement.getReviewsCreated() == 0) {
                    ratingDelta -= 0.02;
                } else if (engagement.getAverageRating() != null
                        && engagement.getAverageRating().compareTo(BigDecimal.valueOf(4.5)) >= 0) {
                    ratingDelta += 0.02;
                }
            }
            RecommendationAdviceMetricsVO.BusinessMetrics business = signals.getBusiness();
            if (business != null && business.getGmv() != null
                    && business.getGmv().signum() > 0
                    && business.getTopProducts() != null
                    && !business.getTopProducts().isEmpty()
                    && business.getTopProducts().get(0).getAmount() != null
                    && business.getTopProducts().get(0).getAmount().doubleValue()
                    / business.getGmv().doubleValue() >= 0.5) {
                popularityDelta -= 0.02;
            }
            RecommendationAdviceMetricsVO.ExposureMetrics exposure = signals.getExposure();
            if (exposure != null) {
                if (exposure.getRequests() >= 10 && exposure.getCoverage() < 0.4) {
                    contentDelta += 0.01;
                }
                long maxFestival = exposure.getFestivalMix() == null ? 0
                        : exposure.getFestivalMix().values().stream()
                        .mapToLong(Long::longValue).max().orElse(0);
                if (exposure.getRequests() >= 10 && maxFestival * 1.0
                        / exposure.getRequests() >= 0.4) {
                    festivalDelta += 0.02;
                }
            }
            if (contentDelta == 0 && popularityDelta == 0
                    && festivalDelta == 0 && ratingDelta == 0) {
                contentDelta = 0.03;
                popularityDelta = -0.02;
                festivalDelta = -0.01;
            }
            candidate.put("content", current.getOrDefault("content", 0.4) + contentDelta);
            candidate.put("popularity", current.getOrDefault("popularity", 0.2) + popularityDelta);
            candidate.put("festival", current.getOrDefault("festival", 0.25) + festivalDelta);
            candidate.put("rating", current.getOrDefault("rating", 0.15) + ratingDelta);
        }
        Map<String, Double> suggested = limitDelta(normalize(candidate, current), current,
                adviceMaxDelta(signals));
        List<String> evidence = signalEvidence(signals);
        List<String> guardrails = defaultGuardrails(signals);
        String reason = signals == null
                ? "AI 服务暂不可用，已按“内容优先、降低热度”的保守策略生成草稿，请结合近 7 天点击率与加购率手动确认。"
                : "AI 服务暂不可用，已基于近 " + days + " 天的经营、行为与推荐日志数据生成保守草稿，请人工确认后应用。";
        return buildAdviceVO(scene, current, suggested, reason, 0.35,
                guardrails, evidence, true, "AI 服务暂不可用，已使用数据启发式建议",
                signals, days);
    }

    private List<String> signalEvidence(RecommendationAdviceMetricsVO signals) {
        if (signals == null) {
            return List.of("未获取到窗口内业务数据，仅基于当前权重生成保守建议");
        }
        List<String> evidence = new ArrayList<>();
        RecommendationAdviceMetricsVO.BusinessMetrics business = signals.getBusiness();
        if (business != null) {
            evidence.add(String.format(Locale.ROOT,
                    "近 %d 天订单 %d 笔（已支付 %d 笔），成交额 ¥%s",
                    signals.getDays(), business.getOrderCount(), business.getPaidOrderCount(),
                    business.getGmv() == null ? "0.00" : business.getGmv().toPlainString()));
        }
        RecommendationAdviceMetricsVO.EngagementMetrics engagement = signals.getEngagement();
        if (engagement != null && engagement.getViews() + engagement.getClicks() > 0) {
            evidence.add(String.format(Locale.ROOT,
                    "商品浏览 %d 次 / 点击 %d 次，点击率 %.1f%%",
                    engagement.getViews(), engagement.getClicks(),
                    engagement.getClickViewRate() * 100));
        }
        RecommendationAdviceMetricsVO.ExposureMetrics exposure = signals.getExposure();
        if (exposure != null) {
            evidence.add(String.format(Locale.ROOT,
                    "推荐日志 %d 次，覆盖 %d 件商品（覆盖率 %.1f%%），冷启动占比 %.1f%%",
                    exposure.getRequests(), exposure.getDistinctProducts(),
                    exposure.getCoverage() * 100, exposure.getColdStartRatio() * 100));
            if (exposure.getAverageFactorScores() != null
                    && !exposure.getAverageFactorScores().isEmpty()) {
                Map<String, Double> scores = exposure.getAverageFactorScores();
                evidence.add(String.format(Locale.ROOT,
                        "推荐日志商品平均分：内容 %.2f / 热度 %.2f / 节日 %.2f / 评分 %.2f",
                        scores.getOrDefault("content", 0.0),
                        scores.getOrDefault("popularity", 0.0),
                        scores.getOrDefault("festival", 0.0),
                        scores.getOrDefault("rating", 0.0)));
            }
        }
        RecommendationAdviceMetricsVO.CatalogMetrics catalog = signals.getCatalog();
        if (catalog != null) {
            evidence.add(String.format(Locale.ROOT,
                    "当前上架 %d 件，低库存 %d 件，缺货 %d 件",
                    catalog.getOnSaleProducts(), catalog.getLowStockProducts(),
                    catalog.getOutOfStockProducts()));
        }
        if (signals.getEvaluation() != null) {
            evidence.add(String.format(Locale.ROOT,
                    "离线评估前 10 推荐准确率 %.1f%%，覆盖率 %.1f%%",
                    signals.getEvaluation().getPrecisionAt10() * 100,
                    signals.getEvaluation().getCoverage() * 100));
        }
        return evidence.size() > 5 ? new ArrayList<>(evidence.subList(0, 5)) : evidence;
    }

    private double adviceMaxDelta(RecommendationAdviceMetricsVO signals) {
        double configured = properties.getRecommendation().getAdviceMaxDelta();
        double base = Math.max(0.01, Math.min(0.2, configured));
        if (signals == null || signals.getDataQuality() == null) {
            return Math.min(base, 0.03);
        }
        return switch (signals.getDataQuality()) {
            case "HIGH" -> base;
            case "MEDIUM" -> Math.min(base, 0.04);
            default -> Math.min(base, 0.03);
        };
    }

    private double clampConfidence(double confidence, RecommendationAdviceMetricsVO signals) {
        double value = Math.max(0, Math.min(1, confidence));
        if (signals == null || signals.getDataQuality() == null) {
            return Math.min(value, 0.55);
        }
        return switch (signals.getDataQuality()) {
            case "HIGH" -> value;
            case "MEDIUM" -> Math.min(value, 0.7);
            default -> Math.min(value, 0.55);
        };
    }

    private Map<String, Double> limitDelta(Map<String, Double> candidate,
                                           Map<String, Double> current, double maxDelta) {
        double limit = Math.max(0.001, Math.min(0.2, maxDelta));
        double[] deltas = new double[WEIGHT_KEYS.size()];
        for (int i = 0; i < WEIGHT_KEYS.size(); i++) {
            String key = WEIGHT_KEYS.get(i);
            double base = current.getOrDefault(key, 0.25);
            double value = candidate.getOrDefault(key, base);
            deltas[i] = Math.max(-limit, Math.min(limit, value - base));
        }
        double sum = Arrays.stream(deltas).sum();
        if (Math.abs(sum) > 1e-9) {
            double low = -1.0;
            double high = 1.0;
            for (int iteration = 0; iteration < 80; iteration++) {
                double mid = (low + high) / 2;
                double shifted = 0;
                for (double delta : deltas) {
                    shifted += Math.max(-limit, Math.min(limit, delta + mid));
                }
                if (shifted > 0) {
                    high = mid;
                } else {
                    low = mid;
                }
            }
            double shift = (low + high) / 2;
            for (int i = 0; i < deltas.length; i++) {
                deltas[i] = Math.max(-limit, Math.min(limit, deltas[i] + shift));
            }
        }
        Map<String, Double> values = new LinkedHashMap<>();
        for (int i = 0; i < WEIGHT_KEYS.size(); i++) {
            String key = WEIGHT_KEYS.get(i);
            double value = current.getOrDefault(key, 0.25) + deltas[i];
            values.put(key, Math.max(0, Math.min(1, value)));
        }
        return normalize(values, current);
    }

    private RecommendationSceneWeightVO findScene(List<RecommendationSceneWeightVO> scenes, String scene) {
        return scenes.stream()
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

    private Map<String, Double> readWeights(JsonNode node) {
        Map<String, Double> weights = new LinkedHashMap<>();
        for (String key : WEIGHT_KEYS) {
            weights.put(key, node.path(key).asDouble(0));
        }
        return weights;
    }

    private Map<String, Double> normalize(Map<String, Double> candidate, Map<String, Double> fallback) {
        Map<String, Double> values = sanitize(candidate, fallback);
        double sum = values.values().stream().mapToDouble(Double::doubleValue).sum();
        if (sum <= 0) {
            Map<String, Double> fallbackValues = sanitize(fallback, Map.of());
            double fallbackSum = fallbackValues.values().stream()
                    .mapToDouble(Double::doubleValue).sum();
            if (fallbackSum > 0) {
                values = fallbackValues;
                sum = fallbackSum;
            } else {
                values = sanitize(Map.of(), Map.of());
                sum = values.values().stream().mapToDouble(Double::doubleValue).sum();
            }
        }

        int totalUnits = 1000;
        int[] units = new int[WEIGHT_KEYS.size()];
        double[] remainders = new double[WEIGHT_KEYS.size()];
        int assigned = 0;
        for (int i = 0; i < WEIGHT_KEYS.size(); i++) {
            double exact = values.get(WEIGHT_KEYS.get(i)) / sum * totalUnits;
            units[i] = (int) Math.floor(exact);
            remainders[i] = exact - units[i];
            assigned += units[i];
        }
        int remaining = totalUnits - assigned;
        List<Integer> order = new ArrayList<>();
        for (int i = 0; i < WEIGHT_KEYS.size(); i++) {
            order.add(i);
        }
        order.sort((left, right) -> {
            int comparison = Double.compare(remainders[right], remainders[left]);
            return comparison != 0 ? comparison : Integer.compare(left, right);
        });
        for (int i = 0; i < remaining; i++) {
            units[order.get(i % order.size())]++;
        }

        Map<String, Double> normalized = new LinkedHashMap<>();
        for (int i = 0; i < WEIGHT_KEYS.size(); i++) {
            normalized.put(WEIGHT_KEYS.get(i), BigDecimal.valueOf(units[i]).movePointLeft(3).doubleValue());
        }
        return normalized;
    }

    private Map<String, Double> sanitize(Map<String, Double> candidate, Map<String, Double> fallback) {
        Map<String, Double> values = new LinkedHashMap<>();
        for (String key : WEIGHT_KEYS) {
            Double raw = candidate == null ? null : candidate.get(key);
            if (raw == null) {
                raw = fallback == null ? null : fallback.get(key);
            }
            double value = raw == null ? 0.25 : raw;
            if (!Double.isFinite(value)) {
                value = 0.25;
            }
            values.put(key, Math.max(0, Math.min(1, value)));
        }
        return values;
    }

    private void logMerchant(String scene, String status, boolean degraded, String degradedStage,
                             String fallbackReason, long startedAt, Map<String, Object> requestBody,
                             JsonNode response) {
        AuthUser user = SecurityUtils.currentUserOrNull();
        AiCallLog callLog = new AiCallLog();
        callLog.setRequestId(UUID.randomUUID().toString());
        callLog.setUserId(user == null ? null : user.getId());
        callLog.setUserRole(user == null ? null : user.getRole().name());
        callLog.setScene(scene);
        callLog.setModel(response == null
                ? properties.getAi().getChatModel()
                : response.path("model").asText(properties.getAi().getChatModel()));
        callLog.setStatus(status);
        callLog.setDegraded(degraded);
        callLog.setDegradedStage(degradedStage);
        callLog.setFallbackReason(fallbackReason);
        callLog.setLatencyMs((int) (System.currentTimeMillis() - startedAt));
        int promptTokens = response == null ? 0 : response.path("promptTokens").asInt(0);
        int completionTokens = response == null ? 0 : response.path("completionTokens").asInt(0);
        callLog.setPromptTokens(promptTokens);
        callLog.setCompletionTokens(completionTokens);
        callLog.setTotalTokens(promptTokens + completionTokens);
        if (response != null && response.has("llmCalls")) {
            callLog.setLlmCalls(response.path("llmCalls").asInt(0));
        } else {
            callLog.setLlmCalls(response != null && !"fallback".equals(response.path("model").asText()) ? 1 : 0);
        }
        callLog.setEstimatedCost(response == null || !response.hasNonNull("estimatedCost")
                ? BigDecimal.ZERO
                : response.path("estimatedCost").decimalValue());
        callLog.setRequestChars(requestBody == null ? 0 : requestBody.toString().length());
        callLog.setResponseChars(response == null ? 0 : response.toString().length());
        callLog.setCreatedAt(LocalDateTime.now());
        callLogService.save(callLog);
    }

    private static List<String> textList(JsonNode node) {
        List<String> values = new ArrayList<>();
        if (node != null && node.isArray()) {
            node.forEach(item -> {
                String text = item.asText("");
                if (!text.isBlank()) {
                    values.add(text);
                }
            });
        }
        return values;
    }

    private static String firstText(String primary, String fallback) {
        return StringUtils.hasText(primary) ? primary.trim() : nullSafe(fallback);
    }

    private static String nullSafe(String value) {
        return value == null ? "" : value;
    }

}
