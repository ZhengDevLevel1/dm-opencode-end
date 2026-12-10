package com.flower.mall.module.ai.dto;

import com.flower.mall.module.recommendation.dto.RecommendationAdviceMetricsVO;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiWeightAdviceVO {
    private Long adviceId;
    private String scene;
    @Builder.Default
    private Map<String, Double> currentWeights = new LinkedHashMap<>();
    @Builder.Default
    private Map<String, Double> suggestedWeights = new LinkedHashMap<>();
    private String reason;
    private double confidence;
    @Builder.Default
    private List<String> guardrails = List.of();
    @Builder.Default
    private List<String> evidence = List.of();
    private LocalDate windowStart;
    private LocalDate windowEnd;
    private String dataQuality;
    private RecommendationAdviceMetricsVO signals;
    private boolean degraded;
    private String fallbackReason;
}
