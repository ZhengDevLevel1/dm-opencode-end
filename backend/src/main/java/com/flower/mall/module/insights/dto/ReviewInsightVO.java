package com.flower.mall.module.insights.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class ReviewInsightVO {

    private Long id;
    private Long productId;
    private String productName;
    private String productImage;
    private int rating;
    private String content;
    private String reply;
    private LocalDateTime createdAt;
}
