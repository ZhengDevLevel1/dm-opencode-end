package com.flower.mall.module.feedback;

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
class FeedbackIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void customerSubmitsAndAdminHandlesFeedback() throws Exception {
        String adminToken = login("admin", "admin123");
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");

        mockMvc.perform(post("/api/customer/feedback")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"   \"}"))
                .andExpect(status().isBadRequest());

        MvcResult created = mockMvc.perform(post("/api/customer/feedback")
                        .header("Authorization", bearer(customerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"  希望结算页可以备注配送偏好  ","contact":" 13900000003 "}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("customer"))
                .andExpect(jsonPath("$.data.nickname").value("小玫"))
                .andExpect(jsonPath("$.data.role").value("CUSTOMER"))
                .andExpect(jsonPath("$.data.content").value("希望结算页可以备注配送偏好"))
                .andExpect(jsonPath("$.data.contact").value("13900000003"))
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.handledAt").doesNotExist())
                .andReturn();
        long feedbackId = read(created).path("data").path("id").asLong();

        mockMvc.perform(get("/api/admin/feedback")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/feedback")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/feedback")
                        .header("Authorization", bearer(adminToken))
                        .param("keyword", "配送偏好")
                        .param("status", "PENDING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.records[0].id").value(feedbackId))
                .andExpect(jsonPath("$.data.records[0].username").value("customer"));

        mockMvc.perform(get("/api/admin/feedback")
                        .header("Authorization", bearer(adminToken))
                        .param("status", "HANDLED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(0));

        mockMvc.perform(get("/api/admin/feedback")
                        .header("Authorization", bearer(adminToken))
                        .param("status", "UNKNOWN"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(9711));

        mockMvc.perform(put("/api/admin/feedback/" + feedbackId + "/status")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"HANDLED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("HANDLED"))
                .andExpect(jsonPath("$.data.handledBy").value(1))
                .andExpect(jsonPath("$.data.handledByName").value("系统管理员"))
                .andExpect(jsonPath("$.data.handledAt").isNotEmpty());

        mockMvc.perform(put("/api/admin/feedback/" + feedbackId + "/status")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PENDING\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.handledBy").doesNotExist())
                .andExpect(jsonPath("$.data.handledByName").doesNotExist())
                .andExpect(jsonPath("$.data.handledAt").doesNotExist());

        mockMvc.perform(delete("/api/admin/feedback/" + feedbackId)
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/admin/feedback/" + feedbackId)
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(9710));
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
