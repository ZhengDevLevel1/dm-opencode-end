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
public class RetentionRunVO {

    private String table;
    private String label;
    private LocalDateTime before;
    private int archived;
    private int deleted;
    private String fileName;
    private long durationMs;
}
