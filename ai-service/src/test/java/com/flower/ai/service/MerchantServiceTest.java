package com.flower.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.ai.client.DeepSeekClient;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class MerchantServiceTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void fallbackAdviceAlwaysReturnsNonNegativeWeightsSummingToOne() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        when(client.available()).thenReturn(false);
        MerchantService service = new MerchantService(client, objectMapper);

        Map<String, Object> result = service.recommendationAdvice(new MerchantService.AdviceRequest(
                "home", "首页",
                Map.of("content", 0.0, "popularity", 0.0, "festival", 0.0, "rating", 0.0),
                30, Map.of()));

        Map<String, Double> weights = weights(result);
        assertThat(weights.values()).allSatisfy(value -> assertThat(value).isBetween(0.0, 1.0));
        assertThat(weights.values().stream().mapToDouble(Double::doubleValue).sum())
                .isCloseTo(1.0, within(1e-9));
        assertThat(result.get("degraded")).isEqualTo(true);
    }

    @Test
    void fallbackAdviceNormalizesSkewedWeights() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        when(client.available()).thenReturn(false);
        MerchantService service = new MerchantService(client, objectMapper);

        Map<String, Object> result = service.recommendationAdvice(new MerchantService.AdviceRequest(
                "home", "首页",
                Map.of("content", 0.7, "popularity", 0.7, "festival", 0.7, "rating", 0.7),
                30, Map.of()));

        Map<String, Double> weights = weights(result);
        assertThat(weights.get("content")).isGreaterThan(weights.get("popularity"));
        assertThat(weights.values().stream().mapToDouble(Double::doubleValue).sum())
                .isCloseTo(1.0, within(1e-9));
    }

    @Test
    void fallbackAdviceIncludesDataEvidenceAndAdjustsRatingForLowReviews() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        when(client.available()).thenReturn(false);
        MerchantService service = new MerchantService(client, objectMapper);

        Map<String, Object> signals = Map.of(
                "days", 30,
                "dataQuality", "MEDIUM",
                "business", Map.of(
                        "orderCount", 12,
                        "paidOrderCount", 9,
                        "gmv", 1280.5,
                        "topProducts", List.of(Map.of("productId", 1, "amount", 800.0))),
                "engagement", Map.of(
                        "views", 120,
                        "clicks", 40,
                        "clickViewRate", 0.3333,
                        "reviewsCreated", 0,
                        "averageRating", 0),
                "exposure", Map.of(
                        "requests", 20,
                        "distinctProducts", 5,
                        "coverage", 0.25,
                        "festivalMix", Map.of("情人节", 10)));

        Map<String, Object> result = service.recommendationAdvice(new MerchantService.AdviceRequest(
                "home", "首页",
                Map.of("content", 0.3, "popularity", 0.23, "festival", 0.33, "rating", 0.14),
                30, signals));

        Map<String, Double> weights = weights(result);
        assertThat(weights.get("content")).isGreaterThan(0.3);
        assertThat(weights.get("festival")).isGreaterThan(0.33);
        assertThat(weights.get("rating")).isLessThan(0.14);
        @SuppressWarnings("unchecked")
        List<String> evidence = (List<String>) result.get("evidence");
        assertThat(evidence).anyMatch(item -> item.contains("订单 12 笔"));
        assertThat(evidence).anyMatch(item -> item.contains("点击率 33.3%"));
        assertThat(evidence).anyMatch(item -> item.contains("成交额 ¥1280.50"));
        assertThat(evidence).anyMatch(item -> item.contains("推荐日志 20 次"));
        assertThat(evidence).noneMatch(item ->
                item.matches(".*(GMV|CTR|P95|Precision@10|Recommendation|推荐曝光).*"));
        @SuppressWarnings("unchecked")
        List<String> guardrails = (List<String>) result.get("guardrails");
        assertThat(guardrails).noneMatch(item ->
                item.matches(".*(P95|CTR|GMV|Precision@10).*"));
    }

    @SuppressWarnings("unchecked")
    private Map<String, Double> weights(Map<String, Object> result) {
        return (Map<String, Double>) result.get("suggestedWeights");
    }
}
