package com.flower.mall.module.metric;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class MetricConfigIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void distributionFollowsCurrentThresholds() throws Exception {
        String token = login("admin", "admin123");

        mockMvc.perform(get("/api/admin/metrics/distribution")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalProducts").value(16))
                .andExpect(jsonPath("$.data.priceLow").value(4))
                .andExpect(jsonPath("$.data.priceMid").value(9))
                .andExpect(jsonPath("$.data.priceHigh").value(3))
                .andExpect(jsonPath("$.data.stockLow").value(1))
                .andExpect(jsonPath("$.data.stockSufficient").value(5))
                .andExpect(jsonPath("$.data.stockOverstock").value(10));

        try {
            mockMvc.perform(put("/api/admin/metrics")
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"priceMidThreshold":150,"priceHighThreshold":300,
                                     "stockLowThreshold":20,"stockHighThreshold":100}
                                    """))
                    .andExpect(status().isOk());

            mockMvc.perform(get("/api/admin/metrics/distribution")
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.totalProducts").value(16))
                    .andExpect(jsonPath("$.data.priceLow").value(8))
                    .andExpect(jsonPath("$.data.priceMid").value(5))
                    .andExpect(jsonPath("$.data.priceHigh").value(3))
                    .andExpect(jsonPath("$.data.stockLow").value(2))
                    .andExpect(jsonPath("$.data.stockSufficient").value(10))
                    .andExpect(jsonPath("$.data.stockOverstock").value(4));
        } finally {
            mockMvc.perform(put("/api/admin/metrics")
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"priceMidThreshold":100,"priceHighThreshold":300,
                                     "stockLowThreshold":10,"stockHighThreshold":50}
                                    """))
                    .andExpect(status().isOk());
        }
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/common/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","password":"%s"}
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode body = objectMapper.readTree(
                result.getResponse().getContentAsString(StandardCharsets.UTF_8));
        return body.path("data").path("token").asText();
    }
}
