package com.flower.mall.module.retention.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RetentionScheduleRequest {

    @NotBlank(message = "请输入自动清理周期")
    @Size(max = 64, message = "自动清理周期不能超过64个字符")
    private String schedule;
}
