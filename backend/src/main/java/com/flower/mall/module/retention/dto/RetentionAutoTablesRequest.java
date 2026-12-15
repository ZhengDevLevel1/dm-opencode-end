package com.flower.mall.module.retention.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

@Data
public class RetentionAutoTablesRequest {

    @NotNull(message = "请选择自动清理数据表")
    private List<String> tables;
}
