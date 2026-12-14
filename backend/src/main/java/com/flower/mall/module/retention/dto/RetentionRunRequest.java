package com.flower.mall.module.retention.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class RetentionRunRequest {

    @NotBlank(message = "请选择要清理的数据表")
    private String table;

    @NotNull(message = "请选择截止时间")
    private LocalDateTime before;
}
