package com.flower.mall.module.insights.dto;

import lombok.Data;

@Data
public class UserMetricCountRow {

    private Long userId;
    private long metricCount;
}
