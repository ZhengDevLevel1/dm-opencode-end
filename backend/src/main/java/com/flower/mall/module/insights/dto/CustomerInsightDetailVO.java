package com.flower.mall.module.insights.dto;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class CustomerInsightDetailVO {

    private CustomerInsightVO customer;
    private List<ProductInsightVO> viewedProducts;
    private List<ProductInsightVO> clickedProducts;
    private List<FavoriteInsightVO> favoriteProducts;
    private List<CartInsightVO> cartItems;
    private List<ReviewInsightVO> reviews;
}
