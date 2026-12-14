package com.flower.mall.module.retention.service;

import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.retention.RetentionTable;
import com.flower.mall.module.retention.dto.RetentionOverviewVO;
import com.flower.mall.module.retention.dto.RetentionPreviewVO;
import com.flower.mall.module.retention.dto.RetentionRunRequest;
import com.flower.mall.module.retention.dto.RetentionRunVO;
import com.flower.mall.module.retention.dto.RetentionTableVO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

@Slf4j
@Service
@RequiredArgsConstructor
public class RetentionService {

    private final RetentionArchiveService archiveService;
    private final AppProperties properties;
    private final AtomicBoolean running = new AtomicBoolean(false);

    public RetentionOverviewVO overview() {
        LocalDateTime now = LocalDateTime.now();
        List<RetentionTableVO> tables = Arrays.stream(RetentionTable.values())
                .map(table -> {
                    int days = retentionDays(table);
                    return RetentionTableVO.builder()
                            .table(table.name())
                            .tableName(table.getTableName())
                            .label(table.getLabel())
                            .timeColumn(table.getTimeColumn())
                            .retentionDays(days)
                            .cutoff(now.minusDays(days))
                            .build();
                })
                .toList();
        return RetentionOverviewVO.builder()
                .enabled(properties.getRetention().isEnabled())
                .schedule(properties.getRetention().getCron())
                .archiveDir(archiveService.archiveDirectory())
                .batchSize(properties.getRetention().getBatchSize())
                .maxRowsPerRun(properties.getRetention().getMaxRowsPerRun())
                .tables(tables)
                .build();
    }

    public RetentionPreviewVO preview(String tableValue, LocalDateTime before) {
        RetentionTable table = requireTable(tableValue);
        validateBefore(before);
        long count = archiveService.count(table, before);
        int maxRows = Math.max(1, properties.getRetention().getMaxRowsPerRun());
        return RetentionPreviewVO.builder()
                .table(table.name())
                .label(table.getLabel())
                .before(before)
                .count(count)
                .maxRowsPerRun(maxRows)
                .allowed(count <= maxRows)
                .build();
    }

    public RetentionRunVO runManual(RetentionRunRequest request) {
        RetentionTable table = requireTable(request.getTable());
        validateBefore(request.getBefore());
        if (!running.compareAndSet(false, true)) {
            throw BusinessException.of(ErrorCode.RETENTION_RUNNING);
        }
        try {
            long count = archiveService.count(table, request.getBefore());
            int maxRows = Math.max(1, properties.getRetention().getMaxRowsPerRun());
            if (count > maxRows) {
                throw BusinessException.of(ErrorCode.RETENTION_LIMIT_EXCEEDED,
                        "待清理 " + count + " 条，超过单次上限 " + maxRows + " 条，请缩小截止时间范围");
            }
            if (count == 0) {
                return RetentionRunVO.builder()
                        .table(table.name())
                        .label(table.getLabel())
                        .before(request.getBefore())
                        .archived(0)
                        .deleted(0)
                        .durationMs(0)
                        .build();
            }
            long startedAt = System.currentTimeMillis();
            RetentionArchiveService.ArchiveResult result = archiveService.archiveAndDelete(
                    table, request.getBefore(), maxRows);
            return RetentionRunVO.builder()
                    .table(table.name())
                    .label(table.getLabel())
                    .before(request.getBefore())
                    .archived(result.archived())
                    .deleted(result.deleted())
                    .fileName(result.fileName())
                    .durationMs(System.currentTimeMillis() - startedAt)
                    .build();
        } finally {
            running.set(false);
        }
    }

    @Scheduled(cron = "${app.retention.cron:0 30 3 * * *}", zone = "Asia/Shanghai")
    public void scheduledCleanup() {
        if (!properties.getRetention().isEnabled()) {
            return;
        }
        if (!running.compareAndSet(false, true)) {
            log.warn("数据保留清理任务正在执行，本次定时任务跳过");
            return;
        }
        try {
            LocalDateTime now = LocalDateTime.now();
            int maxRows = Math.max(1, properties.getRetention().getMaxRowsPerRun());
            for (RetentionTable table : RetentionTable.values()) {
                LocalDateTime before = now.minusDays(retentionDays(table));
                try {
                    long count = archiveService.count(table, before);
                    if (count == 0) {
                        continue;
                    }
                    int limit = (int) Math.min(count, maxRows);
                    RetentionArchiveService.ArchiveResult result =
                            archiveService.archiveAndDelete(table, before, limit);
                    log.info("自动清理 {}：归档 {} 条，删除 {} 条，文件 {}",
                            table.getLabel(), result.archived(), result.deleted(), result.fileName());
                } catch (Exception exception) {
                    log.error("自动清理 {} 失败，已跳过该表", table.getLabel(), exception);
                }
            }
        } finally {
            running.set(false);
        }
    }

    private RetentionTable requireTable(String value) {
        RetentionTable table = RetentionTable.fromValue(value);
        if (table == null) {
            throw BusinessException.of(ErrorCode.RETENTION_TABLE_INVALID);
        }
        return table;
    }

    private void validateBefore(LocalDateTime before) {
        if (before == null) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "请选择截止时间");
        }
        if (before.isAfter(LocalDateTime.now())) {
            throw BusinessException.of(ErrorCode.RETENTION_CUTOFF_INVALID);
        }
    }

    private int retentionDays(RetentionTable table) {
        AppProperties.Retention retention = properties.getRetention();
        int days = switch (table) {
            case OPERATION_LOG -> retention.getOperationLogDays();
            case AI_CALL_LOG -> retention.getAiCallLogDays();
            case RECOMMENDATION_LOG -> retention.getRecommendationLogDays();
            case CUSTOMER_ACTIVITY_EVENT -> retention.getCustomerActivityDays();
            case CUSTOMER_ONLINE_SESSION -> retention.getCustomerOnlineSessionDays();
        };
        return Math.max(1, days);
    }
}
