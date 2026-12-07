package com.flower.mall.module.coupon.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class CouponFestivalVO {

    private Long id;
    private String name;
    private Integer startMonth;
    private Integer startDay;
    private Integer endMonth;
    private Integer endDay;
    private String dateRangeLabel;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
