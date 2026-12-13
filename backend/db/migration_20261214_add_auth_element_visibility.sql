SET NAMES utf8mb4;

ALTER TABLE appearance_setting
    ADD COLUMN auth_show_mascot TINYINT NOT NULL DEFAULT 1 COMMENT '登录页是否显示看板娘' AFTER auth_font_size,
    ADD COLUMN auth_show_back_to_top TINYINT NOT NULL DEFAULT 1 COMMENT '登录页是否显示装饰置顶按钮' AFTER auth_show_mascot;
