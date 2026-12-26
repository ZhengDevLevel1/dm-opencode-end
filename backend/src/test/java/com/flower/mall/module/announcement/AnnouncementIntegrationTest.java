package com.flower.mall.module.announcement;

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
class AnnouncementIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void activeAnnouncementLimitIsEnforcedForCreateAndUpdate() throws Exception {
        seedActive(7);
        String token = login("admin", "admin123");

        mockMvc.perform(post("/api/admin/announcements")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload("第八条公告", true)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9801));
        assertThat(activeCount()).isEqualTo(7);

        MvcResult created = mockMvc.perform(post("/api/admin/announcements")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload("暂不展示的公告", false)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(false))
                .andReturn();
        long disabledId = read(created).path("data").path("id").asLong();

        mockMvc.perform(put("/api/admin/announcements/" + disabledId)
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload("尝试开启展示", true)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9801));
        assertThat(activeCount()).isEqualTo(7);

        long activeId = jdbcTemplate.queryForObject(
                "SELECT MIN(id) FROM announcement WHERE enabled = 1", Long.class);
        mockMvc.perform(put("/api/admin/announcements/" + activeId)
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload("更新已展示公告", true)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("更新已展示公告"));
        assertThat(activeCount()).isEqualTo(7);
    }

    @Test
    void disablingAnAnnouncementFreesCapacity() throws Exception {
        seedActive(7);
        String token = login("admin", "admin123");
        long activeId = jdbcTemplate.queryForObject(
                "SELECT MIN(id) FROM announcement WHERE enabled = 1", Long.class);

        mockMvc.perform(put("/api/admin/announcements/" + activeId)
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload("停用一条公告", false)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(false));
        assertThat(activeCount()).isEqualTo(6);

        mockMvc.perform(post("/api/admin/announcements")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload("补位展示公告", true)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(true));
        assertThat(activeCount()).isEqualTo(7);
    }

    @Test
    void publicListReturnsAtMostSevenActiveAnnouncements() throws Exception {
        seedActive(8);

        mockMvc.perform(get("/api/public/announcements"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(7));
    }

    private void seedActive(int count) {
        for (int index = 1; index <= count; index++) {
            jdbcTemplate.update("""
                    INSERT INTO announcement (title, content, category, enabled, pinned, hot, view_count)
                    VALUES (?, ?, 'store', 1, 0, 0, 0)
                    """, "展示公告" + index, "公告内容" + index);
        }
    }

    private long activeCount() {
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM announcement WHERE enabled = 1", Long.class);
        return count == null ? 0 : count;
    }

    private String payload(String title, boolean enabled) {
        return """
                {"title":"%s","content":"公告内容","category":"store","enabled":%s}
                """.formatted(title, enabled);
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
