SET NAMES utf8mb4;

ALTER TABLE retention_setting
    ADD COLUMN auto_cleanup_enabled TINYINT NOT NULL DEFAULT 1 AFTER cleanup_cron;
