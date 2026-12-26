package com.flower.mall.module.menu;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.module.menu.service.StaffMenuActivityService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class StaffMenuActivityIntegrationTest {

    private static final String PASSWORD_HASH =
            "$2a$10$uTa4iQ7rC4shnrvDBGtjTeg40A3TRTfAWzSq8sSVTEryfxRCXF9ka";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void activityLogsPaginateFilterAndExportByTargetStaff() throws Exception {
        String adminToken = login("admin", "admin123");
        String suffix = String.valueOf(System.nanoTime() % 100000000L);
        Long targetA = null;
        Long targetB = null;
        long firstLogId;
        try {
            targetA = insertStaff("act_a_" + suffix, "Activity Staff A", "act_a_" + suffix + "@flower.local");
            targetB = insertStaff("act_b_" + suffix, "Activity Staff B", "act_b_" + suffix + "@flower.local");

            saveMenus(adminToken, targetA, "staff.coupons", false, "READ_ONLY");
            saveMenus(adminToken, targetB, "staff.insights", false, "READ_ONLY");
            saveMenus(adminToken, targetA, "staff.coupons", true, "READ_ONLY");

            MvcResult firstPageResult = mockMvc.perform(get("/api/admin/staff-menus/activity")
                            .header("Authorization", bearer(adminToken))
                            .param("page", "1")
                            .param("size", "1")
                            .param("targetUserId", targetA.toString()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.total").value(2))
                    .andExpect(jsonPath("$.data.pages").value(2))
                    .andExpect(jsonPath("$.data.records.length()").value(1))
                    .andExpect(jsonPath("$.data.records[0].requestUri")
                            .value("/api/admin/staff-menus/" + targetA))
                    .andReturn();
            JsonNode firstPage = read(firstPageResult).path("data");
            firstLogId = firstPage.path("records").get(0).path("id").asLong();

            MvcResult secondPageResult = mockMvc.perform(get("/api/admin/staff-menus/activity")
                            .header("Authorization", bearer(adminToken))
                            .param("page", "2")
                            .param("size", "1")
                            .param("targetUserId", targetA.toString()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.total").value(2))
                    .andExpect(jsonPath("$.data.records.length()").value(1))
                    .andReturn();
            JsonNode secondRecord = read(secondPageResult).path("data").path("records").get(0);
            assertThat(secondRecord.path("id").asLong()).isLessThan(firstLogId);
            assertThat(secondRecord.path("requestUri").asText()).endsWith("/" + targetA);

            mockMvc.perform(get("/api/admin/staff-menus/activity")
                            .header("Authorization", bearer(adminToken))
                            .param("page", "1")
                            .param("size", "10")
                            .param("targetUserId", targetB.toString()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.total").value(1))
                    .andExpect(jsonPath("$.data.records[0].requestUri")
                            .value("/api/admin/staff-menus/" + targetB));

            MvcResult exportResult = mockMvc.perform(get("/api/admin/staff-menus/activity/export")
                            .header("Authorization", bearer(adminToken))
                            .param("targetUserId", targetA.toString()))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Content-Type", "text/csv;charset=UTF-8"))
                    .andExpect(header().string("Content-Disposition",
                            org.hamcrest.Matchers.containsString("staff-menu-activity-")))
                    .andReturn();
            byte[] exported = exportResult.getResponse().getContentAsByteArray();
            assertThat(exported[0]).isEqualTo((byte) 0xEF);
            assertThat(exported[1]).isEqualTo((byte) 0xBB);
            assertThat(exported[2]).isEqualTo((byte) 0xBF);
            String csv = new String(exported, StandardCharsets.UTF_8);
            assertThat(csv).contains("时间,操作人,操作,目标店员,变更摘要,权限统计,结果,耗时(ms),IP",
                    "Activity Staff A", "保存菜单权限", "开启 1 项", "关闭 1 项",
                    "启用 11/11 · 只读 3 · 可维护 7 · 全部 1",
                    "启用 10/11 · 只读 2 · 可维护 7 · 全部 1",
                    "成功", "admin");
            assertThat(csv).doesNotContain("Activity Staff B");
            assertThat(csv.lines().count()).isEqualTo(3);

            mockMvc.perform(get("/api/admin/staff-menus/activity"))
                    .andExpect(status().isUnauthorized());
        } finally {
            if (targetA != null) {
                cleanupStaff(targetA);
            }
            if (targetB != null) {
                cleanupStaff(targetB);
            }
        }
    }

    @Test
    void activityLogsAreAdminOnly() throws Exception {
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");

        for (String token : new String[]{staffToken, customerToken}) {
            mockMvc.perform(get("/api/admin/staff-menus/activity")
                            .header("Authorization", bearer(token)))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value(403));
            mockMvc.perform(get("/api/admin/staff-menus/activity/export")
                            .header("Authorization", bearer(token)))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value(403));
        }
    }

    private long insertStaff(String username, String nickname, String email) {
        jdbcTemplate.update("""
                        INSERT INTO sys_user (username, password, nickname, email, role, status)
                        VALUES (?, ?, ?, ?, 'STAFF', 'ENABLED')
                        """,
                username, PASSWORD_HASH, nickname, email);
        Long id = jdbcTemplate.queryForObject(
                "SELECT id FROM sys_user WHERE username = ?", Long.class, username);
        assertThat(id).isNotNull();
        return id;
    }

    private void saveMenus(String token, Long userId, String key, boolean enabled, String scope)
            throws Exception {
        String body = """
                {"menus":[{"key":"%s","enabled":%s,"scope":"%s"}]}
                """.formatted(key, enabled, scope);
        mockMvc.perform(put("/api/admin/staff-menus/" + userId)
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk());
    }

    private void cleanupStaff(Long userId) {
        jdbcTemplate.update("DELETE FROM operation_log WHERE module = ? AND request_uri = ?",
                StaffMenuActivityService.MODULE, "/api/admin/staff-menus/" + userId);
        jdbcTemplate.update("DELETE FROM staff_user_menu_config WHERE user_id = ?", userId);
        jdbcTemplate.update("DELETE FROM sys_user WHERE id = ?", userId);
    }

    private JsonNode read(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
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

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
