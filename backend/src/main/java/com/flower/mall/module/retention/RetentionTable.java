package com.flower.mall.module.retention;

import lombok.Getter;

import java.util.Arrays;
import java.util.List;

@Getter
public enum RetentionTable {

    OPERATION_LOG("operation_log", "created_at", "操作日志", true),
    AI_CALL_LOG("ai_call_log", "created_at", "AI 调用日志", true),
    RECOMMENDATION_LOG("recommendation_log", "created_at", "推荐日志", true),
    CUSTOMER_ACTIVITY_EVENT("customer_activity_event", "created_at", "客户行为事件", true),
    CUSTOMER_ONLINE_SESSION("customer_online_session", "last_heartbeat_at", "客户在线会话", true),
    COUPON_DISTRIBUTION("coupon_distribution", "created_at", "优惠券发放数据", true);

    private final String tableName;
    private final String timeColumn;
    private final String label;
    private final boolean autoCleanup;

    RetentionTable(String tableName, String timeColumn, String label, boolean autoCleanup) {
        this.tableName = tableName;
        this.timeColumn = timeColumn;
        this.label = label;
        this.autoCleanup = autoCleanup;
    }

    public static List<RetentionTable> autoTables() {
        return Arrays.stream(values())
                .filter(RetentionTable::isAutoCleanup)
                .toList();
    }

    public static RetentionTable fromValue(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return Arrays.stream(values())
                .filter(table -> table.name().equalsIgnoreCase(value)
                        || table.tableName.equalsIgnoreCase(value))
                .findFirst()
                .orElse(null);
    }
}
