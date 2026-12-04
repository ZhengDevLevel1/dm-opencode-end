package com.flower.mall.module.insights.dto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
public class CartInsightVO {

    private Long productId;
    private String name;
    private String imageUrl;
    private BigDecimal price;
    private int quantity;
    private LocalDateTime createdAt;
}
