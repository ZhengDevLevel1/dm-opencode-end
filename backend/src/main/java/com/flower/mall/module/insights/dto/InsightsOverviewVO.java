package com.flower.mall.module.insights.dto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Data
@Builder
public class InsightsOverviewVO {

    private LocalDate startDate;
    private LocalDate endDate;
    private long totalCustomers;
    private long activeCustomers;
    private long onlineCustomers;
    private BigDecimal onlineRate;
    private long avgOnlineMinutes;
    private long totalViews;
    private long totalClicks;
    private long favoriteCount;
    private long cartItemCount;
    private long reviewCount;
    private List<ProductInsightVO> topViewedProducts;
    private List<ProductInsightVO> topClickedProducts;
}
