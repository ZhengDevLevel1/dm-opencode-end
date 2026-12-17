ALTER TABLE retention_setting
    ADD COLUMN staff_menu_operation_log_days INT NOT NULL DEFAULT 180 AFTER operation_log_days;
