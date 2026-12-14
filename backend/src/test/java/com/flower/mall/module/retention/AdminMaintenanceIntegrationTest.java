package com.flower.mall.module.retention;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.Comparator;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AdminMaintenanceIntegrationTest {

    private static final Path ARCHIVE_DIR = Path.of("target", "test-retention");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    @AfterEach
    void cleanArchives() throws IOException {
        if (!Files.exists(ARCHIVE_DIR)) {
            return;
        }
        try (var paths = Files.walk(ARCHIVE_DIR)) {
            paths.sorted(Comparator.reverseOrder()).forEach(path -> {
                try {
                    Files.deleteIfExists(path);
                } catch (IOException ignored) {
                    // 测试清理失败不影响断言。
                }
            });
        }
    }

    @Test
    void adminExportsOperationLogsAsCsvAndCustomerIsForbidden() throws Exception {
        jdbcTemplate.update("""
                        INSERT INTO operation_log
                        (username, module, operation, request_params, success, created_at)
                        VALUES (?, ?, ?, ?, ?, ?)
                        """,
                "retention-export-user", "数据维护", "导出测试", "=1+1,\"x\"", 1,
                Timestamp.valueOf(LocalDateTime.now().minusDays(1)));

        String adminToken = login("admin", "admin123");
        MvcResult result = mockMvc.perform(get("/api/admin/operation-logs/export")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("username", "retention-export-user"))
                .andExpect(status().isOk())
                .andExpect(result1 -> assertThat(result1.getResponse().getContentType())
                        .contains("text/csv"))
                .andExpect(result1 -> assertThat(result1.getResponse()
                        .getHeader(HttpHeaders.CONTENT_DISPOSITION)).contains("attachment"))
                .andReturn();
        byte[] body = result.getResponse().getContentAsByteArray();
        assertThat(body).startsWith((byte) 0xEF, (byte) 0xBB, (byte) 0xBF);
        String csv = new String(body, StandardCharsets.UTF_8);
        assertThat(csv).contains("ID", "retention-export-user", "导出测试");
        assertThat(csv).contains("'=1+1");

        String customerToken = login("customer", "customer123");
        mockMvc.perform(get("/api/admin/operation-logs/export")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void manualRetentionPreviewsArchivesDeletesAndDownloadsCsv() throws Exception {
        LocalDateTime old = LocalDateTime.now().minusDays(200).withNano(0);
        LocalDateTime before = LocalDateTime.now().minusDays(150).withNano(0);
        Long firstId = insertOperationLog("retention-old-1", old);
        Long secondId = insertOperationLog("retention-old-2", old.plusMinutes(1));
        Long recentId = insertOperationLog("retention-recent", LocalDateTime.now().minusDays(1));

        String token = login("admin", "admin123");

        mockMvc.perform(get("/api/admin/maintenance/retention")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tables.length()").value(5))
                .andExpect(jsonPath("$.data.tables[0].retentionDays").value(180));

        mockMvc.perform(get("/api/admin/maintenance/retention/preview")
                        .header("Authorization", "Bearer " + token)
                        .param("table", "OPERATION_LOG")
                        .param("before", before.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.count").value(2))
                .andExpect(jsonPath("$.data.allowed").value(true));

        mockMvc.perform(post("/api/admin/maintenance/retention/run")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"table":"OPERATION_LOG","before":"%s"}
                                """.formatted(before)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.archived").value(2))
                .andExpect(jsonPath("$.data.deleted").value(2))
                .andExpect(jsonPath("$.data.fileName").isNotEmpty());

        assertThat(countById(firstId)).isZero();
        assertThat(countById(secondId)).isZero();
        assertThat(countById(recentId)).isOne();

        MvcResult archiveResult = mockMvc.perform(get("/api/admin/maintenance/archives")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].table").value("OPERATION_LOG"))
                .andReturn();
        JsonNode archive = objectMapper.readTree(
                archiveResult.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").get(0);
        String fileName = archive.path("fileName").asText();
        assertThat(fileName).endsWith(".csv");

        MvcResult download = mockMvc.perform(get("/api/admin/maintenance/archives/OPERATION_LOG/{fileName}",
                        fileName)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        String archivedCsv = download.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(archivedCsv).contains("retention-old-1", "retention-old-2");

        mockMvc.perform(get("/api/admin/maintenance/retention/preview")
                        .header("Authorization", "Bearer " + token)
                        .param("table", "OPERATION_LOG")
                        .param("before", LocalDateTime.now().plusDays(1).withNano(0).toString()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9707));

        mockMvc.perform(get("/api/admin/maintenance/retention/preview")
                        .header("Authorization", "Bearer " + token)
                        .param("table", "sys_user")
                        .param("before", before.toString()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9703));
    }

    private Long insertOperationLog(String username, LocalDateTime createdAt) {
        jdbcTemplate.update("""
                        INSERT INTO operation_log
                        (username, module, operation, request_params, success, created_at)
                        VALUES (?, ?, ?, ?, ?, ?)
                        """,
                username, "数据维护", "测试", "{}", 1, Timestamp.valueOf(createdAt));
        return jdbcTemplate.queryForObject(
                "SELECT id FROM operation_log WHERE username = ? ORDER BY id DESC LIMIT 1",
                Long.class, username);
    }

    private long countById(Long id) {
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM operation_log WHERE id = ?", Long.class, id);
        return count == null ? 0 : count;
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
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
