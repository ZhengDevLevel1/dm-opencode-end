package com.flower.mall.module.recommendation.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecommendationAdviceHistoryVO {

    private Long id;
    private String scene;
    private String sceneLabel;
    private Integer days;
    private LocalDate windowStart;
    private LocalDate windowEnd;
    @Builder.Default
    private Map<String, Double> currentWeights = new LinkedHashMap<>();
    @Builder.Default
    private Map<String, Double> suggestedWeights = new LinkedHashMap<>();
    private String dataQuality;
    private String reason;
    private double confidence;
    @Builder.Default
    private List<String> guardrails = List.of();
    @Builder.Default
    private List<String> evidence = List.of();
    private String status;
    private boolean degraded;
    private String fallbackReason;
    private Long createdBy;
    private LocalDateTime createdAt;
    private boolean applied;
    private LocalDateTime appliedAt;
    private Long appliedBy;
}
