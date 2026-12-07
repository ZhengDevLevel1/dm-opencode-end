package com.flower.mall.module.coupon.dto;

import lombok.Data;

@Data
public class CouponQuantityStat {

    private Long couponId;
    private long totalQuantity;
    private long remainingQuantity;
}
