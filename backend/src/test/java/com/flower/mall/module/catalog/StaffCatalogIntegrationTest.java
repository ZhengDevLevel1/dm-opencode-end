package com.flower.mall.module.catalog;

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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class StaffCatalogIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void staffCanListCreateAndUpdateFlowerMaterialsAndWrapColors() throws Exception {
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");

        mockMvc.perform(get("/api/staff/catalog/flower-materials")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/staff/catalog/flower-materials")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(flowerPayload("顾客不能新增的花材", 1, 15)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/staff/catalog/flower-materials")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").isString());

        long flowerId = createFlower(staffToken, "店员测试花材", 1, 90);
        mockMvc.perform(put("/api/staff/catalog/flower-materials/" + flowerId)
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(flowerPayload("店员测试花材·改", 0, 95)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("店员测试花材·改"))
                .andExpect(jsonPath("$.data.enabled").value(false));

        JsonNode flowers = read(mockMvc.perform(get("/api/staff/catalog/flower-materials")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andReturn()).path("data");
        JsonNode updatedFlower = findById(flowers, flowerId);
        assertEquals("店员测试花材·改", updatedFlower.path("name").asText());
        assertFalse(updatedFlower.path("enabled").asBoolean());
        assertEquals(95, updatedFlower.path("sortOrder").asInt());

        long wrapId = createWrap(staffToken, "店员测试色系", "#A1B2C3", 1, 90);
        mockMvc.perform(put("/api/staff/catalog/wrap-colors/" + wrapId)
                        .header("Authorization", bearer(staffToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(wrapPayload("店员测试色系·改", "#C3B2A1", 0, 95)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("店员测试色系·改"))
                .andExpect(jsonPath("$.data.enabled").value(false));

        JsonNode wraps = read(mockMvc.perform(get("/api/staff/catalog/wrap-colors")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isOk())
                .andReturn()).path("data");
        JsonNode updatedWrap = findById(wraps, wrapId);
        assertEquals("店员测试色系·改", updatedWrap.path("name").asText());
        assertFalse(updatedWrap.path("enabled").asBoolean());
        assertEquals("#C3B2A1", updatedWrap.path("hex").asText());

        String adminToken = login("admin", "admin123");
        mockMvc.perform(get("/api/staff/catalog/wrap-colors")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk());
    }

    private long createFlower(String token, String name, int enabled, int sortOrder) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/staff/catalog/flower-materials")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(flowerPayload(name, enabled, sortOrder)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").isNumber())
                .andReturn();
        return read(result).path("data").path("id").asLong();
    }

    private long createWrap(String token, String name, String hex, int enabled, int sortOrder)
            throws Exception {
        MvcResult result = mockMvc.perform(post("/api/staff/catalog/wrap-colors")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(wrapPayload(name, hex, enabled, sortOrder)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").isNumber())
                .andReturn();
        return read(result).path("data").path("id").asLong();
    }

    private String flowerPayload(String name, int enabled, int sortOrder) {
        return """
                {"name":"%s","latinName":"Test material","note":"店员维护测试",
                 "colorHex":"#B23A48","enabled":%d,"sortOrder":%d}
                """.formatted(name, enabled, sortOrder);
    }

    private String wrapPayload(String name, String hex, int enabled, int sortOrder) {
        return """
                {"name":"%s","hex":"%s","ringHex":"#DDDDDD","description":"店员维护测试",
                 "enabled":%d,"sortOrder":%d}
                """.formatted(name, hex, enabled, sortOrder);
    }

    private JsonNode findById(JsonNode array, long id) {
        for (JsonNode node : array) {
            if (node.path("id").asLong() == id) {
                return node;
            }
        }
        throw new AssertionError("未找到 id=" + id + " 的记录");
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
