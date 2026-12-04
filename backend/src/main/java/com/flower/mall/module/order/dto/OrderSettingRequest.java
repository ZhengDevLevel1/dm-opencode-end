package com.flower.mall.module.order.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class OrderSettingRequest {

    @NotNull(message = "支付时限不能为空")
    @Min(value = 1, message = "支付时限不能少于1分钟")
    @Max(value = 1440, message = "支付时限不能超过1440分钟")
    private Integer paymentTimeoutMinutes;
}
