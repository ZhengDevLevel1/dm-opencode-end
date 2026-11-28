package com.flower.mall.module.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiProductDraftVO {

    private String draftStatus;
    private Long productId;
    private String name;
    private String category;
    private String flowerMeaning;
    private String occasionTags;
    private String festivalTags;
    private BigDecimal price;
    private BigDecimal originalPrice;
    private Integer stock;
    private String imageUrl;
    private String description;
    private String giftAccessories;
    private String careGuide;
    private String seasonSuitability;
    private String productStatus;
}
