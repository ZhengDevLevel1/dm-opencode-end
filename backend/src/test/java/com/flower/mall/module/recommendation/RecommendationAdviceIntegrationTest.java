package com.flower.mall.module.recommendation;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.module.ai.service.AiClient;
import com.flower.mall.module.recommendation.dto.RecommendationAdviceMetricsVO;
import com.flower.mall.module.recommendation.service.RecommendationAdviceMetricsService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "app.ai.enabled=true",
        "app.ai.merchant-enabled=true"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class RecommendationAdviceIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private RecommendationAdviceMetricsService metricsService;

    @MockBean
    private AiClient aiClient;

    @Test
    void metricsAggregateSceneExposureAndFallbackSource() {
        jdbcTemplate.update("DELETE FROM recommendation_log");
        insertHomeLog(3, 0, "1,2",
                "[{\"productId\":1,\"content\":0.8000,\"popularity\":0.2000,"
                        + "\"festivalSeason\":0.4000,\"rating\":0.6000}]");
        insertHomeLog(3, 1, "2,3",
                "[{\"productId\":2,\"content\":0.6000,\"popularity\":0.3000,"
                        + "\"festivalSeason\":0.2000,\"rating\":0.4000}]");
        jdbcTemplate.update("""
                INSERT INTO customer_activity_event (user_id, event_type, product_id, created_at) VALUES
                (3, 'VIEW_PRODUCT', 1, CURRENT_TIMESTAMP),
                (3, 'VIEW_PRODUCT', 2, CURRENT_TIMESTAMP),
                (4, 'CLICK_PRODUCT', 1, CURRENT_TIMESTAMP)
                """);

        RecommendationAdviceMetricsVO home = metricsService.build("home", 30);
        assertThat(home.getDataQuality()).isEqualTo("LOW");
        assertThat(home.getCurrentWeights()).containsEntry("content", 0.3);
        assertThat(home.getBusiness().getOrderCount()).isGreaterThanOrEqualTo(3);
        assertThat(home.getEngagement().getViews()).isEqualTo(2);
        assertThat(home.getEngagement().getClicks()).isEqualTo(1);
        assertThat(home.getEngagement().getClickViewRate()).isEqualTo(0.5);
        assertThat(home.getEngagement().getTopViewedProducts()).isNotEmpty();
        assertThat(home.getEngagement().getTopViewedProducts().get(0).getProductId()).isEqualTo(1L);
        assertThat(home.getExposure().getSource()).isEqualTo("SCENE");
        assertThat(home.getExposure().getRequests()).isEqualTo(2);
        assertThat(home.getExposure().getDistinctUsers()).isEqualTo(1);
        assertThat(home.getExposure().getColdStartRatio()).isEqualTo(0.5);
        assertThat(home.getExposure().getSeasonMix()).containsEntry("SPRING", 2L);
        assertThat(home.getExposure().getAverageFactorScores().get("content")).isEqualTo(0.7);
        assertThat(home.getExposure().getAverageFactorScores().get("festival")).isEqualTo(0.3);
        assertThat(home.getExposure().getTopProducts()).extracting(RecommendationAdviceMetricsVO.ProductSignal::getProductId)
                .containsExactly(2L, 1L, 3L);

        RecommendationAdviceMetricsVO catalog = metricsService.build("catalog", 30);
        assertThat(catalog.getExposure().getSource()).isEqualTo("ALL_SCENES");
        assertThat(catalog.getDataNotes())
                .noneMatch(note -> note.contains("推荐排序"))
                .anyMatch(note -> note.contains("全部场景日志"));
    }

    @Test
    void catalogMetricsUseProductListLogs() throws Exception {
        jdbcTemplate.update("DELETE FROM recommendation_log");

        mockMvc.perform(get("/api/public/products")
                        .param("page", "1")
                        .param("size", "5"))
                .andExpect(status().isOk());

        RecommendationAdviceMetricsVO catalog = metricsService.build("catalog", 30);
        assertThat(catalog.getExposure().getSource()).isEqualTo("SCENE");
        assertThat(catalog.getExposure().getRequests()).isEqualTo(1);
        assertThat(catalog.getExposure().getDistinctProducts()).isEqualTo(5);
        assertThat(catalog.getDataNotes()).noneMatch(note -> note.contains("推荐排序"));
    }

    @Test
    void metricsReportUnavailableExposureWithoutRecommendationLogs() {
        jdbcTemplate.update("DELETE FROM recommendation_log");

        RecommendationAdviceMetricsVO empty = metricsService.build("home", 30);
        assertThat(empty.getExposure().getSource()).isEqualTo("NONE");
        assertThat(empty.getExposure().getRequests()).isZero();
        assertThat(empty.getDataNotes()).anyMatch(note -> note.contains("覆盖指标暂不可用"));
    }

    @Test
    void adviceHistoryFiltersBySceneAndDateAndCanBeCleared() throws Exception {
        jdbcTemplate.update("DELETE FROM recommendation_advice_log");
        insertAdviceLog("home", "2026-01-10 09:00:00");
        long catalogId = insertAdviceLog("catalog", "2026-01-15 12:00:00");
        long homeId = insertAdviceLog("home", "2026-01-19 23:59:59");
        String token = login("admin", "admin123");

        mockMvc.perform(get("/api/admin/ai/recommendation-advice/history")
                        .header("Authorization", "Bearer " + token)
                        .param("start", "2026-01-15")
                        .param("end", "2026-01-19")
                        .param("scene", "home")
                        .param("page", "1")
                        .param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.records[0].id").value(homeId));

        mockMvc.perform(get("/api/admin/ai/recommendation-advice/history")
                        .header("Authorization", "Bearer " + token)
                        .param("start", "2026-01-15")
                        .param("end", "2026-01-19")
                        .param("page", "1")
                        .param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.pages").value(2))
                .andExpect(jsonPath("$.data.records[0].id").value(homeId));

        mockMvc.perform(get("/api/admin/ai/recommendation-advice/history")
                        .header("Authorization", "Bearer " + token)
                        .param("scene", "catalog"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.records[0].id").value(catalogId));

        mockMvc.perform(get("/api/admin/ai/recommendation-advice/history")
                        .header("Authorization", "Bearer " + token)
                        .param("start", "2026-01-20")
                        .param("end", "2026-01-10"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(delete("/api/admin/ai/recommendation-advice/history")
                        .header("Authorization", "Bearer " + token)
                        .param("start", "2026-01-15")
                        .param("end", "2026-01-19")
                        .param("scene", "home"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(1));

        mockMvc.perform(get("/api/admin/ai/recommendation-advice/history")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2));

        mockMvc.perform(delete("/api/admin/ai/recommendation-advice/history")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(2));

        mockMvc.perform(get("/api/admin/ai/recommendation-advice/history")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(0));
    }

    @Test
    void aiAdviceIncludesSignalsClampsDeltaAndPersistsHistory() throws Exception {
        jdbcTemplate.update("DELETE FROM recommendation_log");
        long earlierHomeId = insertAdviceLog("home", "2026-01-10 09:00:00");
        long catalogId = insertAdviceLog("catalog", "2026-01-11 09:00:00");
        jdbcTemplate.update("""
                UPDATE recommendation_advice_log
                SET applied = 1, applied_at = CURRENT_TIMESTAMP, applied_by = 1
                WHERE id IN (?, ?)
                """, earlierHomeId, catalogId);
        insertHomeLog(3, 0, "1,2",
                "[{\"productId\":1,\"content\":0.8000,\"popularity\":0.2000,"
                        + "\"festivalSeason\":0.4000,\"rating\":0.6000}]");
        when(aiClient.post(anyString(), any(Object.class), anyInt())).thenReturn(objectMapper.readTree("""
                {
                  "suggestedWeights": {"content": 0.9, "popularity": 0.05, "festival": 0.03, "rating": 0.02},
                  "reason": "GMV845 表现稳定但 CTR 偏低，建议小幅上调内容权重。",
                  "confidence": 0.82,
                  "guardrails": ["单因子调整不超过 0.03，关注 P95 延迟"],
                  "evidence": ["窗口内推荐请求 1 次", "GMV845 / CTR50.0%"],
                  "degraded": false
                }
                """));

        String token = login("admin", "admin123");
        MvcResult generated = mockMvc.perform(post("/api/admin/ai/recommendation-advice")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"scene":"home","days":30}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.scene").value("home"))
                .andExpect(jsonPath("$.data.dataQuality").value("LOW"))
                .andExpect(jsonPath("$.data.adviceId").isNumber())
                .andExpect(jsonPath("$.data.evidence.length()").value(2))
                .andExpect(jsonPath("$.data.guardrails.length()").value(1))
                .andExpect(jsonPath("$.data.signals.exposure.source").value("SCENE"))
                .andExpect(jsonPath("$.data.signals.exposure.requests").value(1))
                .andExpect(jsonPath("$.data.signals.business.orderCount").isNumber())
                .andExpect(jsonPath("$.data.degraded").value(false))
                .andReturn();

        JsonNode advice = objectMapper.readTree(
                        generated.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data");
        assertThat(advice.path("reason").asText())
                .contains("成交额")
                .contains("点击率")
                .doesNotContain("GMV")
                .doesNotContain("CTR");
        assertThat(advice.path("guardrails").get(0).asText())
                .contains("95 分位")
                .doesNotContain("P95");
        assertThat(advice.path("evidence").get(1).asText())
                .contains("成交额")
                .contains("点击率")
                .doesNotContain("GMV")
                .doesNotContain("CTR");
        long adviceId = advice.path("adviceId").asLong();
        JsonNode suggested = advice.path("suggestedWeights");
        double content = suggested.path("content").asDouble();
        double total = 0;
        for (String key : new String[]{"content", "popularity", "festival", "rating"}) {
            total += suggested.path(key).asDouble();
        }
        assertThat(content).isBetween(0.329, 0.331);
        assertThat(total).isCloseTo(1.0, org.assertj.core.data.Offset.offset(0.001));

        ArgumentCaptor<Object> bodyCaptor = ArgumentCaptor.forClass(Object.class);
        verify(aiClient).post(eq("/internal/ai/recommendation-advice"), bodyCaptor.capture(), anyInt());
        @SuppressWarnings("unchecked")
        Map<String, Object> requestBody = (Map<String, Object>) bodyCaptor.getValue();
        assertThat(requestBody.get("dataQuality")).isEqualTo("LOW");
        assertThat(requestBody.get("signals")).isInstanceOf(Map.class);
        @SuppressWarnings("unchecked")
        Map<String, Object> promptSignals = (Map<String, Object>) requestBody.get("signals");
        assertThat(promptSignals).containsEntry("scene", "home");
        @SuppressWarnings("unchecked")
        Map<String, Object> promptBusiness = (Map<String, Object>) promptSignals.get("business");
        assertThat(promptBusiness)
                .containsKeys("orderCount", "paidOrderCount", "gmv", "avgOrderValue", "pendingFulfillment")
                .doesNotContainKeys("salesTrend", "categorySales", "orderStatus", "topProducts");
        @SuppressWarnings("unchecked")
        Map<String, Object> promptEngagement =
                (Map<String, Object>) promptSignals.get("engagement");
        assertThat(promptEngagement)
                .containsKeys("activeUsers", "views", "clicks", "clickViewRate")
                .doesNotContainKeys("topViewedProducts", "topClickedProducts");
        @SuppressWarnings("unchecked")
        Map<String, Object> promptExposure = (Map<String, Object>) promptSignals.get("exposure");
        assertThat(promptExposure)
                .containsKeys("source", "requests", "coverage", "averageFactorScores")
                .doesNotContainKeys("topProducts");

        mockMvc.perform(get("/api/admin/ai/recommendation-advice/history")
                        .header("Authorization", "Bearer " + token)
                        .param("scene", "home"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records[0].id").value(adviceId))
                .andExpect(jsonPath("$.data.records[0].scene").value("home"))
                .andExpect(jsonPath("$.data.records[0].dataQuality").value("LOW"))
                .andExpect(jsonPath("$.data.records[0].status").value("SUCCESS"))
                .andExpect(jsonPath("$.data.records[0].applied").value(false))
                .andExpect(jsonPath("$.data.records[0].evidence.length()").value(2));

        String applyBody = """
                {"scene":"home","adviceId":%d,
                 "weights":{"content":%.4f,"popularity":%.4f,"festival":%.4f,"rating":%.4f}}
                """.formatted(adviceId,
                suggested.path("content").asDouble(),
                suggested.path("popularity").asDouble(),
                suggested.path("festival").asDouble(),
                suggested.path("rating").asDouble());
        mockMvc.perform(post("/api/admin/ai/recommendation-advice/apply")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(applyBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(4))
                .andExpect(jsonPath("$.data[0].scene").value("home"));

        mockMvc.perform(get("/api/admin/ai/recommendation-advice/history")
                        .header("Authorization", "Bearer " + token)
                        .param("scene", "home"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records[0].applied").value(true))
                .andExpect(jsonPath("$.data.records[0].appliedBy").value(1))
                .andExpect(jsonPath("$.data.records[1].id").value(earlierHomeId))
                .andExpect(jsonPath("$.data.records[1].applied").value(false));

        Integer stale = jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM recommendation_advice_log
                WHERE id = ? AND applied = 0 AND applied_at IS NULL AND applied_by IS NULL
                """, Integer.class, earlierHomeId);
        assertThat(stale).isEqualTo(1);

        mockMvc.perform(get("/api/admin/ai/recommendation-advice/history")
                        .header("Authorization", "Bearer " + token)
                        .param("scene", "catalog"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records[0].id").value(catalogId))
                .andExpect(jsonPath("$.data.records[0].applied").value(true));
    }

    @Test
    void aiAdviceRejectsRawParameterDumpAndReturnsReadableChinese() throws Exception {
        jdbcTemplate.update("DELETE FROM recommendation_log");
        when(aiClient.post(anyString(), any(Object.class), anyInt())).thenReturn(objectMapper.readTree("""
                {
                  "suggestedWeights": {"content": 0.4, "popularity": 0.2, "festival": 0.2, "rating": 0.2},
                  "reason": "曝光仅1次请求，1个用户且coldStartRatio=1.0，popularity均值0.8338易过拟合。",
                  "confidence": 0.8,
                  "guardrails": ["保持观察 7 天"],
                  "evidence": [
                    "exposure.requests=1, distinctUsers=1, coldStartRatio=1.0",
                    "business.orderCount=5, paidOrderCount=3, gmv=845.0",
                    "evaluation.hitRate=1.0, precisionAt10=0.52, recallAt10=0.9229",
                    "exposure.festivalMix={}, activeUsers=1, distinctProducts=9/15, averageFactorScores.content=0.5"
                  ],
                  "degraded": false
                }
                """));
        String token = login("admin", "admin123");
        MvcResult generated = mockMvc.perform(post("/api/admin/ai/recommendation-advice")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"scene":"home","days":30}
                                """))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode advice = objectMapper.readTree(
                        generated.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data");
        assertThat(advice.path("reason").asText())
                .contains("订单")
                .doesNotContain("曝光")
                .doesNotContain("coldStartRatio");
        List<String> evidence = objectMapper.convertValue(advice.path("evidence"),
                objectMapper.getTypeFactory().constructCollectionType(List.class, String.class));
        assertThat(evidence).isNotEmpty();
        assertThat(evidence).allMatch(item -> !item.contains("="));
        assertThat(evidence).noneMatch(item -> item.contains("coldStartRatio")
                || item.contains("exposure.")
                || item.contains("business.")
                || item.contains("festivalMix")
                || item.contains("activeUsers")
                || item.contains("distinctProducts")
                || item.contains("averageFactorScores"));
    }

    private long insertAdviceLog(String scene, String createdAt) {
        String reason = "历史建议-" + scene + "-" + createdAt;
        jdbcTemplate.update("""
                INSERT INTO recommendation_advice_log
                (scene, days, current_weights_json, suggested_weights_json, signals_json,
                 reason, confidence, status, created_at, applied)
                VALUES (?, 30,
                        '{"content":0.4,"popularity":0.2,"festival":0.2,"rating":0.2}',
                        '{"content":0.5,"popularity":0.2,"festival":0.2,"rating":0.1}',
                        '{"dataQuality":"MEDIUM"}', ?, 0.8, 'SUCCESS', ?, 0)
                """, scene, reason, Timestamp.valueOf(createdAt));
        return jdbcTemplate.queryForObject(
                "SELECT id FROM recommendation_advice_log WHERE reason = ?",
                Long.class, reason);
    }

    private void insertHomeLog(long userId, int coldStart, String productIds, String detailJson) {
        jdbcTemplate.update("""
                INSERT INTO recommendation_log
                (user_id, scene, festival, season, cold_start, weights_json, product_ids, detail_json, created_at)
                VALUES (?, 'home', ?, 'SPRING', ?, '{}', ?, ?, CURRENT_TIMESTAMP)
                """, userId, "母亲节", coldStart, productIds, detailJson);
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/common/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","password":"%s"}
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(
                result.getResponse().getContentAsString(StandardCharsets.UTF_8));
        return root.path("data").path("token").asText();
    }
}
