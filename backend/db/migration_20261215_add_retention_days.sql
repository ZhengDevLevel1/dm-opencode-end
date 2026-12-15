SET NAMES utf8mb4;

ALTER TABLE retention_setting
    ADD COLUMN operation_log_days INT NOT NULL DEFAULT 180 AFTER cleanup_cron,
    ADD COLUMN ai_call_log_days INT NOT NULL DEFAULT 180 AFTER operation_log_days,
    ADD COLUMN recommendation_log_days INT NOT NULL DEFAULT 90 AFTER ai_call_log_days,
    ADD COLUMN customer_activity_days INT NOT NULL DEFAULT 90 AFTER recommendation_log_days;
