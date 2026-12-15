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
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;

@Slf4j
@Service
@RequiredArgsConstructor
public class RetentionService {

    private static final ZoneId SCHEDULE_ZONE = ZoneId.of("Asia/Shanghai");

    private final RetentionArchiveService archiveService;
    private final RetentionSettingService settingService;
    private final AppProperties properties;
    private final AtomicBoolean running = new AtomicBoolean(false);

    public RetentionOverviewVO overview() {
        LocalDateTime now = LocalDateTime.now();
        Map<RetentionTable, Integer> retentionDays = settingService.retentionDays();
        Set<RetentionTable> selectedAutoTables =
                new HashSet<>(settingService.selectedAutoTables());
        Map<RetentionTable, Long> pendingCounts = new EnumMap<>(RetentionTable.class);
        for (RetentionTable table : RetentionTable.values()) {
            int days = retentionDays.getOrDefault(table, 1);
            pendingCounts.put(table, archiveService.count(table, now.minusDays(days)));
        }
        List<RetentionTableVO> tables = RetentionTable.autoTables().stream()
                .map(table -> toTableVO(table, now, retentionDays.getOrDefault(table, 1),
                        pendingCounts.getOrDefault(table, 0L), selectedAutoTables.contains(table)))
                .toList();
        List<RetentionTableVO> manualTables = Arrays.stream(RetentionTable.values())
                .map(table -> toTableVO(table, now, retentionDays.getOrDefault(table, 1),
                        pendingCounts.getOrDefault(table, 0L), selectedAutoTables.contains(table)))
                .toList();
        String schedule = settingService.schedule();
        boolean enabled = settingService.autoCleanupEnabled();
        return RetentionOverviewVO.builder()
                .enabled(enabled)
                .schedule(schedule)
                .nextRunAt(enabled && !selectedAutoTables.isEmpty() ? nextRunAt(schedule) : null)
                .archiveDir(archiveService.archiveDirectory())
                .batchSize(properties.getRetention().getBatchSize())
                .maxRowsPerRun(properties.getRetention().getMaxRowsPerRun())
                .tables(tables)
                .manualTables(manualTables)
                .build();
    }

    private RetentionTableVO toTableVO(RetentionTable table, LocalDateTime now, int days,
                                       long pendingCount, boolean autoSelected) {
        return RetentionTableVO.builder()
                .table(table.name())
                .tableName(table.getTableName())
                .label(table.getLabel())
                .timeColumn(table.getTimeColumn())
                .retentionDays(days)
                .cutoff(now.minusDays(days))
                .pendingCount(pendingCount)
                .autoSelected(autoSelected)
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

    public void scheduledCleanup() {
        if (!settingService.runtimeAutoCleanupEnabled()) {
            return;
        }
        if (!running.compareAndSet(false, true)) {
            log.warn("数据保留清理任务正在执行，本次定时任务跳过");
            return;
        }
        try {
            LocalDateTime now = LocalDateTime.now();
            int maxRows = Math.max(1, properties.getRetention().getMaxRowsPerRun());
            Map<RetentionTable, Integer> retentionDays = settingService.retentionDays();
            List<RetentionTable> autoTables = settingService.selectedAutoTables();
            if (autoTables.isEmpty()) {
                return;
            }
            for (RetentionTable table : autoTables) {
                LocalDateTime before = now.minusDays(retentionDays.getOrDefault(table, 1));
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

    private LocalDateTime nextRunAt(String schedule) {
        try {
            return CronExpression.parse(schedule).next(LocalDateTime.now(SCHEDULE_ZONE));
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }
}
