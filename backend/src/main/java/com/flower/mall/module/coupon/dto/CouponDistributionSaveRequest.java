package com.flower.mall.module.coupon.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class CouponDistributionSaveRequest {

    @NotNull(message = "请选择要发放的优惠券")
    private Long couponId;

    @Size(max = 100, message = "发放标题不能超过100字")
    private String title;

    private String audienceType;

    @Min(value = 1, message = "领取截止时间至少1分钟")
    @Max(value = 43200, message = "领取截止时间不能超过30天")
    private Integer claimExpireMinutes;

    @Min(value = 1, message = "发放总数量至少为1张")
    private Integer quantity;

    private List<Long> userIds;

    @Size(max = 200, message = "备注不能超过200字")
    private String remark;
}
