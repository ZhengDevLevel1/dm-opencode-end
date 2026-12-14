package com.flower.mall.module.retention.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RetentionOverviewVO {

    private boolean enabled;
    private String schedule;
    private String archiveDir;
    private int batchSize;
    private int maxRowsPerRun;
    private List<RetentionTableVO> tables;
}
