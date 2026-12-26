package com.flower.mall.module.common;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.common.api.PageUtils;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class PaginationGuardIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void pageUtilsNormalizesInvalidAndOversizedPages() {
        assertThat(PageUtils.normalizePage(0)).isEqualTo(1);
        assertThat(PageUtils.normalizePage(-8)).isEqualTo(1);
        assertThat(PageUtils.normalizeSize(0)).isEqualTo(1);
        assertThat(PageUtils.normalizeSize(-3)).isEqualTo(1);
        assertThat(PageUtils.normalizeSize(101)).isEqualTo(PageUtils.MAX_SIZE);
        assertThat(PageUtils.normalizeSize(10_000)).isEqualTo(PageUtils.MAX_SIZE);
        assertThat(PageUtils.of(-1, 500).getCurrent()).isEqualTo(1);
        assertThat(PageUtils.of(-1, 500).getSize()).isEqualTo(PageUtils.MAX_SIZE);
    }

    @Test
    void endpointsClampOversizedAndInvalidPagination() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");

        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", bearer(adminToken))
                        .param("page", "0")
                        .param("size", "10000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.size").value(PageUtils.MAX_SIZE));

        mockMvc.perform(get("/api/admin/operation-logs")
                        .header("Authorization", bearer(adminToken))
                        .param("page", "-5")
                        .param("size", "500"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.size").value(PageUtils.MAX_SIZE));

        mockMvc.perform(get("/api/staff/inventory")
                        .header("Authorization", bearer(staffToken))
                        .param("page", "0")
                        .param("size", "5000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.size").value(PageUtils.MAX_SIZE));

        mockMvc.perform(get("/api/admin/ai/calls")
                        .header("Authorization", bearer(adminToken))
                        .param("page", "0")
                        .param("size", "5000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.size").value(PageUtils.MAX_SIZE));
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
