package com.flower.mall.module.recommendation.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@TableName("recommendation_advice_log")
public class RecommendationAdviceLog {

    @TableId(type = IdType.AUTO)
    private Long id;

    private String scene;

    private Integer days;

    private LocalDate windowStart;

    private LocalDate windowEnd;

    private String currentWeightsJson;

    private String suggestedWeightsJson;

    private String signalsJson;

    private String reason;

    private Double confidence;

    private String guardrailsJson;

    private String evidenceJson;

    private String status;

    private Boolean degraded;

    private String fallbackReason;

    private Long createdBy;

    private LocalDateTime createdAt;

    private Boolean applied;

    private LocalDateTime appliedAt;

    private Long appliedBy;
}
