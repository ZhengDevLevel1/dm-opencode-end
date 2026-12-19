package com.flower.mall.module.order.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class QuickRefundRequest {

    @Size(max = 200, message = "退款原因不能超过200个字符")
    private String reason;
}
