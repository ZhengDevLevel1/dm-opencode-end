package com.flower.mall.module.favorite;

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
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class FavoriteIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void favoritesRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/customer/favorites"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(401));
        mockMvc.perform(post("/api/customer/favorites/1"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(401));
        mockMvc.perform(delete("/api/customer/favorites/1"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(401));
    }

    @Test
    void favoritesAddListRemoveAreIdempotentAndIsolatedPerUser() throws Exception {
        String customerToken = login("customer", "customer123");
        String aliceToken = login("alice", "alice123");

        assertThat(favoriteIds(customerToken)).containsExactly(8L, 6L, 1L);
        assertThat(favoriteIds(aliceToken)).containsExactly(8L, 11L, 3L);

        MvcResult added = mockMvc.perform(post("/api/customer/favorites/2")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andReturn();
        assertThat(read(added).has("data")).isFalse();

        mockMvc.perform(post("/api/customer/favorites/2")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk());
        assertThat(favoriteCount(3L, 2L)).isEqualTo(1);
        assertThat(favoriteIds(customerToken)).containsExactly(2L, 8L, 6L, 1L);

        mockMvc.perform(post("/api/customer/favorites/2")
                        .header("Authorization", bearer(aliceToken)))
                .andExpect(status().isOk());
        assertThat(favoriteIds(aliceToken)).containsExactly(2L, 8L, 11L, 3L);
        assertThat(favoriteCount(4L, 2L)).isEqualTo(1);

        mockMvc.perform(delete("/api/customer/favorites/2")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));
        mockMvc.perform(delete("/api/customer/favorites/2")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk());
        assertThat(favoriteIds(customerToken)).containsExactly(8L, 6L, 1L);
        assertThat(favoriteIds(aliceToken)).containsExactly(2L, 8L, 11L, 3L);

        mockMvc.perform(delete("/api/customer/favorites/6")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isOk());
        assertThat(favoriteIds(customerToken)).containsExactly(8L, 1L);

        jdbcTemplate.update("INSERT INTO user_favorite (user_id, product_id) VALUES (3, 15)");
        assertThat(favoriteIds(customerToken)).containsExactly(8L, 1L);
    }

    @Test
    void favoritesRejectOffShelfAndMissingProducts() throws Exception {
        String customerToken = login("customer", "customer123");

        mockMvc.perform(post("/api/customer/favorites/15")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(2002));
        mockMvc.perform(post("/api/customer/favorites/999999")
                        .header("Authorization", bearer(customerToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(2001));

        assertThat(favoriteCount(3L, 15L)).isZero();
        assertThat(favoriteCount(3L, 999999L)).isZero();
        assertThat(favoriteIds(customerToken)).containsExactly(8L, 6L, 1L);
    }

    private long favoriteCount(Long userId, Long productId) {
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM user_favorite WHERE user_id = ? AND product_id = ?",
                Long.class, userId, productId);
        return count == null ? 0 : count;
    }

    private List<Long> favoriteIds(String token) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/customer/favorites")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andReturn();
        JsonNode data = read(result).path("data");
        List<Long> ids = new ArrayList<>();
        for (JsonNode product : data) {
            ids.add(product.path("id").asLong());
            assertThat(product.path("status").asText()).isEqualTo("ON_SALE");
        }
        return ids;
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
