package com.flower.mall.module.insights.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class ProductInsightVO {

    private Long productId;
    private String name;
    private String imageUrl;
    private long count;
    private LocalDateTime lastActiveAt;
}
