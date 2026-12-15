package com.flower.mall.module.retention.dto;

import jakarta.validation.constraints.NotEmpty;
import lombok.Data;

import java.util.Map;

@Data
public class RetentionDaysRequest {

    @NotEmpty(message = "请设置保留天数")
    private Map<String, Integer> days;
}
