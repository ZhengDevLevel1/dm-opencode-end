package com.flower.mall.module.insights;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.module.activity.entity.CustomerOnlineSession;
import com.flower.mall.module.activity.mapper.CustomerOnlineSessionMapper;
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
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CustomerInsightsIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CustomerOnlineSessionMapper sessionMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void customerMetricsAreAggregatedByUser() throws Exception {
        String staffToken = login("staff", "staff123");
        jdbcTemplate.update("""
                INSERT INTO cart_item (user_id, product_id, spec_id, wrap_id, quantity) VALUES
                (3, 1, 0, 0, 2),
                (3, 4, 0, 0, 3),
                (4, 5, 0, 0, 4)
                """);

        mockMvc.perform(get("/api/staff/insights")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favoriteCount").value(6))
                .andExpect(jsonPath("$.data.cartItemCount").value(9))
                .andExpect(jsonPath("$.data.reviewCount").value(2));

        mockMvc.perform(get("/api/staff/insights/customers")
                        .header("Authorization", bearer(staffToken))
                        .param("keyword", "customer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records[0].favoriteCount").value(3))
                .andExpect(jsonPath("$.data.records[0].cartCount").value(5))
                .andExpect(jsonPath("$.data.records[0].reviewCount").value(1));

        mockMvc.perform(get("/api/staff/insights/customers")
                        .header("Authorization", bearer(staffToken))
                        .param("keyword", "alice"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records[0].favoriteCount").value(3))
                .andExpect(jsonPath("$.data.records[0].cartCount").value(4))
                .andExpect(jsonPath("$.data.records[0].reviewCount").value(1));
    }

    @Test
    void insightsAreStaffOnlyAndReturnRangeValidation() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");
        String adminToken = login("admin", "admin123");

        mockMvc.perform(get("/api/staff/insights")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));

        mockMvc.perform(get("/api/staff/insights")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.startDate").isNotEmpty())
                .andExpect(jsonPath("$.data.endDate").isNotEmpty())
                .andExpect(jsonPath("$.data.totalCustomers").value(4))
                .andExpect(jsonPath("$.data.onlineCustomers").value(0));

        mockMvc.perform(get("/api/staff/insights/customers")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(4))
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.size").value(20));

        mockMvc.perform(get("/api/staff/insights")
                        .header("Authorization", bearer(staffToken))
                        .param("start", "2026-12-10")
                        .param("end", "2026-12-01"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(get("/api/staff/insights")
                        .header("Authorization", bearer(staffToken))
                        .param("start", "2020-01-01")
                        .param("end", "2026-01-01"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));
    }

    @Test
    void heartbeatAndEventsFeedOverviewAndCustomerDetail() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");

        MvcResult heartbeat = mockMvc.perform(post("/api/customer/activity/heartbeat")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sessionKey").isNotEmpty())
                .andExpect(jsonPath("$.data.online").value(true))
                .andReturn();
        String sessionKey = read(heartbeat).path("data").path("sessionKey").asText();

        mockMvc.perform(post("/api/customer/activity/heartbeat")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sessionKey":"%s"}
                                """.formatted(sessionKey)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sessionKey").value(sessionKey));

        mockMvc.perform(post("/api/customer/activity/events")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sessionKey":"%s","eventType":"VIEW_PRODUCT","productId":1}
                                """.formatted(sessionKey)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sessionKey").value(sessionKey));

        mockMvc.perform(post("/api/customer/activity/events")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sessionKey":"%s","eventType":"CLICK_PRODUCT","productId":2}
                                """.formatted(sessionKey)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/customer/activity/events")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"eventType":"UNKNOWN","productId":1}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9501));

        mockMvc.perform(post("/api/customer/activity/events")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"eventType":"VIEW_PRODUCT","productId":99999}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(2001));

        mockMvc.perform(post("/api/customer/activity/heartbeat")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());

        MvcResult overviewResult = mockMvc.perform(get("/api/staff/insights")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.onlineCustomers").value(1))
                .andExpect(jsonPath("$.data.activeCustomers").value(1))
                .andExpect(jsonPath("$.data.totalViews").value(1))
                .andExpect(jsonPath("$.data.totalClicks").value(1))
                .andExpect(jsonPath("$.data.onlineRate").isNumber())
                .andReturn();
        JsonNode overview = read(overviewResult).path("data");
        assertThat(overview.path("topViewedProducts").get(0).path("productId").asLong()).isEqualTo(1L);
        assertThat(overview.path("topViewedProducts").get(0).path("count").asLong()).isEqualTo(1L);
        assertThat(overview.path("topClickedProducts").get(0).path("productId").asLong()).isEqualTo(2L);

        MvcResult customersResult = mockMvc.perform(get("/api/staff/insights/customers")
                        .header("Authorization", bearer(staffToken))
                        .param("keyword", "customer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.records[0].username").value("customer"))
                .andExpect(jsonPath("$.data.records[0].online").value(true))
                .andExpect(jsonPath("$.data.records[0].viewCount").value(1))
                .andExpect(jsonPath("$.data.records[0].clickCount").value(1))
                .andReturn();
        long userId = read(customersResult).path("data").path("records").get(0).path("userId").asLong();

        MvcResult detailResult = mockMvc.perform(get("/api/staff/insights/customers/" + userId)
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.customer.online").value(true))
                .andExpect(jsonPath("$.data.viewedProducts[0].productId").value(1))
                .andExpect(jsonPath("$.data.clickedProducts[0].productId").value(2))
                .andExpect(jsonPath("$.data.favoriteProducts").isArray())
                .andExpect(jsonPath("$.data.cartItems").isArray())
                .andExpect(jsonPath("$.data.reviews").isArray())
                .andReturn();
        assertThat(read(detailResult).path("data").path("customer").path("onlineMinutes").asLong())
                .isGreaterThanOrEqualTo(0);
    }

    @Test
    void staleSessionIsClosedAndNewSessionStarts() throws Exception {
        String token = login("customer", "customer123");
        MvcResult first = mockMvc.perform(post("/api/customer/activity/heartbeat")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andReturn();
        String firstKey = read(first).path("data").path("sessionKey").asText();

        CustomerOnlineSession session = sessionMapper.selectOne(
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<CustomerOnlineSession>lambdaQuery()
                        .eq(CustomerOnlineSession::getSessionKey, firstKey));
        session.setStartedAt(LocalDateTime.now().minusMinutes(10));
        session.setLastHeartbeatAt(LocalDateTime.now().minusMinutes(5));
        sessionMapper.updateById(session);

        MvcResult second = mockMvc.perform(post("/api/customer/activity/heartbeat")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andReturn();
        String secondKey = read(second).path("data").path("sessionKey").asText();
        assertThat(secondKey).isNotEqualTo(firstKey);

        CustomerOnlineSession closed = sessionMapper.selectOne(
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<CustomerOnlineSession>lambdaQuery()
                        .eq(CustomerOnlineSession::getSessionKey, firstKey));
        assertThat(closed.getEndedAt()).isNotNull();
        assertThat(closed.getDurationSeconds()).isGreaterThanOrEqualTo(300);
    }

    @Test
    void endingSessionMarksCustomerOfflineAndOnlineFilterWorks() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");

        MvcResult heartbeat = mockMvc.perform(post("/api/customer/activity/heartbeat")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andReturn();
        String sessionKey = read(heartbeat).path("data").path("sessionKey").asText();

        mockMvc.perform(get("/api/staff/insights/customers")
                        .header("Authorization", bearer(staffToken))
                        .param("onlineOnly", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.records[0].username").value("customer"));

        mockMvc.perform(post("/api/customer/activity/end")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sessionKey":"%s"}
                                """.formatted(sessionKey)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/staff/insights")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.onlineCustomers").value(0));
    }

    @Test
    void onlyCustomersAndOwnersCanSeeInsightsAndEventValidationIsEnforced() throws Exception {
        String staffToken = login("staff", "staff123");
        String adminToken = login("admin", "admin123");

        mockMvc.perform(get("/api/staff/insights/customers/3")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.customer.userId").value(3));

        mockMvc.perform(get("/api/staff/insights/customers/2")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(1002));

        mockMvc.perform(get("/api/staff/insights/customers/99999")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(1002));

        mockMvc.perform(post("/api/customer/activity/events")
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"eventType":"VIEW_PRODUCT","productId":1}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/customer/activity/heartbeat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/common/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","password":"%s"}
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();
        return read(result).path("data").path("token").asText();
    }

    private JsonNode read(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
