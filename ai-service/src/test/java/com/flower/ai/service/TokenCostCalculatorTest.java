package com.flower.ai.service;

import com.flower.ai.config.AiServiceProperties;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

class TokenCostCalculatorTest {

    private final TokenCostCalculator calculator =
            new TokenCostCalculator(new AiServiceProperties.Pricing());

    @Test
    void chargesPeakMissAndOutputPricesOnWeekdayMorning() {
        BigDecimal cost = calculator.estimate(1000, 0, 500,
                LocalDateTime.of(2026, 11, 27, 10, 0));

        assertThat(cost).isEqualByComparingTo("0.006000");
    }

    @Test
    void appliesOffPeakHalfPriceAtNightAndWeekends() {
        assertThat(calculator.estimate(1000, 0, 500,
                LocalDateTime.of(2026, 11, 27, 20, 0)))
                .isEqualByComparingTo("0.003000");
        assertThat(calculator.estimate(1000, 0, 500,
                LocalDateTime.of(2026, 11, 28, 10, 0)))
                .isEqualByComparingTo("0.003000");
    }

    @Test
    void separatesCacheHitTokensFromMissTokens() {
        BigDecimal cost = calculator.estimate(1000, 800, 500,
                LocalDateTime.of(2026, 11, 27, 10, 0));

        assertThat(cost).isEqualByComparingTo("0.004432");
    }

    @Test
    void treatsPeakWindowBoundariesAsOffPeak() {
        assertThat(TokenCostCalculator.isPeak(LocalDateTime.of(2026, 11, 27, 8, 59))).isFalse();
        assertThat(TokenCostCalculator.isPeak(LocalDateTime.of(2026, 11, 27, 9, 0))).isTrue();
        assertThat(TokenCostCalculator.isPeak(LocalDateTime.of(2026, 11, 27, 12, 0))).isFalse();
        assertThat(TokenCostCalculator.isPeak(LocalDateTime.of(2026, 11, 27, 14, 0))).isTrue();
        assertThat(TokenCostCalculator.isPeak(LocalDateTime.of(2026, 11, 27, 18, 0))).isFalse();
    }

    @Test
    void emptyUsageCostsNothing() {
        assertThat(calculator.estimate(0, 0, 0,
                LocalDateTime.of(2026, 11, 27, 10, 0)))
                .isEqualByComparingTo("0.000000");
    }
}
