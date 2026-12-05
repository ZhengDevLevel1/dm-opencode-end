package com.flower.mall.module.coupon.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class CouponIssueRequest {

    @NotNull(message = "请选择要发放的优惠券")
    private Long couponId;

    private Integer claimExpireMinutes;
}
