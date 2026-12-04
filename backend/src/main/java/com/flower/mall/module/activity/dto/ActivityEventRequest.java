package com.flower.mall.module.activity.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class ActivityEventRequest {

    private String sessionKey;

    @NotBlank(message = "行为类型不能为空")
    private String eventType;

    @NotNull(message = "商品不能为空")
    private Long productId;
}
