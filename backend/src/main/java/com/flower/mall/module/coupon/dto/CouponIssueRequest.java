package com.flower.mall.module.coupon.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class CouponIssueRequest {

    @NotNull(message = "请选择要发放的优惠券")
    private Long couponId;

    @Min(value = 1, message = "发放数量至少为1张")
    private Integer quantity;

    @Min(value = 1, message = "领取截止时间至少为1分钟")
    @Max(value = 43200, message = "领取截止时间不能超过30天")
    private Integer claimExpireMinutes;
}
