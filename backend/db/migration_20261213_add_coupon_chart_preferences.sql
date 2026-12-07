ALTER TABLE user_theme_preference
    ADD COLUMN coupon_admin_overview_chart TINYINT NOT NULL DEFAULT 1 AFTER nav_layout,
    ADD COLUMN coupon_admin_visual_stats TINYINT NOT NULL DEFAULT 1 AFTER coupon_admin_overview_chart,
    ADD COLUMN coupon_staff_overview TINYINT NOT NULL DEFAULT 0 AFTER coupon_admin_visual_stats,
    ADD COLUMN coupon_staff_card_chart TINYINT NOT NULL DEFAULT 0 AFTER coupon_staff_overview;
