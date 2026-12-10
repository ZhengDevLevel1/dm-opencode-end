package com.flower.mall.module.recommendation.dto;

import lombok.Data;

@Data
public class RecommendationSignalRow {

    private Long productId;
    private String productName;
    private long signalCount;
}
