package com.flower.ai.service;

import com.flower.ai.config.AiServiceProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;

@Component
public class TokenCostCalculator {

    private static final ZoneId BEIJING = ZoneId.of("Asia/Shanghai");
    private static final LocalTime MORNING_START = LocalTime.of(9, 0);
    private static final LocalTime MORNING_END = LocalTime.of(12, 0);
    private static final LocalTime AFTERNOON_START = LocalTime.of(14, 0);
    private static final LocalTime AFTERNOON_END = LocalTime.of(18, 0);

    private final AiServiceProperties.Pricing pricing;

    @Autowired
    public TokenCostCalculator(AiServiceProperties properties) {
        this(properties.getDeepseek().getPricing());
    }

    TokenCostCalculator(AiServiceProperties.Pricing pricing) {
        this.pricing = pricing;
    }

    public BigDecimal estimate(int promptTokens, int cacheHitTokens, int completionTokens) {
        return estimate(promptTokens, cacheHitTokens, completionTokens, LocalDateTime.now(BEIJING));
    }

    BigDecimal estimate(int promptTokens, int cacheHitTokens, int completionTokens, LocalDateTime at) {
        int prompt = Math.max(0, promptTokens);
        int hit = Math.max(0, Math.min(cacheHitTokens, prompt));
        int miss = prompt - hit;
        int completion = Math.max(0, completionTokens);
        double multiplier = isPeak(at) ? 1.0 : Math.max(0, pricing.getOffPeakMultiplier());
        double cost = (miss * pricing.getInputPer1m()
                + hit * pricing.getCacheHitPer1m()
                + completion * pricing.getOutputPer1m()) / 1_000_000.0 * multiplier;
        return BigDecimal.valueOf(cost).setScale(6, RoundingMode.HALF_UP);
    }

    static boolean isPeak(LocalDateTime at) {
        DayOfWeek day = at.getDayOfWeek();
        if (day == DayOfWeek.SATURDAY || day == DayOfWeek.SUNDAY) {
            return false;
        }
        LocalTime time = at.toLocalTime();
        boolean morning = !time.isBefore(MORNING_START) && time.isBefore(MORNING_END);
        boolean afternoon = !time.isBefore(AFTERNOON_START) && time.isBefore(AFTERNOON_END);
        return morning || afternoon;
    }

    public static BigDecimal defaultEstimate(int promptTokens, int cacheHitTokens, int completionTokens) {
        return new TokenCostCalculator(new AiServiceProperties.Pricing())
                .estimate(promptTokens, cacheHitTokens, completionTokens, LocalDateTime.now(BEIJING));
    }
}
