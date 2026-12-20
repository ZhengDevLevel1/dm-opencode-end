package com.flower.mall.module.ai.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class AiCallLogServiceTest {

    @Autowired
    private AiCallLogService service;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void costQueriesAggregateSinceCutoffInDatabase() {
        jdbcTemplate.update("DELETE FROM ai_call_log");
        LocalDateTime todayStart = LocalDateTime.now().toLocalDate().atStartOfDay();
        insertCost("cost-now", new BigDecimal("0.125000"), todayStart.plusHours(1));
        insertCost("cost-yesterday", new BigDecimal("0.250000"), todayStart.minusHours(1));
        insertCost("cost-old", new BigDecimal("0.500000"), todayStart.minusDays(40));

        assertThat(service.todayCost()).isEqualByComparingTo("0.125000");
        BigDecimal expectedMonth = new BigDecimal("0.125000");
        if (todayStart.getDayOfMonth() > 1) {
            expectedMonth = expectedMonth.add(new BigDecimal("0.250000"));
        }
        assertThat(service.monthCost()).isEqualByComparingTo(expectedMonth);
    }

    @Test
    void costQueriesReturnZeroWithoutLogs() {
        jdbcTemplate.update("DELETE FROM ai_call_log");

        assertThat(service.todayCost()).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(service.monthCost()).isEqualByComparingTo(BigDecimal.ZERO);
    }

    private void insertCost(String requestId, BigDecimal cost, LocalDateTime createdAt) {
        jdbcTemplate.update("""
                INSERT INTO ai_call_log (request_id, scene, status, estimated_cost, created_at)
                VALUES (?, 'CHAT', 'SUCCESS', ?, ?)
                """, requestId, cost, Timestamp.valueOf(createdAt));
    }
}
