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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
                .andExpect(jsonPath("$.data.tables.length()").value(7))
                .andExpect(jsonPath("$.data.tables[0].retentionDays").value(180))
                .andExpect(jsonPath("$.data.tables[0].pendingCount").value(2))
                .andExpect(jsonPath("$.data.schedule").value("0 30 3 * * *"))
                .andExpect(jsonPath("$.data.nextRunAt").isNotEmpty());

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

    @Test
    void adminCanUpdateRetentionScheduleAndInvalidCronIsRejected() throws Exception {
        String adminToken = login("admin", "admin123");
        mockMvc.perform(get("/api/admin/maintenance/retention")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.schedule").value("0 30 3 * * *"))
                .andExpect(jsonPath("$.data.tables.length()").value(7))
                .andExpect(jsonPath("$.data.tables[4].table").value("CUSTOMER_ONLINE_SESSION"))
                .andExpect(jsonPath("$.data.tables[4].retentionDays").value(30))
                .andExpect(jsonPath("$.data.tables[4].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[5].table").value("COUPON_DISTRIBUTION"))
                .andExpect(jsonPath("$.data.tables[5].retentionDays").value(180))
                .andExpect(jsonPath("$.data.tables[5].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[6].table").value("STAFF_MENU_OPERATION_LOG"))
                .andExpect(jsonPath("$.data.tables[6].retentionDays").value(180))
                .andExpect(jsonPath("$.data.tables[6].autoSelected").value(false))
                .andExpect(jsonPath("$.data.manualTables.length()").value(7))
                .andExpect(jsonPath("$.data.manualTables[4].table").value("CUSTOMER_ONLINE_SESSION"))
                .andExpect(jsonPath("$.data.manualTables[4].retentionDays").value(30))
                .andExpect(jsonPath("$.data.manualTables[5].table").value("COUPON_DISTRIBUTION"))
                .andExpect(jsonPath("$.data.manualTables[5].retentionDays").value(180))
                .andExpect(jsonPath("$.data.manualTables[6].table").value("STAFF_MENU_OPERATION_LOG"))
                .andExpect(jsonPath("$.data.manualTables[6].retentionDays").value(180));

        mockMvc.perform(put("/api/admin/maintenance/retention/schedule")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"schedule":" 0  0 4 * * * "}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.schedule").value("0 0 4 * * *"))
                .andExpect(jsonPath("$.data.nextRunAt").isNotEmpty());

        mockMvc.perform(get("/api/admin/maintenance/retention")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.schedule").value("0 0 4 * * *"));

        mockMvc.perform(put("/api/admin/maintenance/retention/schedule")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"schedule":"not a cron"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9708));

        String customerToken = login("customer", "customer123");
        mockMvc.perform(put("/api/admin/maintenance/retention/schedule")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"schedule":"0 0 4 * * *"}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanUpdateRetentionDaysAndInvalidValuesAreRejected() throws Exception {
        String adminToken = login("admin", "admin123");
        mockMvc.perform(get("/api/admin/maintenance/retention")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tables[0].retentionDays").value(180));

        mockMvc.perform(put("/api/admin/maintenance/retention/days")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"days":{"OPERATION_LOG":30,"STAFF_MENU_OPERATION_LOG":100,
                                "AI_CALL_LOG":60,"RECOMMENDATION_LOG":45,
                                "CUSTOMER_ACTIVITY_EVENT":15,
                                "CUSTOMER_ONLINE_SESSION":20,"COUPON_DISTRIBUTION":120}}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tables[0].retentionDays").value(30))
                .andExpect(jsonPath("$.data.tables[1].retentionDays").value(60))
                .andExpect(jsonPath("$.data.tables[2].retentionDays").value(45))
                .andExpect(jsonPath("$.data.tables[3].retentionDays").value(15))
                .andExpect(jsonPath("$.data.tables[4].retentionDays").value(20))
                .andExpect(jsonPath("$.data.tables[5].retentionDays").value(120))
                .andExpect(jsonPath("$.data.tables[6].retentionDays").value(100))
                .andExpect(jsonPath("$.data.manualTables[0].retentionDays").value(30))
                .andExpect(jsonPath("$.data.manualTables[4].retentionDays").value(20))
                .andExpect(jsonPath("$.data.manualTables[5].retentionDays").value(120))
                .andExpect(jsonPath("$.data.manualTables[6].retentionDays").value(100))
                .andExpect(jsonPath("$.data.schedule").value("0 30 3 * * *"));

        mockMvc.perform(get("/api/admin/maintenance/retention")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tables[0].retentionDays").value(30))
                .andExpect(jsonPath("$.data.tables[1].retentionDays").value(60));

        mockMvc.perform(put("/api/admin/maintenance/retention/days")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"days":{"OPERATION_LOG":0,"STAFF_MENU_OPERATION_LOG":100,
                                "AI_CALL_LOG":60,"RECOMMENDATION_LOG":45,
                                "CUSTOMER_ACTIVITY_EVENT":15,
                                "CUSTOMER_ONLINE_SESSION":20,"COUPON_DISTRIBUTION":120}}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9709));

        mockMvc.perform(put("/api/admin/maintenance/retention/days")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"days":{"OPERATION_LOG":3651,"STAFF_MENU_OPERATION_LOG":100,
                                "AI_CALL_LOG":60,"RECOMMENDATION_LOG":45,
                                "CUSTOMER_ACTIVITY_EVENT":15,
                                "CUSTOMER_ONLINE_SESSION":20,"COUPON_DISTRIBUTION":120}}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9709));

        mockMvc.perform(put("/api/admin/maintenance/retention/days")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"days":{"OPERATION_LOG":30}}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9709));

        mockMvc.perform(put("/api/admin/maintenance/retention/days")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"days":{"OPERATION_LOG":30,"AI_CALL_LOG":60,
                                "RECOMMENDATION_LOG":45,"CUSTOMER_ACTIVITY_EVENT":15,
                                "CUSTOMER_ONLINE_SESSION":20}}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9709));

        mockMvc.perform(put("/api/admin/maintenance/retention/days")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"days":{"UNKNOWN_TABLE":30}}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9703));

        String customerToken = login("customer", "customer123");
        mockMvc.perform(put("/api/admin/maintenance/retention/days")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"days":{"OPERATION_LOG":30,"AI_CALL_LOG":60,
                                "RECOMMENDATION_LOG":45,"CUSTOMER_ACTIVITY_EVENT":15}}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanDisableAndEnableAutoCleanup() throws Exception {
        String adminToken = login("admin", "admin123");
        mockMvc.perform(get("/api/admin/maintenance/retention")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(true))
                .andExpect(jsonPath("$.data.nextRunAt").isNotEmpty());

        MvcResult disabled = mockMvc.perform(put("/api/admin/maintenance/retention/enabled")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"enabled":false}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(false))
                .andExpect(jsonPath("$.data.schedule").value("0 30 3 * * *"))
                .andReturn();
        JsonNode disabledData = objectMapper.readTree(
                        disabled.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data");
        assertThat(disabledData.path("nextRunAt").isMissingNode()
                || disabledData.path("nextRunAt").isNull()).isTrue();

        mockMvc.perform(get("/api/admin/maintenance/retention")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(false));

        mockMvc.perform(put("/api/admin/maintenance/retention/enabled")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"enabled":true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(true))
                .andExpect(jsonPath("$.data.nextRunAt").isNotEmpty());

        mockMvc.perform(put("/api/admin/maintenance/retention/enabled")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());

        String customerToken = login("customer", "customer123");
        mockMvc.perform(put("/api/admin/maintenance/retention/enabled")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"enabled":false}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanSelectAutoCleanupTables() throws Exception {
        String adminToken = login("admin", "admin123");
        mockMvc.perform(get("/api/admin/maintenance/retention")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tables.length()").value(7))
                .andExpect(jsonPath("$.data.tables[0].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[1].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[2].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[3].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[4].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[5].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[6].autoSelected").value(false));

        mockMvc.perform(put("/api/admin/maintenance/retention/auto-tables")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tables":["RECOMMENDATION_LOG","OPERATION_LOG"]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tables[0].table").value("OPERATION_LOG"))
                .andExpect(jsonPath("$.data.tables[0].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[1].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[2].table").value("RECOMMENDATION_LOG"))
                .andExpect(jsonPath("$.data.tables[2].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[3].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[4].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[5].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[6].autoSelected").value(false))
                .andExpect(jsonPath("$.data.nextRunAt").isNotEmpty());

        mockMvc.perform(get("/api/admin/maintenance/retention")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tables[0].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[1].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[2].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[3].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[4].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[5].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[6].autoSelected").value(false));

        mockMvc.perform(put("/api/admin/maintenance/retention/auto-tables")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tables":[]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(true))
                .andExpect(jsonPath("$.data.tables[0].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[1].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[2].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[3].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[4].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[5].autoSelected").value(false))
                .andExpect(jsonPath("$.data.tables[6].autoSelected").value(false))
                .andExpect(jsonPath("$.data.nextRunAt").doesNotExist());

        mockMvc.perform(put("/api/admin/maintenance/retention/auto-tables")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tables":["CUSTOMER_ONLINE_SESSION","COUPON_DISTRIBUTION",
                                "STAFF_MENU_OPERATION_LOG"]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tables[4].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[5].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[6].autoSelected").value(true))
                .andExpect(jsonPath("$.data.nextRunAt").isNotEmpty());

        mockMvc.perform(put("/api/admin/maintenance/retention/auto-tables")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tables":["OPERATION_LOG","AI_CALL_LOG","RECOMMENDATION_LOG",
                                "CUSTOMER_ACTIVITY_EVENT","CUSTOMER_ONLINE_SESSION",
                                "COUPON_DISTRIBUTION","STAFF_MENU_OPERATION_LOG"]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tables[0].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[1].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[2].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[3].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[4].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[5].autoSelected").value(true))
                .andExpect(jsonPath("$.data.tables[6].autoSelected").value(true))
                .andExpect(jsonPath("$.data.nextRunAt").isNotEmpty());

        mockMvc.perform(put("/api/admin/maintenance/retention/auto-tables")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tables":["UNKNOWN_TABLE"]}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9703));

        String customerToken = login("customer", "customer123");
        mockMvc.perform(put("/api/admin/maintenance/retention/auto-tables")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tables":["OPERATION_LOG"]}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void staffMenuOperationLogsUseDedicatedRetentionTable() throws Exception {
        LocalDateTime old = LocalDateTime.now().minusDays(200).withNano(0);
        LocalDateTime before = LocalDateTime.now().minusDays(150).withNano(0);
        Long menuId = insertStaffMenuOperationLog("retention-staff-menu",
                "店员菜单权限", "/api/admin/staff-menus/1", old);
        Long templateId = insertStaffMenuOperationLog("retention-staff-template",
                "角色模板", "/api/admin/staff-menu-templates/1", old.plusMinutes(1));
        Long otherId = insertStaffMenuOperationLog("retention-other-log",
                "数据维护", "/api/admin/operation-logs", old.plusMinutes(2));

        String token = login("admin", "admin123");
        mockMvc.perform(get("/api/admin/maintenance/retention")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tables[6].table").value("STAFF_MENU_OPERATION_LOG"))
                .andExpect(jsonPath("$.data.tables[6].label").value("店员权限操作记录"))
                .andExpect(jsonPath("$.data.tables[6].tableName").value("operation_log"))
                .andExpect(jsonPath("$.data.tables[6].retentionDays").value(180))
                .andExpect(jsonPath("$.data.tables[6].pendingCount").value(2));

        mockMvc.perform(get("/api/admin/maintenance/retention/preview")
                        .header("Authorization", "Bearer " + token)
                        .param("table", "STAFF_MENU_OPERATION_LOG")
                        .param("before", before.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.label").value("店员权限操作记录"))
                .andExpect(jsonPath("$.data.count").value(2))
                .andExpect(jsonPath("$.data.allowed").value(true));

        mockMvc.perform(post("/api/admin/maintenance/retention/run")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"table":"STAFF_MENU_OPERATION_LOG","before":"%s"}
                                """.formatted(before)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.archived").value(2))
                .andExpect(jsonPath("$.data.deleted").value(2))
                .andExpect(jsonPath("$.data.fileName").isNotEmpty());

        assertThat(countById(menuId)).isZero();
        assertThat(countById(templateId)).isZero();
        assertThat(countById(otherId)).isOne();

        MvcResult archiveResult = mockMvc.perform(get("/api/admin/maintenance/archives")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].table").value("STAFF_MENU_OPERATION_LOG"))
                .andReturn();
        String fileName = objectMapper.readTree(
                        archiveResult.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").get(0).path("fileName").asText();
        assertThat(fileName).startsWith("staff_menu_operation_log-").endsWith(".csv");

        MvcResult download = mockMvc.perform(get(
                        "/api/admin/maintenance/archives/STAFF_MENU_OPERATION_LOG/{fileName}", fileName)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(download.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .contains("retention-staff-menu", "retention-staff-template")
                .doesNotContain("retention-other-log");
    }

    @Test
    void staffCanExportCouponDistributions() throws Exception {
        jdbcTemplate.update("""
                        INSERT INTO coupon_distribution
                        (id, coupon_id, title, audience_type, claim_expire_minutes, quantity,
                         remark, created_by, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                99003L, 1L, "retention-coupon-export", "ALL", 60, 1,
                "export remark", 1L,
                Timestamp.valueOf(LocalDateTime.now().minusDays(1)),
                Timestamp.valueOf(LocalDateTime.now().minusDays(1)));

        String staffToken = login("staff", "staff123");
        MvcResult result = mockMvc.perform(get("/api/staff/coupons/distributions/export")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(result1 -> assertThat(result1.getResponse().getContentType())
                        .contains("text/csv"))
                .andExpect(result1 -> assertThat(result1.getResponse()
                        .getHeader(HttpHeaders.CONTENT_DISPOSITION)).contains("attachment"))
                .andReturn();
        byte[] body = result.getResponse().getContentAsByteArray();
        assertThat(body).startsWith((byte) 0xEF, (byte) 0xBB, (byte) 0xBF);
        String csv = new String(body, StandardCharsets.UTF_8);
        assertThat(csv).contains("优惠券名称", "retention-coupon-export", "export remark");

        String customerToken = login("customer", "customer123");
        mockMvc.perform(get("/api/staff/coupons/distributions/export")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void manualRetentionSupportsCouponDistribution() throws Exception {
        LocalDateTime before = LocalDateTime.now().minusDays(150).withNano(0);
        LocalDateTime createdAt = LocalDateTime.now().minusDays(200).withNano(0);
        jdbcTemplate.update("""
                        INSERT INTO coupon_distribution
                        (id, coupon_id, title, audience_type, claim_expire_minutes, quantity,
                         remark, created_by, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                99001L, 1L, "retention-coupon-old", "ALL", 60, 1,
                "cleanup remark", 1L, Timestamp.valueOf(createdAt), Timestamp.valueOf(createdAt));
        jdbcTemplate.update("""
                        INSERT INTO coupon_distribution_user (distribution_id, user_id, created_at)
                        VALUES (?, ?, ?), (?, ?, ?)
                        """,
                99001L, 3L, Timestamp.valueOf(createdAt),
                99001L, 4L, Timestamp.valueOf(createdAt));
        jdbcTemplate.update("""
                        INSERT INTO user_coupon
                        (id, coupon_id, user_id, name, threshold_amount, discount_amount, scope_type,
                         claim_expire_at, source_type, distribution_id, status, issued_by, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                99001L, 1L, 3L, "retention-coupon-unclaimed", 99.00, 20.00, "ALL",
                Timestamp.valueOf(createdAt.plusDays(1)), "DISTRIBUTION", 99001L, "UNCLAIMED",
                1L, Timestamp.valueOf(createdAt));
        jdbcTemplate.update("""
                        INSERT INTO user_coupon
                        (id, coupon_id, user_id, name, threshold_amount, discount_amount, scope_type,
                         source_type, distribution_id, status, issued_by, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                99002L, 1L, 4L, "retention-coupon-kept", 99.00, 20.00, "ALL",
                "DISTRIBUTION", 99001L, "UNUSED", 1L, Timestamp.valueOf(createdAt));
        jdbcTemplate.update("""
                        INSERT INTO user_coupon_product (user_coupon_id, product_id)
                        VALUES (?, ?)
                        """, 99001L, 1L);

        String token = login("admin", "admin123");
        mockMvc.perform(get("/api/admin/maintenance/retention/preview")
                        .header("Authorization", "Bearer " + token)
                        .param("table", "COUPON_DISTRIBUTION")
                        .param("before", before.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.label").value("优惠券发放数据"))
                .andExpect(jsonPath("$.data.count").value(1))
                .andExpect(jsonPath("$.data.allowed").value(true));

        mockMvc.perform(post("/api/admin/maintenance/retention/run")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"table":"COUPON_DISTRIBUTION","before":"%s"}
                                """.formatted(before)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.archived").value(1))
                .andExpect(jsonPath("$.data.deleted").value(1))
                .andExpect(jsonPath("$.data.fileName").isNotEmpty());

        assertThat(countByTable("coupon_distribution", 99001L)).isZero();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM coupon_distribution_user WHERE distribution_id = ?",
                Long.class, 99001L)).isZero();
        assertThat(countByTable("user_coupon", 99001L)).isZero();
        assertThat(countByTable("user_coupon", 99002L)).isOne();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM user_coupon_product WHERE user_coupon_id = ?",
                Long.class, 99001L)).isZero();

        MvcResult archiveResult = mockMvc.perform(get("/api/admin/maintenance/archives")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].table").value("COUPON_DISTRIBUTION"))
                .andReturn();
        String fileName = objectMapper.readTree(
                        archiveResult.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .path("data").get(0).path("fileName").asText();
        MvcResult download = mockMvc.perform(get(
                        "/api/admin/maintenance/archives/COUPON_DISTRIBUTION/{fileName}", fileName)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(download.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .contains("retention-coupon-old");
    }

    @Test
    void manualRetentionSupportsCustomerOnlineSession() throws Exception {
        LocalDateTime before = LocalDateTime.now().minusDays(40).withNano(0);
        Long userId = jdbcTemplate.queryForObject(
                "SELECT id FROM sys_user WHERE username = 'customer'", Long.class);
        jdbcTemplate.update("""
                        INSERT INTO customer_online_session
                        (user_id, session_key, started_at, last_heartbeat_at, ended_at,
                         duration_seconds, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                userId, "retention-online-session-old",
                Timestamp.valueOf(before.minusHours(1)),
                Timestamp.valueOf(before.minusMinutes(30)),
                Timestamp.valueOf(before.minusMinutes(20)), 3600L,
                Timestamp.valueOf(before.minusHours(1)),
                Timestamp.valueOf(before.minusMinutes(30)));

        String token = login("admin", "admin123");
        mockMvc.perform(get("/api/admin/maintenance/retention/preview")
                        .header("Authorization", "Bearer " + token)
                        .param("table", "CUSTOMER_ONLINE_SESSION")
                        .param("before", before.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.label").value("客户在线会话"))
                .andExpect(jsonPath("$.data.count").value(1))
                .andExpect(jsonPath("$.data.allowed").value(true));

        mockMvc.perform(post("/api/admin/maintenance/retention/run")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"table":"CUSTOMER_ONLINE_SESSION","before":"%s"}
                                """.formatted(before)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.archived").value(1))
                .andExpect(jsonPath("$.data.deleted").value(1))
                .andExpect(jsonPath("$.data.fileName").isNotEmpty());

        Long remaining = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM customer_online_session WHERE session_key = ?",
                Long.class, "retention-online-session-old");
        assertThat(remaining).isZero();

        mockMvc.perform(get("/api/admin/maintenance/archives")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].table").value("CUSTOMER_ONLINE_SESSION"));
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

    private Long insertStaffMenuOperationLog(String username, String module,
                                             String requestUri, LocalDateTime createdAt) {
        jdbcTemplate.update("""
                        INSERT INTO operation_log
                        (username, module, operation, request_uri, request_method,
                         request_params, success, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                username, module, "测试", requestUri, "POST", "{}", 1,
                Timestamp.valueOf(createdAt));
        return jdbcTemplate.queryForObject(
                "SELECT id FROM operation_log WHERE username = ? ORDER BY id DESC LIMIT 1",
                Long.class, username);
    }

    private long countById(Long id) {
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM operation_log WHERE id = ?", Long.class, id);
        return count == null ? 0 : count;
    }

    private long countByTable(String table, Long id) {
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM " + table + " WHERE id = ?", Long.class, id);
        return count == null ? 0 : count;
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
