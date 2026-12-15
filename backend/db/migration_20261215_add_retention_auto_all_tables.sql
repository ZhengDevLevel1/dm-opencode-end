ALTER TABLE retention_setting
    ADD COLUMN customer_online_session_days INT NOT NULL DEFAULT 30 AFTER customer_activity_days,
    ADD COLUMN coupon_distribution_days INT NOT NULL DEFAULT 180 AFTER customer_online_session_days;
