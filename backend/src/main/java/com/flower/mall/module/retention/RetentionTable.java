package com.flower.mall.module.retention;

import lombok.Getter;

import java.util.Arrays;

@Getter
public enum RetentionTable {

    OPERATION_LOG("operation_log", "created_at", "操作日志"),
    AI_CALL_LOG("ai_call_log", "created_at", "AI 调用日志"),
    RECOMMENDATION_LOG("recommendation_log", "created_at", "推荐日志"),
    CUSTOMER_ACTIVITY_EVENT("customer_activity_event", "created_at", "客户行为事件"),
    CUSTOMER_ONLINE_SESSION("customer_online_session", "last_heartbeat_at", "客户在线会话");

    private final String tableName;
    private final String timeColumn;
    private final String label;

    RetentionTable(String tableName, String timeColumn, String label) {
        this.tableName = tableName;
        this.timeColumn = timeColumn;
        this.label = label;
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
