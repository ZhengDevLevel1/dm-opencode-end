package com.flower.mall.module.menu;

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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class StaffMenuIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void staffMenusReflectDefaultsAndAdminConfiguration() throws Exception {
        String staffToken = login("staff", "staff123");
        String adminToken = login("admin", "admin123");
        String customerToken = login("customer", "customer123");

        mockMvc.perform(get("/api/staff/menus")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden());

        JsonNode defaultMenus = read(mockMvc.perform(get("/api/staff/menus")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andReturn()).path("data");
        assertEquals(11, defaultMenus.size());
        assertTrue(menu(defaultMenus, "staff.orders").path("enabled").asBoolean());
        assertEquals("MAINTAIN", menu(defaultMenus, "staff.orders").path("scope").asText());
        assertEquals("MAINTAIN", menu(defaultMenus, "staff.orders").path("maxScope").asText());
        assertTrue(hasAction(menu(defaultMenus, "staff.orders"), "VIEW"));
        assertTrue(hasAction(menu(defaultMenus, "staff.orders"), "CREATE"));
        assertFalse(hasAction(menu(defaultMenus, "staff.orders"), "UPDATE"));
        assertEquals("READ_ONLY", menu(defaultMenus, "staff.insights").path("scope").asText());
        assertEquals("READ_ONLY", menu(defaultMenus, "staff.insights").path("maxScope").asText());
        assertEquals(1, menu(defaultMenus, "staff.insights").path("actions").size());
        assertTrue(hasAction(menu(defaultMenus, "staff.insights"), "VIEW"));
        assertEquals("MAINTAIN", menu(defaultMenus, "staff.metrics").path("scope").asText());
        assertEquals("FULL", menu(defaultMenus, "staff.coupons").path("maxScope").asText());
        assertTrue(hasAction(menu(defaultMenus, "staff.coupons"), "DELETE"));
        assertFalse(hasAction(menu(defaultMenus, "staff.coupons"), "UPDATE"));
        assertTrue(menu(defaultMenus, "staff.store").path("required").asBoolean());
        assertEquals("READ_ONLY", menu(defaultMenus, "staff.store").path("scope").asText());
        assertEquals(1, menu(defaultMenus, "staff.store").path("actions").size());
        assertTrue(menu(defaultMenus, "staff.ai").path("required").asBoolean());
        assertEquals("FULL", menu(defaultMenus, "staff.ai").path("scope").asText());
        assertTrue(hasAction(menu(defaultMenus, "staff.ai"), "EXECUTE"));

        mockMvc.perform(get("/api/admin/staff-menus")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/staff-menus")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].menus.length()").value(11));

        mockMvc.perform(get("/api/admin/staff-menus/2")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("staff"))
                .andExpect(jsonPath("$.data.menus.length()").value(11));

        String configuration = """
                {"menus":[
                  {"key":"staff.products","enabled":true,"scope":"MAINTAIN"},
                  {"key":"staff.catalog","enabled":true,"scope":"FULL"},
                  {"key":"staff.tags","enabled":true,"scope":"MAINTAIN"},
                  {"key":"staff.metrics","enabled":true,"scope":"FULL"},
                  {"key":"staff.orders","enabled":false,"scope":"MAINTAIN"},
                  {"key":"staff.inventory","enabled":true,"scope":"MAINTAIN"},
                  {"key":"staff.service","enabled":true,"scope":"MAINTAIN"},
                  {"key":"staff.insights","enabled":true,"scope":"FULL"},
                  {"key":"staff.coupons","enabled":true,"scope":"FULL"},
                  {"key":"staff.store","enabled":false,"scope":"READ_ONLY"},
                  {"key":"staff.ai","enabled":false,"scope":"READ_ONLY"}
                ]}
                """;
        mockMvc.perform(put("/api/admin/staff-menus/2")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(configuration))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.menus[3].scope").value("MAINTAIN"))
                .andExpect(jsonPath("$.data.menus[4].enabled").value(false))
                .andExpect(jsonPath("$.data.menus[7].scope").value("READ_ONLY"))
                .andExpect(jsonPath("$.data.menus[9].enabled").value(true))
                .andExpect(jsonPath("$.data.menus[9].scope").value("READ_ONLY"))
                .andExpect(jsonPath("$.data.menus[10].enabled").value(true))
                .andExpect(jsonPath("$.data.menus[10].scope").value("FULL"));

        JsonNode configured = read(mockMvc.perform(get("/api/staff/menus")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andReturn()).path("data");
        assertFalse(menu(configured, "staff.orders").path("enabled").asBoolean());
        assertEquals(0, menu(configured, "staff.orders").path("actions").size());
        assertEquals("FULL", menu(configured, "staff.catalog").path("scope").asText());
        assertEquals("READ_ONLY", menu(configured, "staff.insights").path("scope").asText());
        assertEquals(1, menu(configured, "staff.insights").path("actions").size());
        assertTrue(hasAction(menu(configured, "staff.insights"), "VIEW"));
        assertFalse(hasAction(menu(configured, "staff.insights"), "CREATE"));
        assertTrue(menu(configured, "staff.store").path("enabled").asBoolean());
        assertEquals("READ_ONLY", menu(configured, "staff.store").path("scope").asText());
        assertTrue(menu(configured, "staff.ai").path("enabled").asBoolean());
        assertEquals("FULL", menu(configured, "staff.ai").path("scope").asText());
        assertTrue(hasAction(menu(configured, "staff.ai"), "EXECUTE"));

        mockMvc.perform(get("/api/staff/orders")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(9601));

        long flowerId = createFlower(staffToken, "菜单权限测试花材");
        mockMvc.perform(delete("/api/staff/catalog/flower-materials/" + flowerId)
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/admin/staff-menus/2")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"menus":[{"key":"staff.catalog","enabled":true,"scope":"MAINTAIN"}]}
                                """))
                .andExpect(status().isOk());

        long secondFlowerId = createFlower(staffToken, "菜单权限测试花材二");
        mockMvc.perform(delete("/api/staff/catalog/flower-materials/" + secondFlowerId)
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(9602));
    }

    @Test
    void staffMenuConfigurationValidationAndServiceUnlockAction() throws Exception {
        String staffToken = login("staff", "staff123");
        String adminToken = login("admin", "admin123");

        mockMvc.perform(put("/api/admin/staff-menus/2")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"menus":[{"key":"staff.unknown","enabled":true,"scope":"FULL"}]}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/admin/staff-menus/2")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"menus":[{"key":"staff.orders","enabled":true,"scope":"OWNER"}]}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/admin/staff-menus/3")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"menus":[{"key":"staff.orders","enabled":true,"scope":"MAINTAIN"}]}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/admin/staff-menus/2")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"menus":[]}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/admin/staff-menus/2")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"menus":[{"key":"staff.service","enabled":true,"scope":"MAINTAIN"}]}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/staff/service/conversations/999999/lock")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/admin/staff-menus/2")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"menus":[{"key":"staff.service","enabled":true,"scope":"READ_ONLY"}]}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/staff/service/conversations/999999/lock")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(9602));
    }

    @Test
    void roleTemplatesSupportCrudValidationAndIsolation() throws Exception {
        String adminToken = login("admin", "admin123");
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");

        mockMvc.perform(get("/api/admin/staff-menu-templates")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/staff-menu-templates")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/staff-menu-templates")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(4))
                .andExpect(jsonPath("$.data[0].name").value("门店店长"))
                .andExpect(jsonPath("$.data[0].menus.length()").value(11));

        String createBody = """
                {"name":"测试模板","description":"  用于测试的模板  ","icon":"flower","tone":"sand",
                 "menus":[{"key":"staff.orders","enabled":true,"scope":"FULL"}]}
                """;
        MvcResult created = mockMvc.perform(post("/api/admin/staff-menu-templates")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("测试模板"))
                .andExpect(jsonPath("$.data.description").value("用于测试的模板"))
                .andExpect(jsonPath("$.data.icon").value("flower"))
                .andExpect(jsonPath("$.data.tone").value("sand"))
                .andExpect(jsonPath("$.data.menus.length()").value(11))
                .andExpect(jsonPath("$.data.menus[0].enabled").value(false))
                .andExpect(jsonPath("$.data.menus[4].enabled").value(true))
                .andExpect(jsonPath("$.data.menus[4].scope").value("MAINTAIN"))
                .andExpect(jsonPath("$.data.menus[9].enabled").value(true))
                .andExpect(jsonPath("$.data.menus[9].scope").value("READ_ONLY"))
                .andExpect(jsonPath("$.data.menus[10].enabled").value(true))
                .andExpect(jsonPath("$.data.menus[10].scope").value("FULL"))
                .andReturn();
        long templateId = read(created).path("data").path("id").asLong();

        mockMvc.perform(post("/api/admin/staff-menu-templates")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9604));

        mockMvc.perform(post("/api/admin/staff-menu-templates")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody
                                .replace("\"测试模板\"", "\"图标校验模板\"")
                                .replace("\"flower\"", "\"unknown-icon\"")))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/admin/staff-menu-templates")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"重复菜单模板","description":"","icon":"shield","tone":"sage",
                                 "menus":[{"key":"staff.orders","enabled":true,"scope":"MAINTAIN"},
                                          {"key":"staff.orders","enabled":false,"scope":"MAINTAIN"}]}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/admin/staff-menu-templates/" + templateId)
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"测试模板·更新","description":"更新后的说明","icon":"headset","tone":"blue",
                                 "menus":[{"key":"staff.orders","enabled":true,"scope":"READ_ONLY"}]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("测试模板·更新"))
                .andExpect(jsonPath("$.data.icon").value("headset"))
                .andExpect(jsonPath("$.data.tone").value("blue"))
                .andExpect(jsonPath("$.data.menus[4].scope").value("READ_ONLY"));

        mockMvc.perform(put("/api/admin/staff-menu-templates/999999")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(9603));

        mockMvc.perform(delete("/api/admin/staff-menu-templates/999999")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(9603));

        mockMvc.perform(delete("/api/admin/staff-menu-templates/" + templateId)
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/staff-menu-templates")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(4));
    }

    @Test
    void staffMenuSaveWritesStructuredOperationDetail() throws Exception {
        String adminToken = login("admin", "admin123");

        mockMvc.perform(put("/api/admin/staff-menus/2")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"menus":[{"key":"staff.orders","enabled":false,"scope":"MAINTAIN"}]}
                                """))
                .andExpect(status().isOk());

        JsonNode records = read(mockMvc.perform(get("/api/admin/operation-logs")
                        .header("Authorization", bearer(adminToken))
                        .param("module", "店员菜单权限")
                        .param("page", "1")
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andReturn()).path("data").path("records");

        JsonNode detail = null;
        for (JsonNode record : records) {
            String params = record.path("requestParams").asText("");
            if (params.contains("STAFF_MENU_CONFIG") && params.contains("\"targetUserId\":2")) {
                detail = objectMapper.readTree(params);
                break;
            }
        }
        assertTrue(detail != null, "未找到店员菜单权限的详细操作记录");
        assertEquals("STAFF_MENU_CONFIG", detail.path("kind").asText());
        assertEquals(2, detail.path("targetUserId").asInt());
        assertEquals(11, detail.path("total").asInt());
        assertEquals(10, detail.path("enabled").asInt());
        assertEquals(2, detail.path("readOnly").asInt());
        assertEquals(6, detail.path("maintain").asInt());
        assertEquals(2, detail.path("full").asInt());
        assertEquals("关闭 1 项", detail.path("summary").asText());
        assertEquals(1, detail.path("changes").size());
        assertEquals("履约工作台", detail.path("changes").get(0).path("label").asText());
        assertEquals("可维护", detail.path("changes").get(0).path("from").asText());
        assertEquals("关闭", detail.path("changes").get(0).path("to").asText());
    }

    private long createFlower(String token, String name) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/staff/catalog/flower-materials")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","latinName":"Menu test","note":"menu test",
                                 "colorHex":"#B23A48","enabled":1,"sortOrder":99}
                                """.formatted(name)))
                .andExpect(status().isOk())
                .andReturn();
        return read(result).path("data").path("id").asLong();
    }

    private JsonNode menu(JsonNode menus, String key) {
        for (JsonNode menu : menus) {
            if (key.equals(menu.path("key").asText())) {
                return menu;
            }
        }
        throw new AssertionError("未找到菜单: " + key);
    }

    private boolean hasAction(JsonNode menu, String action) {
        for (JsonNode item : menu.path("actions")) {
            if (action.equals(item.asText())) {
                return true;
            }
        }
        return false;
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
