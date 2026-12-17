package com.flower.mall.module.retention.service;

import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.retention.RetentionTable;
import com.flower.mall.module.retention.entity.RetentionSetting;
import com.flower.mall.module.retention.mapper.RetentionSettingMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class RetentionSettingService {

    private static final int CONFIG_ID = 1;
    private static final int MIN_RETENTION_DAYS = 1;
    private static final int MAX_RETENTION_DAYS = 3650;
    private static final String DEFAULT_SCHEDULE = "0 30 3 * * *";
    private static final ZoneId SCHEDULE_ZONE = ZoneId.of("Asia/Shanghai");
    private static final List<RetentionTable> DEFAULT_AUTO_TABLES = List.of(
            RetentionTable.OPERATION_LOG,
            RetentionTable.AI_CALL_LOG,
            RetentionTable.RECOMMENDATION_LOG,
            RetentionTable.CUSTOMER_ACTIVITY_EVENT);

    private final RetentionSettingMapper settingMapper;
    private final AppProperties properties;

    public String schedule() {
        return load().getCleanupCron().trim();
    }

    @Transactional
    public String update(String schedule) {
        String normalized = validateAndNormalize(schedule);
        getOrCreate();
        RetentionSetting patch = new RetentionSetting();
        patch.setId(CONFIG_ID);
        patch.setCleanupCron(normalized);
        settingMapper.updateById(patch);
        return normalized;
    }

    public boolean autoCleanupEnabled() {
        Boolean enabled = load().getAutoCleanupEnabled();
        return enabled == null || enabled;
    }

    public boolean runtimeAutoCleanupEnabled() {
        return properties.getRetention().isEnabled() && autoCleanupEnabled();
    }

    public List<RetentionTable> selectedAutoTables() {
        String configured = load().getAutoTables();
        if (configured == null) {
            return DEFAULT_AUTO_TABLES;
        }
        Set<String> names = Arrays.stream(configured.split(","))
                .map(String::trim)
                .filter(value -> !value.isBlank())
                .collect(Collectors.toSet());
        return RetentionTable.autoTables().stream()
                .filter(table -> names.contains(table.name()))
                .toList();
    }

    @Transactional
    public List<RetentionTable> updateAutoTables(List<String> tables) {
        if (tables == null) {
            throw BusinessException.of(ErrorCode.RETENTION_TABLE_INVALID, "请选择自动清理数据表");
        }
        EnumSet<RetentionTable> selected = EnumSet.noneOf(RetentionTable.class);
        for (String value : tables) {
            RetentionTable table = RetentionTable.fromValue(value);
            if (table == null || !table.isAutoCleanup()) {
                throw BusinessException.of(ErrorCode.RETENTION_TABLE_INVALID,
                        "仅支持选择自动清理数据表");
            }
            selected.add(table);
        }
        List<RetentionTable> ordered = RetentionTable.autoTables().stream()
                .filter(selected::contains)
                .toList();
        getOrCreate();
        RetentionSetting patch = new RetentionSetting();
        patch.setId(CONFIG_ID);
        patch.setAutoTables(ordered.stream().map(RetentionTable::name)
                .collect(Collectors.joining(",")));
        settingMapper.updateById(patch);
        return ordered;
    }

    @Transactional
    public boolean updateAutoCleanupEnabled(boolean enabled) {
        getOrCreate();
        RetentionSetting patch = new RetentionSetting();
        patch.setId(CONFIG_ID);
        patch.setAutoCleanupEnabled(enabled);
        settingMapper.updateById(patch);
        return enabled;
    }

    public Map<RetentionTable, Integer> retentionDays() {
        RetentionSetting setting = load();
        EnumMap<RetentionTable, Integer> days = new EnumMap<>(RetentionTable.class);
        for (RetentionTable table : RetentionTable.values()) {
            days.put(table, resolveRetentionDays(setting, table));
        }
        return days;
    }

    @Transactional
    public Map<RetentionTable, Integer> updateRetentionDays(Map<String, Integer> days) {
        if (days == null || days.isEmpty()) {
            throw BusinessException.of(ErrorCode.RETENTION_DAYS_INVALID);
        }
        EnumMap<RetentionTable, Integer> resolved = new EnumMap<>(RetentionTable.class);
        for (Map.Entry<String, Integer> entry : days.entrySet()) {
            RetentionTable table = RetentionTable.fromValue(entry.getKey());
            if (table == null) {
                throw BusinessException.of(ErrorCode.RETENTION_TABLE_INVALID);
            }
            if (!table.isAutoCleanup()) {
                throw BusinessException.of(ErrorCode.RETENTION_DAYS_INVALID,
                        "仅支持设置自动清理表的保留天数");
            }
            Integer value = entry.getValue();
            if (value == null || value < MIN_RETENTION_DAYS || value > MAX_RETENTION_DAYS) {
                throw BusinessException.of(ErrorCode.RETENTION_DAYS_INVALID);
            }
            resolved.put(table, value);
        }
        for (RetentionTable table : RetentionTable.autoTables()) {
            if (!resolved.containsKey(table)) {
                throw BusinessException.of(ErrorCode.RETENTION_DAYS_INVALID,
                        "请设置所有自动清理表的保留天数");
            }
        }
        getOrCreate();
        RetentionSetting patch = new RetentionSetting();
        patch.setId(CONFIG_ID);
        patch.setOperationLogDays(resolved.get(RetentionTable.OPERATION_LOG));
        patch.setStaffMenuOperationLogDays(resolved.get(RetentionTable.STAFF_MENU_OPERATION_LOG));
        patch.setAiCallLogDays(resolved.get(RetentionTable.AI_CALL_LOG));
        patch.setRecommendationLogDays(resolved.get(RetentionTable.RECOMMENDATION_LOG));
        patch.setCustomerActivityDays(resolved.get(RetentionTable.CUSTOMER_ACTIVITY_EVENT));
        patch.setCustomerOnlineSessionDays(resolved.get(RetentionTable.CUSTOMER_ONLINE_SESSION));
        patch.setCouponDistributionDays(resolved.get(RetentionTable.COUPON_DISTRIBUTION));
        settingMapper.updateById(patch);
        return retentionDays();
    }

    public static String validateAndNormalize(String schedule) {
        if (schedule == null || schedule.isBlank()) {
            throw BusinessException.of(ErrorCode.RETENTION_SCHEDULE_INVALID);
        }
        String normalized = schedule.trim().replaceAll("\\s+", " ");
        if (normalized.length() > 64) {
            throw BusinessException.of(ErrorCode.RETENTION_SCHEDULE_INVALID);
        }
        try {
            CronExpression expression = CronExpression.parse(normalized);
            if (expression.next(LocalDateTime.now(SCHEDULE_ZONE)) == null) {
                throw BusinessException.of(ErrorCode.RETENTION_SCHEDULE_INVALID);
            }
        } catch (IllegalArgumentException exception) {
            throw BusinessException.of(ErrorCode.RETENTION_SCHEDULE_INVALID);
        }
        return normalized;
    }

    private RetentionSetting load() {
        return getOrCreate();
    }

    private RetentionSetting getOrCreate() {
        RetentionSetting setting = settingMapper.selectById(CONFIG_ID);
        if (setting != null) {
            return setting;
        }
        AppProperties.Retention retention = properties.getRetention();
        setting = new RetentionSetting();
        setting.setId(CONFIG_ID);
        setting.setCleanupCron(defaultSchedule());
        setting.setAutoCleanupEnabled(true);
        setting.setAutoTables(DEFAULT_AUTO_TABLES.stream().map(RetentionTable::name)
                .collect(Collectors.joining(",")));
        setting.setOperationLogDays(Math.max(MIN_RETENTION_DAYS, retention.getOperationLogDays()));
        setting.setStaffMenuOperationLogDays(Math.max(MIN_RETENTION_DAYS,
                retention.getStaffMenuOperationLogDays()));
        setting.setAiCallLogDays(Math.max(MIN_RETENTION_DAYS, retention.getAiCallLogDays()));
        setting.setRecommendationLogDays(Math.max(MIN_RETENTION_DAYS, retention.getRecommendationLogDays()));
        setting.setCustomerActivityDays(Math.max(MIN_RETENTION_DAYS, retention.getCustomerActivityDays()));
        setting.setCustomerOnlineSessionDays(Math.max(MIN_RETENTION_DAYS,
                retention.getCustomerOnlineSessionDays()));
        setting.setCouponDistributionDays(Math.max(MIN_RETENTION_DAYS,
                retention.getCouponDistributionDays()));
        try {
            settingMapper.insert(setting);
        } catch (DuplicateKeyException ignored) {
            return settingMapper.selectById(CONFIG_ID);
        }
        return setting;
    }

    private int resolveRetentionDays(RetentionSetting setting, RetentionTable table) {
        AppProperties.Retention retention = properties.getRetention();
        int days = switch (table) {
            case OPERATION_LOG -> setting.getOperationLogDays() != null
                    ? setting.getOperationLogDays() : retention.getOperationLogDays();
            case STAFF_MENU_OPERATION_LOG -> setting.getStaffMenuOperationLogDays() != null
                    ? setting.getStaffMenuOperationLogDays() : retention.getStaffMenuOperationLogDays();
            case AI_CALL_LOG -> setting.getAiCallLogDays() != null
                    ? setting.getAiCallLogDays() : retention.getAiCallLogDays();
            case RECOMMENDATION_LOG -> setting.getRecommendationLogDays() != null
                    ? setting.getRecommendationLogDays() : retention.getRecommendationLogDays();
            case CUSTOMER_ACTIVITY_EVENT -> setting.getCustomerActivityDays() != null
                    ? setting.getCustomerActivityDays() : retention.getCustomerActivityDays();
            case CUSTOMER_ONLINE_SESSION -> setting.getCustomerOnlineSessionDays() != null
                    ? setting.getCustomerOnlineSessionDays() : retention.getCustomerOnlineSessionDays();
            case COUPON_DISTRIBUTION -> setting.getCouponDistributionDays() != null
                    ? setting.getCouponDistributionDays() : retention.getCouponDistributionDays();
        };
        return Math.max(MIN_RETENTION_DAYS, days);
    }

    private String defaultSchedule() {
        String configured = properties.getRetention().getCron();
        if (configured == null || configured.isBlank()) {
            return DEFAULT_SCHEDULE;
        }
        String normalized = configured.trim().replaceAll("\\s+", " ");
        try {
            CronExpression.parse(normalized);
            return normalized;
        } catch (IllegalArgumentException exception) {
            log.warn("app.retention.cron 配置不合法：{}，使用默认周期 {}", configured, DEFAULT_SCHEDULE);
            return DEFAULT_SCHEDULE;
        }
    }
}
