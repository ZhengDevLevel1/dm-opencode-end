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
public class RetentionArchiveVO {

    private String table;
    private String tableLabel;
    private String fileName;
    private long sizeBytes;
    private LocalDateTime modifiedAt;
}
