ALTER TABLE user_theme_preference
    ADD COLUMN nav_layout VARCHAR(20) NOT NULL DEFAULT 'sidebar' AFTER topbar_visible;
