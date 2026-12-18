package com.flower.ai.db;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Repository
public class CatalogRepository {

    private final JdbcTemplate jdbcTemplate;

    public CatalogRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<ProductRow> onSaleProducts() {
        return jdbcTemplate.query("""
                SELECT id, name, category, flower_meaning, occasion_tags, festival_tags,
                       description, season_suitability, price, sales_count, rating_avg
                FROM product
                WHERE status = 'ON_SALE' AND deleted_at IS NULL
                ORDER BY sales_count DESC, id ASC
                """, (rs, rowNum) -> new ProductRow(
                rs.getLong("id"),
                rs.getString("name"),
                rs.getString("category"),
                rs.getString("flower_meaning"),
                rs.getString("occasion_tags"),
                rs.getString("festival_tags"),
                rs.getString("description"),
                rs.getString("season_suitability"),
                rs.getBigDecimal("price"),
                rs.getInt("sales_count"),
                rs.getBigDecimal("rating_avg")));
    }

    public List<ProductRow> productsByIds(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        String placeholders = String.join(",", ids.stream().map(id -> "?").toList());
        return jdbcTemplate.query("""
                SELECT id, name, category, flower_meaning, occasion_tags, festival_tags,
                       description, season_suitability, price, sales_count, rating_avg
                FROM product
                WHERE status = 'ON_SALE' AND deleted_at IS NULL AND id IN (%s)
                """.formatted(placeholders), (rs, rowNum) -> new ProductRow(
                rs.getLong("id"),
                rs.getString("name"),
                rs.getString("category"),
                rs.getString("flower_meaning"),
                rs.getString("occasion_tags"),
                rs.getString("festival_tags"),
                rs.getString("description"),
                rs.getString("season_suitability"),
                rs.getBigDecimal("price"),
                rs.getInt("sales_count"),
                rs.getBigDecimal("rating_avg")), ids.toArray());
    }

    public ProductRow product(Long id) {
        List<ProductRow> rows = productsByIds(List.of(id));
        return rows.isEmpty() ? null : rows.get(0);
    }

    public List<ProductRow> searchProducts(String keyword, int limit) {
        if (keyword == null || keyword.isBlank()) {
            return onSaleProducts().stream().limit(Math.max(1, limit)).toList();
        }
        String like = "%" + keyword.trim() + "%";
        return jdbcTemplate.query("""
                SELECT id, name, category, flower_meaning, occasion_tags, festival_tags,
                       description, season_suitability, price, sales_count, rating_avg
                FROM product
                WHERE status = 'ON_SALE' AND deleted_at IS NULL
                  AND (name LIKE ? OR category LIKE ? OR flower_meaning LIKE ?
                       OR occasion_tags LIKE ? OR festival_tags LIKE ? OR description LIKE ?)
                ORDER BY sales_count DESC, id ASC
                LIMIT ?
                """, (rs, rowNum) -> new ProductRow(
                rs.getLong("id"),
                rs.getString("name"),
                rs.getString("category"),
                rs.getString("flower_meaning"),
                rs.getString("occasion_tags"),
                rs.getString("festival_tags"),
                rs.getString("description"),
                rs.getString("season_suitability"),
                rs.getBigDecimal("price"),
                rs.getInt("sales_count"),
                rs.getBigDecimal("rating_avg")),
                like, like, like, like, like, like, Math.max(1, limit));
    }

    public List<KnowledgeRow> searchKnowledge(String keyword, int limit) {
        return searchKnowledge(keyword, limit, "MALL");
    }

    public List<KnowledgeRow> searchKnowledge(String keyword, int limit, String assistantScope) {
        if (keyword == null || keyword.isBlank()) {
            return knowledgeDocuments(assistantScope).stream().limit(Math.max(1, limit)).toList();
        }
        String like = "%" + keyword.trim() + "%";
        String scope = scopePattern(assistantScope);
        return jdbcTemplate.query("""
                SELECT id, title, category, content, source, assistant_scopes
                FROM ai_knowledge_document
                WHERE enabled = 1
                  AND CONCAT(',', assistant_scopes, ',') LIKE ?
                  AND (title LIKE ? OR category LIKE ? OR content LIKE ?)
                ORDER BY id ASC
                LIMIT ?
                """, (rs, rowNum) -> knowledgeRow(rs),
                scope, like, like, like, Math.max(1, limit));
    }

    public List<KnowledgeRow> knowledgeDocuments() {
        return jdbcTemplate.query("""
                SELECT id, title, category, content, source, assistant_scopes
                FROM ai_knowledge_document
                WHERE enabled = 1
                ORDER BY id ASC
                """, (rs, rowNum) -> knowledgeRow(rs));
    }

    public List<KnowledgeRow> knowledgeDocuments(String assistantScope) {
        return jdbcTemplate.query("""
                SELECT id, title, category, content, source, assistant_scopes
                FROM ai_knowledge_document
                WHERE enabled = 1
                  AND CONCAT(',', assistant_scopes, ',') LIKE ?
                ORDER BY id ASC
                """, (rs, rowNum) -> knowledgeRow(rs), scopePattern(assistantScope));
    }

    public List<KnowledgeRow> knowledgeByIds(Collection<Long> ids, String assistantScope) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        String placeholders = String.join(",", ids.stream().map(id -> "?").toList());
        List<Object> args = new ArrayList<>();
        args.add(scopePattern(assistantScope));
        args.addAll(ids);
        return jdbcTemplate.query("""
                SELECT id, title, category, content, source, assistant_scopes
                FROM ai_knowledge_document
                WHERE enabled = 1
                  AND CONCAT(',', assistant_scopes, ',') LIKE ?
                  AND id IN (%s)
                ORDER BY id ASC
                """.formatted(placeholders), (rs, rowNum) -> knowledgeRow(rs), args.toArray());
    }

    private static KnowledgeRow knowledgeRow(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new KnowledgeRow(
                rs.getLong("id"),
                rs.getString("title"),
                rs.getString("category"),
                rs.getString("content"),
                rs.getString("source"),
                rs.getString("assistant_scopes"));
    }

    private static String scopePattern(String assistantScope) {
        String scope = assistantScope == null || assistantScope.isBlank()
                ? "MALL" : assistantScope.trim().toUpperCase();
        return "%," + scope + ",%";
    }

    public Map<Long, ProductRow> productMap(Collection<Long> ids) {
        Map<Long, ProductRow> map = new LinkedHashMap<>();
        for (ProductRow row : productsByIds(ids)) {
            map.put(row.id(), row);
        }
        return map;
    }

    public record ProductRow(long id, String name, String category, String flowerMeaning,
                             String occasionTags, String festivalTags, String description,
                             String seasonSuitability, java.math.BigDecimal price,
                             int salesCount, java.math.BigDecimal ratingAvg) {

        public String text() {
            List<String> parts = new ArrayList<>();
            add(parts, name);
            add(parts, category);
            add(parts, flowerMeaning);
            add(parts, occasionTags);
            add(parts, festivalTags);
            add(parts, description);
            add(parts, seasonSuitability);
            return String.join("；", parts);
        }

        private static void add(List<String> parts, String value) {
            if (value != null && !value.isBlank()) {
                parts.add(value.trim());
            }
        }
    }

    public record KnowledgeRow(long id, String title, String category, String content,
                               String source, String assistantScopes) {
        public String text() {
            return title + "；" + category + "；" + content;
        }
    }
}
