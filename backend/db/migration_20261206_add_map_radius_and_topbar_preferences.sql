ALTER TABLE user_theme_preference
    ADD COLUMN map_show_delivery_radius TINYINT NOT NULL DEFAULT 1 AFTER map_snap_to_landmark,
    ADD COLUMN topbar_visible TINYINT NOT NULL DEFAULT 1 AFTER map_show_delivery_radius;
