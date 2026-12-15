package com.flower.mall.module.retention.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class RetentionEnabledRequest {

    @NotNull(message = "请选择是否开启自动清理")
    private Boolean enabled;
}
