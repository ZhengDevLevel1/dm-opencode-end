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
public class RetentionPreviewVO {

    private String table;
    private String label;
    private LocalDateTime before;
    private long count;
    private int maxRowsPerRun;
    private boolean allowed;
}
