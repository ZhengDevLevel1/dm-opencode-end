package com.flower.mall.module.log;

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
import java.time.LocalDateTime;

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
class LogExportPrivacyIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void operationLogAspectMasksPiiBeforePersisting() throws Exception {
        String adminToken = login("admin", "admin123");

        mockMvc.perform(put("/api/admin/users/3")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"phone":"13912345678","email":"privacy.updated@example.com",
                                "nickname":"小玫"}
                                """))
                .andExpect(status().isOk());

        String raw = jdbcTemplate.queryForObject("""
                SELECT request_params FROM operation_log
                WHERE module = '用户管理' AND operation = '更新用户' AND username = 'admin'
                ORDER BY id DESC LIMIT 1
                """, String.class);
        assertThat(raw).isNotNull().doesNotContain("13912345678", "privacy.updated@example.com");
        JsonNode params = objectMapper.readTree(raw);
        assertThat(params.isArray()).isTrue();
        assertThat(params.get(1).path("phone").asText()).isEqualTo("139****5678");
        assertThat(params.get(1).path("email").asText()).isEqualTo("p***@example.com");
    }

    @Test
    void historicalOperationLogsAreMaskedInPageAndCsvExport() throws Exception {
        String rawParams = """
                {"kind":"ORDER","receiverName":"李四","receiverPhone":"13800001111",
                "receiverAddress":"北京市朝阳区建国路99号","buyerEmail":"buyer@example.com",
                "remark":"放在门口","greetingCard":"新年快乐","safe":"普通内容"}
                """;
        jdbcTemplate.update("""
                        INSERT INTO operation_log
                        (username, module, operation, request_params, success, error_message, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                "privacy-export-user", "隐私审计", "历史导出", rawParams, 0,
                "发送给 buyer@example.com 失败，联系电话 13800001111",
                Timestamp.valueOf(LocalDateTime.now().minusDays(1)));

        String token = login("admin", "admin123");
        MvcResult pageResult = mockMvc.perform(get("/api/admin/operation-logs")
                        .header("Authorization", "Bearer " + token)
                        .param("module", "隐私审计")
                        .param("username", "privacy-export-user"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records[0].requestParams").isString())
                .andReturn();
        JsonNode record = objectMapper.readTree(
                pageResult.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").path("records").get(0);
        JsonNode params = objectMapper.readTree(record.path("requestParams").asText());
        assertThat(params.path("receiverName").asText()).isEqualTo("李*");
        assertThat(params.path("receiverPhone").asText()).isEqualTo("138****1111");
        assertThat(params.path("receiverAddress").asText()).isEqualTo("北京市****");
        assertThat(params.path("buyerEmail").asText()).isEqualTo("b***@example.com");
        assertThat(params.path("remark").asText()).isEqualTo("******");
        assertThat(params.path("greetingCard").asText()).isEqualTo("******");
        assertThat(params.path("safe").asText()).isEqualTo("普通内容");
        assertThat(record.path("errorMessage").asText()).contains("b***@example.com", "138****1111");

        MvcResult exportResult = mockMvc.perform(get("/api/admin/operation-logs/export")
                        .header("Authorization", "Bearer " + token)
                        .param("username", "privacy-export-user"))
                .andExpect(status().isOk())
                .andReturn();
        String csv = exportResult.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(csv).contains("privacy-export-user", "普通内容",
                "李*", "138****1111", "北京市****", "b***@example.com");
        assertThat(csv).doesNotContain("13800001111", "buyer@example.com",
                "建国路99号", "李四", "放在门口", "新年快乐");
    }

    @Test
    void userAndOrderCsvExportsMaskPersonalInformation() throws Exception {
        String adminToken = login("admin", "admin123");
        MvcResult usersResult = mockMvc.perform(get("/api/admin/users/export")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        String usersCsv = usersResult.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(usersCsv).contains("139****0003", "c***@flower.local");
        assertThat(usersCsv).doesNotContain("13900000003", "customer@flower.local");

        String staffToken = login("staff", "staff123");
        MvcResult ordersResult = mockMvc.perform(get("/api/staff/orders/export")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andReturn();
        String ordersCsv = ordersResult.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(ordersCsv).contains("139****0003", "小*", "上海市****");
        assertThat(ordersCsv).doesNotContain("13900000003", "13900000004",
                "请在工作日下午配送", "愿每一天都有花开的好心情。");
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/common/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","password":"%s"}
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").path("token").asText();
    }
}
