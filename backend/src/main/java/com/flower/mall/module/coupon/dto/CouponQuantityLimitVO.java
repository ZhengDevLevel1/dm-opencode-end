package com.flower.mall.module.coupon.dto;

import lombok.Data;

@Data
public class CouponQuantityLimitVO {

    private long maxQuantity;

    private long maxOrderIssueQuantity;
}
