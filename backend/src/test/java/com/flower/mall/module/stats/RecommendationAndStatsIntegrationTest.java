package com.flower.mall.module.stats;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class RecommendationAndStatsIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void publicRecommendationReturnsColdStartExplanations() throws Exception {
        mockMvc.perform(get("/api/public/recommendations")
                        .param("limit", "5")
                        .param("festival", "母亲节")
                        .param("season", "SPRING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.coldStart").value(true))
                .andExpect(jsonPath("$.data.strategy").value("CONTENT_TFIDF_MULTI_FACTOR"))
                .andExpect(jsonPath("$.data.season").value("SPRING"))
                .andExpect(jsonPath("$.data.items.length()").value(5))
                .andExpect(jsonPath("$.data.items[0].reason").isNotEmpty())
                .andExpect(jsonPath("$.data.items[0].score").isNumber())
                .andExpect(jsonPath("$.data.scene").value("home"))
                .andExpect(jsonPath("$.data.sceneLabel").value("首页推荐"))
                .andExpect(jsonPath("$.data.mode").value("CONTEXT_COLD_START"))
                .andExpect(jsonPath("$.data.weights.contentWeight").value(0.300));
    }

    @Test
    void sceneRecommendationsUseSceneWeightsAndSeedSimilarity() throws Exception {
        mockMvc.perform(get("/api/public/recommendations")
                        .param("limit", "5")
                        .param("scene", "recommendations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.scene").value("recommendations"))
                .andExpect(jsonPath("$.data.sceneLabel").value("智能推荐"))
                .andExpect(jsonPath("$.data.weights.contentWeight").value(0.460));

        mockMvc.perform(get("/api/public/recommendations")
                        .param("limit", "5")
                        .param("scene", "catalog"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.scene").value("catalog"))
                .andExpect(jsonPath("$.data.weights.contentWeight").value(0.250));

        MvcResult productResult = mockMvc.perform(get("/api/public/recommendations")
                        .param("limit", "6")
                        .param("scene", "product")
                        .param("productId", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.scene").value("product"))
                .andExpect(jsonPath("$.data.seedProductId").value(1))
                .andExpect(jsonPath("$.data.mode").value("SEED_SIMILAR"))
                .andExpect(jsonPath("$.data.weights.contentWeight").value(0.550))
                .andReturn();
        JsonNode productItems = objectMapper.readTree(
                        productResult.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").path("items");
        assertThat(productItems).hasSize(6);
        assertThat(productItems.findValuesAsText("productId")).doesNotContain("1");

        mockMvc.perform(get("/api/public/recommendations")
                        .param("scene", "product"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(7003));

        mockMvc.perform(get("/api/public/recommendations")
                        .param("scene", "unknown"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));
    }

    @Test
    void adminCanAdjustSceneWeightsAndDefaultCatalogSortMatchesCatalogRanking() throws Exception {
        String token = login("admin", "admin123");
        mockMvc.perform(get("/api/admin/recommendations/scene-weights")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(4));

        mockMvc.perform(put("/api/admin/recommendations/scene-weights")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"scenes":[{"scene":"home","contentWeight":0.32,
                                 "popularityWeight":0.22,"festivalWeight":0.32,"ratingWeight":0.14}]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(4));

        mockMvc.perform(get("/api/public/recommendations")
                        .param("scene", "home")
                        .param("limit", "3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.weights.contentWeight").value(0.320));

        mockMvc.perform(get("/api/admin/recommendations/evaluation")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.scenes[0].scene").value("home"))
                .andExpect(jsonPath("$.data.scenes[0].weights.contentWeight").value(0.320));

        mockMvc.perform(put("/api/admin/recommendations/scene-weights")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"scenes":[{"scene":"home","contentWeight":0.5,
                                 "popularityWeight":0.5,"festivalWeight":0.5,"ratingWeight":0.5}]}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(7001));

        MvcResult productsResult = mockMvc.perform(get("/api/public/products")
                        .param("page", "1")
                        .param("size", "5"))
                .andExpect(status().isOk())
                .andReturn();
        MvcResult recommendationsResult = mockMvc.perform(get("/api/public/recommendations")
                        .param("scene", "catalog")
                        .param("limit", "5"))
                .andExpect(status().isOk())
                .andReturn();
        java.util.List<JsonNode> productIds = objectMapper.readTree(
                        productsResult.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").path("records").findValues("id");
        java.util.List<JsonNode> recommendedIds = objectMapper.readTree(
                        recommendationsResult.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").path("items").findValues("productId");
        assertThat(productIds).hasSize(5);
        assertThat(recommendedIds).hasSize(5);
        for (int index = 0; index < 5; index++) {
            assertThat(productIds.get(index).asLong()).isEqualTo(recommendedIds.get(index).asLong());
        }
    }

    @Test
    void catalogDefaultSortLogsCurrentPageAndSkipsSearchOrExplicitSort() throws Exception {
        jdbcTemplate.update("DELETE FROM recommendation_log");

        MvcResult firstPage = mockMvc.perform(get("/api/public/products")
                        .param("page", "1")
                        .param("size", "5"))
                .andExpect(status().isOk())
                .andReturn();
        List<Long> firstIds = productIds(firstPage);
        assertThat(firstIds).hasSize(5);
        assertThat(latestLogScene()).isEqualTo("catalog");
        assertThat(latestLogUserId()).isNull();
        assertThat(latestLogProductIds()).isEqualTo(joinIds(firstIds));
        assertThat(detailProductIds()).containsExactlyElementsOf(firstIds);

        MvcResult secondPage = mockMvc.perform(get("/api/public/products")
                        .param("page", "2")
                        .param("size", "5"))
                .andExpect(status().isOk())
                .andReturn();
        List<Long> secondIds = productIds(secondPage);
        assertThat(secondIds).isNotEqualTo(firstIds);
        assertThat(latestLogProductIds()).isEqualTo(joinIds(secondIds));
        assertThat(detailProductIds()).containsExactlyElementsOf(secondIds);

        MvcResult categoryPage = mockMvc.perform(get("/api/public/products")
                        .param("category", "玫瑰")
                        .param("size", "2"))
                .andExpect(status().isOk())
                .andReturn();
        List<Long> categoryIds = productIds(categoryPage);
        assertThat(categoryIds).hasSize(2);
        assertThat(latestLogScene()).isEqualTo("catalog");
        assertThat(latestLogProductIds()).isEqualTo(joinIds(categoryIds));

        int before = countRecommendationLogs();
        mockMvc.perform(get("/api/public/products").param("keyword", "玫瑰"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/public/products").param("sort", "price_asc"))
                .andExpect(status().isOk());
        assertThat(countRecommendationLogs()).isEqualTo(before);

        String token = login("customer", "customer123");
        mockMvc.perform(get("/api/public/products")
                        .param("page", "1")
                        .param("size", "3")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
        assertThat(latestLogUserId()).isEqualTo(3L);
    }

    @Test
    void updatingSceneWeightsRefreshesUpdatedAt() throws Exception {
        String token = login("admin", "admin123");
        jdbcTemplate.update(
                "UPDATE recommendation_scene_weight SET updated_at = ? WHERE scene = ?",
                Timestamp.valueOf("2000-01-01 00:00:00"), "home");

        mockMvc.perform(put("/api/admin/recommendations/scene-weights")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"scenes":[{"scene":"home","contentWeight":0.31,
                                 "popularityWeight":0.22,"festivalWeight":0.33,"ratingWeight":0.14}]}
                                """))
                .andExpect(status().isOk());

        MvcResult result = mockMvc.perform(get("/api/admin/recommendations/scene-weights")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode scenes = objectMapper.readTree(
                        result.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data");
        JsonNode home = null;
        for (JsonNode scene : scenes) {
            if ("home".equals(scene.path("scene").asText())) {
                home = scene;
                break;
            }
        }
        assertThat(home).isNotNull();
        assertThat(home.path("updatedAt").asText()).isNotBlank().doesNotStartWith("2000");
        assertThat(home.path("updatedByName").asText()).isEqualTo("系统管理员");
    }

    @Test
    void authenticatedRecommendationUsesBehaviorProfile() throws Exception {
        String token = login("customer", "customer123");
        mockMvc.perform(get("/api/public/recommendations")
                        .header("Authorization", "Bearer " + token)
                        .param("limit", "6")
                        .param("season", "SUMMER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.coldStart").value(false))
                .andExpect(jsonPath("$.data.items.length()").value(6))
                .andExpect(jsonPath("$.data.items[0].reason").isNotEmpty())
                .andExpect(jsonPath("$.data.items[0].category").value("玫瑰"));
    }

    @Test
    void productStatusChangeInvalidatesRecommendationCatalogCache() throws Exception {
        MvcResult warmResult = mockMvc.perform(get("/api/public/recommendations")
                        .param("limit", "50"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode warmItems = objectMapper.readTree(
                warmResult.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").path("items");
        assertThat(warmItems.findValuesAsText("productId")).contains("1");

        String token = login("admin", "admin123");
        mockMvc.perform(put("/api/admin/products/1/status")
                        .header("Authorization", "Bearer " + token)
                        .param("status", "OFF_SHELF"))
                .andExpect(status().isOk());

        MvcResult refreshedResult = mockMvc.perform(get("/api/public/recommendations")
                        .param("limit", "50"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode refreshedItems = objectMapper.readTree(
                refreshedResult.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").path("items");
        assertThat(refreshedItems.findValuesAsText("productId")).doesNotContain("1");
    }

    @Test
    void adminCanAdjustWeightsAndInvalidSumIsRejected() throws Exception {
        String token = login("admin", "admin123");
        mockMvc.perform(put("/api/admin/recommendations/weights")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"contentWeight":0.5,"popularityWeight":0.2,
                                 "festivalWeight":0.2,"ratingWeight":0.1}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.contentWeight").value(0.5))
                .andExpect(jsonPath("$.data.updatedByName").value("系统管理员"));

        mockMvc.perform(put("/api/admin/recommendations/weights")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"contentWeight":0.5,"popularityWeight":0.5,
                                 "festivalWeight":0.5,"ratingWeight":0.5}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(7001));

        mockMvc.perform(put("/api/admin/recommendations/weights")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"contentWeight":0.3335,"popularityWeight":0.3335,
                                 "festivalWeight":0.3335,"ratingWeight":0.0005}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(7001));

        mockMvc.perform(get("/api/admin/recommendations/weights")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.contentWeight").value(0.5));

        MvcResult evaluationResult = mockMvc.perform(get("/api/admin/recommendations/evaluation")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.scenes.length()").value(4))
                .andExpect(jsonPath("$.data.scenes[0].scene").value("home"))
                .andExpect(jsonPath("$.data.scenes[1].scene").value("catalog"))
                .andExpect(jsonPath("$.data.scenes[2].scene").value("recommendations"))
                .andExpect(jsonPath("$.data.scenes[3].scene").value("product"))
                .andExpect(jsonPath("$.data.scenes[0].personas.length()").value(5))
                .andExpect(jsonPath("$.data.scenes[0].personas[0].name").value("新用户冷启动"))
                .andExpect(jsonPath("$.data.scenes[0].personas[4].name").value("夏季时令偏好用户"))
                .andExpect(jsonPath("$.data.totalProducts").value(15))
                .andReturn();
        JsonNode evaluation = objectMapper.readTree(
                evaluationResult.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data");
        assertThat(evaluation.path("scenes")).hasSize(4);
        for (JsonNode scene : evaluation.path("scenes")) {
            assertThat(scene.path("cases").asInt()).isEqualTo(5);
            assertThat(scene.path("hitRate").asDouble()).isBetween(0.0, 1.0);
            assertThat(scene.path("precisionAt10").asDouble()).isBetween(0.0, 1.0);
            assertThat(scene.path("recallAt10").asDouble()).isBetween(0.0, 1.0);
            assertThat(scene.path("coverage").asDouble()).isBetween(0.0, 1.0);
            assertThat(scene.path("weights").path("contentWeight").asDouble()).isBetween(0.0, 1.0);
            assertThat(scene.path("personas")).hasSize(5);
            for (JsonNode persona : scene.path("personas")) {
                assertThat(persona.path("cases").asInt()).isEqualTo(1);
                assertThat(persona.path("hitRate").asDouble()).isBetween(0.0, 1.0);
                assertThat(persona.path("precisionAt10").asDouble()).isBetween(0.0, 1.0);
                assertThat(persona.path("recallAt10").asDouble()).isBetween(0.0, 1.0);
                assertThat(persona.path("relevantCount").asInt()).isGreaterThanOrEqualTo(0);
                JsonNode recommendedProducts = persona.path("recommendedProducts");
                assertThat(recommendedProducts).hasSize(persona.path("itemCount").asInt());
                int relevantProducts = 0;
                boolean seenIrrelevant = false;
                for (JsonNode product : recommendedProducts) {
                    assertThat(product.path("id").asLong()).isPositive();
                    assertThat(product.path("name").asText()).isNotBlank();
                    if (product.path("relevant").asBoolean()) {
                        assertThat(seenIrrelevant).isFalse();
                        relevantProducts++;
                    } else {
                        seenIrrelevant = true;
                    }
                }
                assertThat(relevantProducts).isEqualTo(persona.path("relevantCount").asInt());
            }
        }
        assertThat(evaluation.path("scenes").get(0).path("weights").path("contentWeight").asDouble())
                .isEqualTo(0.300);
        assertThat(evaluation.path("scenes").get(1).path("weights").path("contentWeight").asDouble())
                .isEqualTo(0.250);
        assertThat(evaluation.path("scenes").get(2).path("weights").path("contentWeight").asDouble())
                .isEqualTo(0.460);
        assertThat(evaluation.path("scenes").get(3).path("weights").path("contentWeight").asDouble())
                .isEqualTo(0.550);
        for (JsonNode persona : evaluation.path("scenes").get(3).path("personas")) {
            assertThat(persona.path("seedProductId").isNumber()).isTrue();
        }

        mockMvc.perform(get("/api/admin/recommendations/stats")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.onSaleProducts").value(15))
                .andExpect(jsonPath("$.data.totalRequests").isNumber());
    }

    @Test
    void recommendationStatsCoverageIgnoresOffShelfAndUnknownProducts() throws Exception {
        jdbcTemplate.update("""
                        INSERT INTO recommendation_log
                            (user_id, scene, festival, season, cold_start, weights_json, product_ids, detail_json)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """, 3, "home", "日常", "SPRING", 1, "{}",
                "15,900,901,902,903,904,905,906,907,908,909", "[]");

        String token = login("admin", "admin123");
        MvcResult result = mockMvc.perform(get("/api/admin/recommendations/stats")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.onSaleProducts").value(15))
                .andReturn();
        JsonNode stats = objectMapper.readTree(
                        result.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data");
        assertThat(stats.path("distinctRecommendedProducts").asInt())
                .isGreaterThan(stats.path("onSaleProducts").asInt());
        assertThat(stats.path("coverage").asDouble()).isBetween(0.0, 1.0);
    }

    @Test
    void recommendationStatsReturnsProductRecommendationCounts() throws Exception {
        jdbcTemplate.update("""
                        INSERT INTO recommendation_log
                            (user_id, scene, festival, season, cold_start, weights_json, product_ids, detail_json)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """, 3, "home", "日常", "SPRING", 0, "{}", "1,1,1,2", "[]");

        String token = login("admin", "admin123");
        MvcResult result = mockMvc.perform(get("/api/admin/recommendations/stats")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode topProducts = objectMapper.readTree(
                        result.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data")
                .path("topRecommendedProducts");
        assertThat(topProducts.isArray()).isTrue();
        assertThat(topProducts.size()).isBetween(1, 5);
        assertThat(topProducts.get(0).path("productId").asText()).isEqualTo("1");
        assertThat(topProducts.get(0).path("recommendationCount").asInt()).isEqualTo(4);
    }

    @Test
    void dictAndStatsEndpointsReturnData() throws Exception {
        mockMvc.perform(get("/api/public/dict/options"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.categories.length()").value(10))
                .andExpect(jsonPath("$.data.orderStatuses.length()").value(7));

        String token = login("admin", "admin123");
        mockMvc.perform(get("/api/admin/stats/overview")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalOrders").value(5))
                .andExpect(jsonPath("$.data.onSaleProducts").value(15))
                .andExpect(jsonPath("$.data.lowStockProducts").value(1))
                .andExpect(jsonPath("$.data.overstockProducts").value(10))
                .andExpect(jsonPath("$.data.customerCount").value(4))
                .andExpect(jsonPath("$.data.totalReviews").value(2))
                .andExpect(jsonPath("$.data.totalSales").isNumber());

        mockMvc.perform(get("/api/admin/stats/sales-trend")
                        .header("Authorization", "Bearer " + token)
                        .param("days", "7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(7));

        mockMvc.perform(get("/api/admin/stats/category-sales")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray())
                .andExpect(jsonPath("$.data[0].category").isNotEmpty());

        mockMvc.perform(get("/api/admin/stats/order-status")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(7));

        mockMvc.perform(get("/api/admin/stats/staff-completions")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].staffId").value(2))
                .andExpect(jsonPath("$.data[0].completedOrders").value(2))
                .andExpect(jsonPath("$.data[0].selfSignedOrders").value(1))
                .andExpect(jsonPath("$.data[0].adminSignedOrders").value(1));

        mockMvc.perform(get("/api/admin/stats/top-products")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray())
                .andExpect(jsonPath("$.data[0].productId").isNumber())
                .andExpect(jsonPath("$.data[0].amount").isNumber());
    }

    @Test
    void statsDateRangeFiltersOrdersAndCompletions() throws Exception {
        String token = login("admin", "admin123");
        String fiveDaysAgo = LocalDate.now().minusDays(5).toString();
        String eightDaysAgo = LocalDate.now().minusDays(8).toString();
        String tenDaysAgo = LocalDate.now().minusDays(10).toString();

        mockMvc.perform(get("/api/admin/stats/overview")
                        .header("Authorization", "Bearer " + token)
                        .param("start", fiveDaysAgo)
                        .param("end", fiveDaysAgo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalOrders").value(1))
                .andExpect(jsonPath("$.data.pendingFulfillment").value(0));

        mockMvc.perform(get("/api/admin/stats/overview")
                        .header("Authorization", "Bearer " + token)
                        .param("start", tenDaysAgo)
                        .param("end", fiveDaysAgo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalOrders").value(2));

        mockMvc.perform(get("/api/admin/stats/overview")
                        .header("Authorization", "Bearer " + token)
                        .param("start", fiveDaysAgo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalOrders").value(1));

        mockMvc.perform(get("/api/admin/stats/order-status")
                        .header("Authorization", "Bearer " + token)
                        .param("start", tenDaysAgo)
                        .param("end", fiveDaysAgo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[3].status").value("COMPLETED"))
                .andExpect(jsonPath("$.data[3].count").value(2));

        mockMvc.perform(get("/api/admin/stats/sales-trend")
                        .header("Authorization", "Bearer " + token)
                        .param("start", fiveDaysAgo)
                        .param("end", fiveDaysAgo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].orderCount").value(1))
                .andExpect(jsonPath("$.data[0].amount").isNumber());

        mockMvc.perform(get("/api/admin/stats/staff-completions")
                        .header("Authorization", "Bearer " + token)
                        .param("start", eightDaysAgo)
                        .param("end", eightDaysAgo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].completedOrders").value(1))
                .andExpect(jsonPath("$.data[0].selfSignedOrders").value(0))
                .andExpect(jsonPath("$.data[0].adminSignedOrders").value(1));

        mockMvc.perform(get("/api/admin/stats/overview")
                        .header("Authorization", "Bearer " + token)
                        .param("start", fiveDaysAgo)
                        .param("end", tenDaysAgo))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/admin/stats/overview")
                        .header("Authorization", "Bearer " + token)
                        .param("start", LocalDate.now().minusDays(400).toString())
                        .param("end", LocalDate.now().toString()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void salesStatsUsePaymentDateForRangeAndTrend() throws Exception {
        LocalDate createdDate = LocalDate.now().minusDays(40);
        LocalDate paidDate = LocalDate.now().minusDays(39);
        jdbcTemplate.update("UPDATE shop_order SET created_at = ?, paid_at = ? WHERE id = 1",
                Timestamp.valueOf(createdDate.atTime(23, 30)),
                Timestamp.valueOf(paidDate.atTime(0, 30)));

        String token = login("admin", "admin123");
        MvcResult paidOverview = mockMvc.perform(get("/api/admin/stats/overview")
                        .header("Authorization", "Bearer " + token)
                        .param("start", paidDate.toString())
                        .param("end", paidDate.toString()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode paidOverviewData = objectMapper.readTree(
                        paidOverview.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data");
        assertThat(paidOverviewData.path("totalSales").decimalValue())
                .isEqualByComparingTo("358.00");
        assertThat(paidOverviewData.path("totalOrders").asLong()).isZero();

        MvcResult trend = mockMvc.perform(get("/api/admin/stats/sales-trend")
                        .header("Authorization", "Bearer " + token)
                        .param("start", paidDate.toString())
                        .param("end", paidDate.toString()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode trendData = objectMapper.readTree(
                        trend.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data");
        assertThat(trendData).hasSize(1);
        assertThat(trendData.get(0).path("amount").decimalValue())
                .isEqualByComparingTo("358.00");
        assertThat(trendData.get(0).path("orderCount").asLong()).isEqualTo(1);

        MvcResult createdOverview = mockMvc.perform(get("/api/admin/stats/overview")
                        .header("Authorization", "Bearer " + token)
                        .param("start", createdDate.toString())
                        .param("end", createdDate.toString()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode createdOverviewData = objectMapper.readTree(
                        createdOverview.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data");
        assertThat(createdOverviewData.path("totalSales").decimalValue()).isZero();
        assertThat(createdOverviewData.path("totalOrders").asLong()).isEqualTo(1);
    }

    private List<Long> productIds(MvcResult result) throws Exception {
        JsonNode records = objectMapper.readTree(
                        result.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").path("records");
        List<Long> ids = new ArrayList<>();
        records.forEach(node -> ids.add(node.path("id").asLong()));
        return ids;
    }

    private String latestLogScene() {
        return jdbcTemplate.queryForObject(
                "SELECT scene FROM recommendation_log ORDER BY id DESC LIMIT 1", String.class);
    }

    private Long latestLogUserId() {
        return jdbcTemplate.queryForObject(
                "SELECT user_id FROM recommendation_log ORDER BY id DESC LIMIT 1", Long.class);
    }

    private String latestLogProductIds() {
        return jdbcTemplate.queryForObject(
                "SELECT product_ids FROM recommendation_log ORDER BY id DESC LIMIT 1", String.class);
    }

    private List<Long> detailProductIds() throws Exception {
        String detailJson = jdbcTemplate.queryForObject(
                "SELECT detail_json FROM recommendation_log ORDER BY id DESC LIMIT 1", String.class);
        List<Long> ids = new ArrayList<>();
        for (JsonNode node : objectMapper.readTree(detailJson)) {
            ids.add(node.path("productId").asLong());
        }
        return ids;
    }

    private int countRecommendationLogs() {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM recommendation_log", Integer.class);
        return count == null ? 0 : count;
    }

    private String joinIds(List<Long> ids) {
        return ids.stream().map(String::valueOf).collect(Collectors.joining(","));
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
        assertThat(root.path("data").path("token").asText()).isNotBlank();
        return root.path("data").path("token").asText();
    }
}
