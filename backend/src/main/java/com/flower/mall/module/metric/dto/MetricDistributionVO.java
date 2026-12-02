package com.flower.mall.module.metric.dto;

import lombok.Data;

@Data
public class MetricDistributionVO {

    private long totalProducts;
    private long priceLow;
    private long priceMid;
    private long priceHigh;
    private long stockLow;
    private long stockSufficient;
    private long stockOverstock;
}
