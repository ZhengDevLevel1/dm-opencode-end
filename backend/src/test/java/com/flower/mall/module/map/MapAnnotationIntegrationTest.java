package com.flower.mall.module.map;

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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class MapAnnotationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void annotationRequiresLogin() throws Exception {
        mockMvc.perform(get("/api/common/map-annotations"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(401));
    }

    @Test
    void annotationsArePersonalAndCanBeDeleted() throws Exception {
        String customerToken = login("customer", "customer123");
        long annotationId = createAnnotation(customerToken, "客户小区门口", "送货时从东门进入");

        mockMvc.perform(get("/api/common/map-annotations")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(annotationId))
                .andExpect(jsonPath("$.data[0].name").value("客户小区门口"))
                .andExpect(jsonPath("$.data[0].note").value("送货时从东门进入"))
                .andExpect(jsonPath("$.data[0].longitude").value(121.4468))
                .andExpect(jsonPath("$.data[0].latitude").value(31.2043));

        String aliceToken = login("alice", "alice123");
        mockMvc.perform(get("/api/common/map-annotations")
                        .header("Authorization", bearer(aliceToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        mockMvc.perform(delete("/api/common/map-annotations/" + annotationId)
                        .header("Authorization", bearer(aliceToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(9301));

        mockMvc.perform(delete("/api/common/map-annotations/" + annotationId)
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/common/map-annotations")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));
    }

    @Test
    void annotationRejectsInvalidPayload() throws Exception {
        String token = login("customer", "customer123");
        mockMvc.perform(post("/api/common/map-annotations")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"","longitude":181,"latitude":31.2}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));
    }

    private long createAnnotation(String token, String name, String note) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/common/map-annotations")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","note":"%s","longitude":121.4468,"latitude":31.2043}
                                """.formatted(name, note)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value(name))
                .andReturn();
        return read(result).path("data").path("id").asLong();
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
