package com.flower.mall.module.ai.dto;

import com.flower.mall.module.product.dto.ProductSpecSaveRequest;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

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
    private List<Long> flowerMaterialIds;
    private List<ProductSpecSaveRequest> specs;
    private String description;
    private String giftAccessories;
    private String careGuide;
    private String seasonSuitability;
    private String productStatus;
}
