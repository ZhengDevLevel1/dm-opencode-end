package com.flower.mall.module.file;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class FileUploadIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void profileAvatarCanBeUpdatedAndCleared() throws Exception {
        String token = login("customer", "customer123");

        mockMvc.perform(put("/api/common/auth/me")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"avatarUrl":"https://cdn.example.com/avatar.png"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.avatarUrl").value("https://cdn.example.com/avatar.png"));

        mockMvc.perform(get("/api/common/auth/me")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.avatarUrl").value("https://cdn.example.com/avatar.png"));

        mockMvc.perform(put("/api/common/auth/me")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"avatarUrl":""}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.avatarUrl").doesNotExist());
    }

    @Test
    void catalogUploadCategoriesAreRestrictedByRole() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");
        String adminToken = login("admin", "admin123");
        MockMultipartFile file = new MockMultipartFile(
                "file", "image.png", "image/png", new byte[]{1, 2, 3, 4});

        mockMvc.perform(multipart("/api/common/files/images")
                        .file(file)
                        .param("category", "product")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));
        mockMvc.perform(multipart("/api/common/files/images")
                        .file(file)
                        .param("category", "flower")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));

        mockMvc.perform(multipart("/api/common/files/images")
                        .file(file)
                        .param("category", "background")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value(8001));
        mockMvc.perform(multipart("/api/common/files/images")
                        .file(file)
                        .param("category", "product")
                        .header("Authorization", bearer(staffToken)))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value(8001));
        mockMvc.perform(multipart("/api/common/files/images")
                        .file(file)
                        .param("category", "flower")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value(8001));

        mockMvc.perform(multipart("/api/common/files/images")
                        .file(file)
                        .param("category", "background"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void uploadIsRejectedWhenMinioIsDisabled() throws Exception {
        String token = login("customer", "customer123");
        MockMultipartFile file = new MockMultipartFile(
                "file", "avatar.png", "image/png", new byte[]{1, 2, 3, 4});

        mockMvc.perform(multipart("/api/common/files/images")
                        .file(file)
                        .param("category", "avatar")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value(8001));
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

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
