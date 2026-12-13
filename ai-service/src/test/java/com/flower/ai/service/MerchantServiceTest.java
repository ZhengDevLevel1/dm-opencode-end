package com.flower.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.ai.client.DeepSeekClient;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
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

    @Test
    void oversizedSignalsAreCompactedWithoutTruncatingJson() throws Exception {
        MerchantService service = new MerchantService(mock(DeepSeekClient.class), objectMapper);
        Map<String, Object> signals = new LinkedHashMap<>();
        signals.put("scene", "home");
        signals.put("dataNotes", List.of("x".repeat(7000)));
        signals.put("business", Map.of(
                "orderCount", 1,
                "salesTrend", List.of(Map.of("date", "2026-01-01", "amount", 100)),
                "topProducts", List.of(Map.of("productId", 1))));
        signals.put("engagement", Map.of(
                "views", 10,
                "topViewedProducts", List.of(Map.of("productId", 1))));
        signals.put("exposure", Map.of(
                "requests", 5,
                "topProducts", List.of(Map.of("productId", 1))));

        String json = service.compactSignalsJson(signals);
        JsonNode node = objectMapper.readTree(json);

        assertThat(json.length()).isLessThan(6000);
        assertThat(node.path("scene").asText()).isEqualTo("home");
        assertThat(node.has("dataNotes")).isFalse();
        assertThat(node.path("business").has("salesTrend")).isFalse();
        assertThat(node.path("business").has("topProducts")).isFalse();
        assertThat(node.path("engagement").has("topViewedProducts")).isFalse();
        assertThat(node.path("exposure").has("topProducts")).isFalse();
    }

    @Test
    void retriesOnceWhenFirstResponseIsInvalidAndMergesUsage() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        when(client.available()).thenReturn(true);
        when(client.complete(anyList(), anyDouble(), anyInt()))
                .thenReturn(new DeepSeekClient.Completion("not json", 10, 4, "deepseek-chat"))
                .thenReturn(new DeepSeekClient.Completion("""
                        {"suggestedWeights":{"content":0.45,"popularity":0.2,"festival":0.2,"rating":0.15},
                         "reason":"内容匹配仍有提升空间","confidence":0.7,
                         "guardrails":["观察 3-7 天"],"evidence":["点击率 30%"]}
                        """, 20, 8, "deepseek-chat"));
        MerchantService service = new MerchantService(client, objectMapper);

        Map<String, Object> result = service.recommendationAdvice(new MerchantService.AdviceRequest(
                "home", "首页",
                Map.of("content", 0.4, "popularity", 0.3, "festival", 0.2, "rating", 0.1),
                30, Map.of()));

        assertThat(result.get("degraded")).isEqualTo(false);
        assertThat(result.get("llmCalls")).isEqualTo(2);
        assertThat(result.get("promptTokens")).isEqualTo(30);
        assertThat(result.get("completionTokens")).isEqualTo(12);
        assertThat(result.get("reason")).isEqualTo("内容匹配仍有提升空间");
        verify(client, times(2)).complete(anyList(), anyDouble(), eq(3000));
    }

    @Test
    void parsesMarkdownJsonWithTrailingText() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        when(client.available()).thenReturn(true);
        when(client.complete(anyList(), anyDouble(), anyInt()))
                .thenReturn(new DeepSeekClient.Completion("""
                        ```json
                        {"suggestedWeights":{"content":0.42,"popularity":0.28,"festival":0.2,"rating":0.1},
                         "reason":"内容权重保持稳定","confidence":0.6,
                         "guardrails":["观察 3-7 天"],"evidence":["点击率 30%"]}
                        ```
                        补充说明 } 不应影响解析
                        """, 12, 7, "deepseek-chat"));
        MerchantService service = new MerchantService(client, objectMapper);

        Map<String, Object> result = service.recommendationAdvice(new MerchantService.AdviceRequest(
                "home", "首页",
                Map.of("content", 0.4, "popularity", 0.3, "festival", 0.2, "rating", 0.1),
                30, Map.of()));

        assertThat(result.get("degraded")).isEqualTo(false);
        assertThat(result.get("llmCalls")).isEqualTo(1);
        assertThat(result.get("reason")).isEqualTo("内容权重保持稳定");
    }

    @Test
    void persistentInvalidJsonFallsBackWithTruncationReasonAndUsage() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        when(client.available()).thenReturn(true);
        when(client.complete(anyList(), anyDouble(), anyInt()))
                .thenReturn(new DeepSeekClient.Completion(
                        "{\"suggestedWeights\":", 11, 9, "deepseek-chat",
                        0, 11, BigDecimal.ZERO, "length"))
                .thenReturn(new DeepSeekClient.Completion(
                        "still not json", 13, 6, "deepseek-chat",
                        0, 13, BigDecimal.ZERO, "length"));
        MerchantService service = new MerchantService(client, objectMapper);

        Map<String, Object> result = service.recommendationAdvice(new MerchantService.AdviceRequest(
                "home", "首页",
                Map.of("content", 0.4, "popularity", 0.3, "festival", 0.2, "rating", 0.1),
                30, Map.of()));

        assertThat(result.get("degraded")).isEqualTo(true);
        assertThat(result.get("fallbackReason")).isEqualTo("AI 输出被截断");
        assertThat((String) result.get("reason")).doesNotContain("服务暂不可用");
        assertThat(result.get("promptTokens")).isEqualTo(24);
        assertThat(result.get("completionTokens")).isEqualTo(15);
        assertThat(result.get("llmCalls")).isEqualTo(2);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Double> weights(Map<String, Object> result) {
        return (Map<String, Double>) result.get("suggestedWeights");
    }
}
