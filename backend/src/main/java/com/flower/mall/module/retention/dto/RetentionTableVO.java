package com.flower.mall.module.retention.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RetentionTableVO {

    private String table;
    private String tableName;
    private String label;
    private String timeColumn;
    private int retentionDays;
    private LocalDateTime cutoff;
    private long pendingCount;
    private boolean autoSelected;
}
