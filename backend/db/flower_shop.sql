-- ============================================================
-- 花店管理系统（flower_shop）数据库完整初始化脚本
-- ------------------------------------------------------------
-- 本文件由 schema.sql、data.sql 与全部增量迁移脚本整合而成，
-- 已包含头像、外观设置、标签管理、主题偏好、推荐场景权重、
-- 邮箱唯一约束、地址簿与订单配送坐标等最新结构，适用于全新数据库一键初始化。
--
-- 执行方式（Windows / Linux / macOS）：
--   mysql -uroot -p < backend/db/flower_shop.sql
--
-- 注意：脚本会删除并重建 flower_shop 中的业务表，请勿在
--       已有生产数据的库上直接执行。
-- ============================================================

CREATE DATABASE IF NOT EXISTS flower_shop DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE flower_shop;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS customer_activity_event;
DROP TABLE IF EXISTS customer_online_session;
DROP TABLE IF EXISTS customer_service_message;
DROP TABLE IF EXISTS customer_service_conversation;
DROP TABLE IF EXISTS staff_menu_template;
DROP TABLE IF EXISTS staff_user_menu_config;
DROP TABLE IF EXISTS user_theme_preference;
DROP TABLE IF EXISTS ai_knowledge_document;
DROP TABLE IF EXISTS ai_call_log;
DROP TABLE IF EXISTS user_feedback;
DROP TABLE IF EXISTS announcement;
DROP TABLE IF EXISTS appearance_setting;
DROP TABLE IF EXISTS retention_setting;
DROP TABLE IF EXISTS order_setting;
DROP TABLE IF EXISTS metric_config;
DROP TABLE IF EXISTS tag_type_setting;
DROP TABLE IF EXISTS tag_option;
DROP TABLE IF EXISTS operation_log;
DROP TABLE IF EXISTS ai_prompt_tag;
DROP TABLE IF EXISTS ai_chat_message;
DROP TABLE IF EXISTS ai_chat_conversation;
DROP TABLE IF EXISTS recommendation_advice_log;
DROP TABLE IF EXISTS recommendation_log;
DROP TABLE IF EXISTS recommendation_scene_weight;
DROP TABLE IF EXISTS recommendation_weight;
DROP TABLE IF EXISTS review_image;
DROP TABLE IF EXISTS review;
DROP TABLE IF EXISTS fulfillment_record;
DROP TABLE IF EXISTS user_coupon_product;
DROP TABLE IF EXISTS user_coupon;
DROP TABLE IF EXISTS coupon_distribution_user;
DROP TABLE IF EXISTS coupon_distribution;
DROP TABLE IF EXISTS coupon_product;
DROP TABLE IF EXISTS coupon;
DROP TABLE IF EXISTS coupon_festival;
DROP TABLE IF EXISTS payment_record;
DROP TABLE IF EXISTS order_item;
DROP TABLE IF EXISTS shop_order;
DROP TABLE IF EXISTS user_favorite;
DROP TABLE IF EXISTS cart_item;
DROP TABLE IF EXISTS inventory_record;
DROP TABLE IF EXISTS product_spec_flower;
DROP TABLE IF EXISTS product_spec;
DROP TABLE IF EXISTS product_flower_material;
DROP TABLE IF EXISTS product_image;
DROP TABLE IF EXISTS product;
DROP TABLE IF EXISTS business_hour;
DROP TABLE IF EXISTS wrap_color;
DROP TABLE IF EXISTS flower_material;
DROP TABLE IF EXISTS user_address;
DROP TABLE IF EXISTS map_annotation;
DROP TABLE IF EXISTS sys_user;
DROP TABLE IF EXISTS store;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE store (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '店铺ID',
    name VARCHAR(60) NOT NULL COMMENT '店铺名称',
    phone VARCHAR(30) NOT NULL COMMENT '店铺电话',
    province VARCHAR(30) DEFAULT NULL,
    city VARCHAR(30) DEFAULT NULL,
    district VARCHAR(30) DEFAULT NULL,
    detail_address VARCHAR(150) NOT NULL COMMENT '详细地址',
    formatted_address VARCHAR(200) DEFAULT NULL COMMENT '完整地址',
    longitude DECIMAL(10,7) NOT NULL COMMENT '经度（GCJ-02）',
    latitude DECIMAL(10,7) NOT NULL COMMENT '纬度（GCJ-02）',
    delivery_radius_km DECIMAL(6,2) NOT NULL DEFAULT 20.00 COMMENT '同城配送半径（公里）',
    enabled TINYINT NOT NULL DEFAULT 1 COMMENT '1启用 0停用',
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    deleted_at DATETIME(3) DEFAULT NULL COMMENT '逻辑删除时间，NULL 表示未删除',
    PRIMARY KEY (id),
    KEY idx_store_enabled_deleted_sort (enabled, deleted_at, sort_order),
    CONSTRAINT ck_store_enabled CHECK (enabled IN (0, 1)),
    CONSTRAINT ck_store_sort_order CHECK (sort_order >= 0),
    CONSTRAINT ck_store_radius CHECK (delivery_radius_km > 0 AND delivery_radius_km <= 1000),
    CONSTRAINT ck_store_longitude CHECK (longitude BETWEEN -180 AND 180),
    CONSTRAINT ck_store_latitude CHECK (latitude BETWEEN -90 AND 90)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='店铺表';

CREATE TABLE sys_user (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '用户ID',
    username VARCHAR(30) NOT NULL COMMENT '登录名',
    password VARCHAR(100) NOT NULL COMMENT 'BCrypt密码',
    nickname VARCHAR(30) DEFAULT NULL COMMENT '昵称',
    phone VARCHAR(20) DEFAULT NULL COMMENT '手机号',
    email VARCHAR(100) DEFAULT NULL COMMENT '邮箱',
    avatar_url VARCHAR(500) DEFAULT NULL COMMENT '头像地址',
    role VARCHAR(20) NOT NULL COMMENT 'CUSTOMER/STAFF/ADMIN',
    status VARCHAR(20) NOT NULL DEFAULT 'ENABLED' COMMENT 'ENABLED/DISABLED',
    store_id BIGINT DEFAULT NULL COMMENT '店员所属店铺',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    deleted_at DATETIME(3) DEFAULT NULL COMMENT '逻辑删除时间，NULL 表示未删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_username (username),
    UNIQUE KEY uk_user_email (email),
    KEY idx_user_role_status_deleted (role, status, deleted_at),
    KEY idx_user_deleted (deleted_at),
    KEY idx_user_store (store_id),
    CONSTRAINT fk_user_store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE SET NULL,
    CONSTRAINT ck_user_role CHECK (role IN ('CUSTOMER', 'STAFF', 'ADMIN')),
    CONSTRAINT ck_user_status CHECK (status IN ('ENABLED', 'DISABLED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

CREATE TABLE user_address (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    receiver_name VARCHAR(50) NOT NULL,
    receiver_phone VARCHAR(20) NOT NULL,
    label VARCHAR(10) NOT NULL DEFAULT '家',
    province VARCHAR(30) DEFAULT NULL,
    city VARCHAR(30) DEFAULT NULL,
    district VARCHAR(30) DEFAULT NULL,
    detail_address VARCHAR(100) NOT NULL,
    formatted_address VARCHAR(150) DEFAULT NULL,
    longitude DECIMAL(10,7) DEFAULT NULL,
    latitude DECIMAL(10,7) DEFAULT NULL,
    is_default TINYINT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    deleted_at DATETIME(3) DEFAULT NULL COMMENT '逻辑删除时间，NULL 表示未删除',
    PRIMARY KEY (id),
    KEY idx_address_user_default (user_id, deleted_at, is_default, updated_at),
    CONSTRAINT fk_address_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE CASCADE,
    CONSTRAINT ck_address_default CHECK (is_default IN (0, 1)),
    CONSTRAINT ck_address_longitude CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
    CONSTRAINT ck_address_latitude CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户地址簿';

CREATE TABLE map_annotation (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    name VARCHAR(60) NOT NULL,
    note VARCHAR(255) DEFAULT NULL,
    longitude DECIMAL(10,7) NOT NULL,
    latitude DECIMAL(10,7) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    deleted_at DATETIME(3) DEFAULT NULL COMMENT '逻辑删除时间，NULL 表示未删除',
    PRIMARY KEY (id),
    KEY idx_map_annotation_user_updated (user_id, deleted_at, updated_at),
    CONSTRAINT fk_map_annotation_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE CASCADE,
    CONSTRAINT ck_map_annotation_longitude CHECK (longitude BETWEEN -180 AND 180),
    CONSTRAINT ck_map_annotation_latitude CHECK (latitude BETWEEN -90 AND 90)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户地图标注';

CREATE TABLE product (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '商品ID',
    name VARCHAR(100) NOT NULL COMMENT '商品名称',
    category VARCHAR(30) NOT NULL COMMENT '花材品类',
    flower_meaning VARCHAR(200) DEFAULT NULL COMMENT '花语',
    occasion_tags VARCHAR(200) DEFAULT NULL COMMENT '场景标签，逗号分隔',
    festival_tags VARCHAR(200) DEFAULT NULL COMMENT '节日标签，逗号分隔',
    price DECIMAL(10,2) NOT NULL COMMENT '售价',
    original_price DECIMAL(10,2) DEFAULT NULL COMMENT '原价',
    stock INT NOT NULL DEFAULT 0 COMMENT '库存数量',
    image_url VARCHAR(500) DEFAULT NULL COMMENT '图片地址',
    description VARCHAR(2000) DEFAULT NULL COMMENT '商品描述',
    gift_accessories VARCHAR(200) NOT NULL DEFAULT '手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1' COMMENT '随赠配件',
    care_guide TEXT DEFAULT NULL COMMENT '养护指南，空行分隔章节',
    ai_tags VARCHAR(255) DEFAULT NULL COMMENT 'AI 智能标签，逗号分隔',
    ai_selling_points VARCHAR(500) DEFAULT NULL COMMENT 'AI 卖点，逗号分隔',
    season_suitability VARCHAR(20) NOT NULL DEFAULT 'ALL' COMMENT '季节适用性',
    sales_count INT NOT NULL DEFAULT 0 COMMENT '累计销量',
    rating_avg DECIMAL(3,2) NOT NULL DEFAULT 0.00 COMMENT '平均评分',
    rating_count INT NOT NULL DEFAULT 0 COMMENT '评价数量',
    status VARCHAR(20) NOT NULL DEFAULT 'OFF_SHELF' COMMENT 'ON_SALE/OFF_SHELF',
    version INT NOT NULL DEFAULT 0 COMMENT '乐观锁版本',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    deleted_at DATETIME(3) DEFAULT NULL COMMENT '逻辑删除时间，NULL 表示未删除',
    PRIMARY KEY (id),
    KEY idx_product_category_sales (deleted_at, category, sales_count),
    KEY idx_product_price (deleted_at, price),
    KEY idx_product_sales (deleted_at, sales_count),
    KEY idx_product_rating (deleted_at, rating_avg),
    KEY idx_product_created (deleted_at, created_at),
    KEY idx_product_stock (deleted_at, stock),
    CONSTRAINT ck_product_price CHECK (price >= 0),
    CONSTRAINT ck_product_original_price CHECK (original_price IS NULL OR original_price >= 0),
    CONSTRAINT ck_product_stock CHECK (stock >= 0),
    CONSTRAINT ck_product_sales CHECK (sales_count >= 0),
    CONSTRAINT ck_product_rating CHECK (rating_avg BETWEEN 0 AND 5),
    CONSTRAINT ck_product_rating_count CHECK (rating_count >= 0),
    CONSTRAINT ck_product_status CHECK (status IN ('ON_SALE', 'OFF_SHELF')),
    CONSTRAINT ck_product_season CHECK (season_suitability IN ('ALL', 'SPRING', 'SUMMER', 'AUTUMN', 'WINTER')),
    CONSTRAINT ck_product_version CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品表';

CREATE TABLE flower_material (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL COMMENT '花材名称',
    latin_name VARCHAR(80) DEFAULT NULL COMMENT '拉丁学名',
    note VARCHAR(200) DEFAULT NULL COMMENT '花材说明',
    color_hex VARCHAR(20) DEFAULT NULL COMMENT '代表色',
    image_url VARCHAR(500) DEFAULT NULL COMMENT '花材图片',
    enabled TINYINT NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_flower_material_name (name),
    KEY idx_flower_material_enabled_sort (enabled, sort_order),
    CONSTRAINT ck_flower_material_enabled CHECK (enabled IN (0, 1)),
    CONSTRAINT ck_flower_material_sort CHECK (sort_order >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='花材库';

CREATE TABLE wrap_color (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL COMMENT '包装色系名称',
    hex VARCHAR(20) NOT NULL COMMENT '主色值',
    ring_hex VARCHAR(20) DEFAULT NULL COMMENT '描边色值',
    description VARCHAR(200) DEFAULT NULL,
    enabled TINYINT NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_wrap_color_name (name),
    KEY idx_wrap_color_enabled_sort (enabled, sort_order),
    CONSTRAINT ck_wrap_color_enabled CHECK (enabled IN (0, 1)),
    CONSTRAINT ck_wrap_color_sort CHECK (sort_order >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='包装色系库';

CREATE TABLE business_hour (
    day_of_week TINYINT NOT NULL COMMENT '1-7，周一至周日',
    open_time TIME NOT NULL,
    close_time TIME NOT NULL,
    enabled TINYINT NOT NULL DEFAULT 1,
    note VARCHAR(100) DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (day_of_week),
    CONSTRAINT ck_business_hour_day CHECK (day_of_week BETWEEN 1 AND 7),
    CONSTRAINT ck_business_hour_enabled CHECK (enabled IN (0, 1)),
    CONSTRAINT ck_business_hour_range CHECK (close_time > open_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='营业时间';

CREATE TABLE product_image (
    id BIGINT NOT NULL AUTO_INCREMENT,
    product_id BIGINT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_product_image_product (product_id, sort_order),
    CONSTRAINT fk_product_image_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE CASCADE,
    CONSTRAINT ck_product_image_sort CHECK (sort_order >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品多图';

CREATE TABLE product_flower_material (
    id BIGINT NOT NULL AUTO_INCREMENT,
    product_id BIGINT NOT NULL,
    material_id BIGINT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_product_flower_material (product_id, material_id),
    KEY idx_pfm_product_sort (product_id, sort_order),
    KEY idx_pfm_material (material_id),
    CONSTRAINT fk_pfm_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE CASCADE,
    CONSTRAINT fk_pfm_material FOREIGN KEY (material_id) REFERENCES flower_material (id) ON DELETE RESTRICT,
    CONSTRAINT ck_pfm_sort CHECK (sort_order >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品选用花材';

CREATE TABLE product_spec (
    id BIGINT NOT NULL AUTO_INCREMENT,
    product_id BIGINT NOT NULL,
    name VARCHAR(60) NOT NULL,
    description VARCHAR(200) DEFAULT NULL,
    price DECIMAL(10,2) DEFAULT NULL COMMENT '为空时使用商品基础价',
    original_price DECIMAL(10,2) DEFAULT NULL COMMENT '规格划线价',
    sort_order INT NOT NULL DEFAULT 0,
    enabled TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_product_spec_name (product_id, name),
    KEY idx_product_spec_product_sort (product_id, sort_order),
    CONSTRAINT fk_product_spec_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE CASCADE,
    CONSTRAINT ck_product_spec_price CHECK (price IS NULL OR price >= 0),
    CONSTRAINT ck_product_spec_original_price CHECK (original_price IS NULL OR original_price >= 0),
    CONSTRAINT ck_product_spec_sort CHECK (sort_order >= 0),
    CONSTRAINT ck_product_spec_enabled CHECK (enabled IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品规格';

CREATE TABLE product_spec_flower (
    id BIGINT NOT NULL AUTO_INCREMENT,
    spec_id BIGINT NOT NULL,
    material_id BIGINT NOT NULL,
    quantity INT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_product_spec_flower (spec_id, material_id),
    KEY idx_psf_material (material_id),
    CONSTRAINT fk_psf_spec FOREIGN KEY (spec_id) REFERENCES product_spec (id) ON DELETE CASCADE,
    CONSTRAINT fk_psf_material FOREIGN KEY (material_id) REFERENCES flower_material (id) ON DELETE RESTRICT,
    CONSTRAINT ck_psf_quantity CHECK (quantity > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='规格花材用量';

CREATE TABLE inventory_record (
    id BIGINT NOT NULL AUTO_INCREMENT,
    product_id BIGINT NOT NULL,
    product_name VARCHAR(100) NOT NULL,
    change_type VARCHAR(30) NOT NULL COMMENT 'STOCK_IN/ORDER_DEDUCT/ORDER_CANCEL/MANUAL_ADJUST/AFTER_SALE_RESTORE',
    change_quantity INT NOT NULL COMMENT '带符号的变动数量',
    stock_before INT NOT NULL,
    stock_after INT NOT NULL,
    order_no VARCHAR(40) DEFAULT NULL,
    operator_id BIGINT DEFAULT NULL,
    operator_name VARCHAR(50) DEFAULT NULL,
    remark VARCHAR(200) DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_inventory_product_time (product_id, created_at),
    KEY idx_inventory_order_no_time (order_no, created_at),
    KEY idx_inventory_type_time (change_type, created_at),
    KEY idx_inventory_created (created_at),
    KEY idx_inventory_operator (operator_id),
    CONSTRAINT fk_inventory_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE RESTRICT,
    CONSTRAINT fk_inventory_operator FOREIGN KEY (operator_id) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_inventory_type CHECK (change_type IN ('STOCK_IN', 'ORDER_DEDUCT', 'ORDER_CANCEL', 'MANUAL_ADJUST', 'AFTER_SALE_RESTORE')),
    CONSTRAINT ck_inventory_quantity CHECK (change_quantity <> 0),
    CONSTRAINT ck_inventory_before CHECK (stock_before >= 0),
    CONSTRAINT ck_inventory_after CHECK (stock_after >= 0),
    CONSTRAINT ck_inventory_balance CHECK (stock_after = stock_before + change_quantity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='库存变动记录表';

CREATE TABLE cart_item (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    spec_id BIGINT NOT NULL DEFAULT 0,
    wrap_id BIGINT NOT NULL DEFAULT 0,
    quantity INT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_cart_user_product (user_id, product_id, spec_id, wrap_id),
    KEY idx_cart_user (user_id),
    KEY idx_cart_product (product_id),
    CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE CASCADE,
    CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE CASCADE,
    CONSTRAINT ck_cart_quantity CHECK (quantity BETWEEN 1 AND 99)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='购物车表';

CREATE TABLE user_favorite (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_favorite_user_product (user_id, product_id),
    KEY idx_favorite_user (user_id),
    KEY idx_favorite_product (product_id),
    KEY idx_favorite_created (created_at),
    CONSTRAINT fk_favorite_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE CASCADE,
    CONSTRAINT fk_favorite_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户收藏表';

CREATE TABLE customer_online_session (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    session_key VARCHAR(64) NOT NULL,
    started_at DATETIME(3) NOT NULL,
    last_heartbeat_at DATETIME(3) NOT NULL,
    ended_at DATETIME(3) DEFAULT NULL,
    duration_seconds BIGINT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_online_session_key (session_key),
    KEY idx_online_session_user_time (user_id, last_heartbeat_at),
    KEY idx_online_session_open (ended_at, last_heartbeat_at),
    KEY idx_online_session_heartbeat (last_heartbeat_at),
    CONSTRAINT fk_online_session_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE CASCADE,
    CONSTRAINT ck_online_session_duration CHECK (duration_seconds >= 0),
    CONSTRAINT ck_online_session_time CHECK (ended_at IS NULL OR ended_at >= started_at),
    CONSTRAINT ck_online_session_heartbeat CHECK (last_heartbeat_at >= started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='客户在线会话表';

CREATE TABLE customer_activity_event (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    session_key VARCHAR(64) DEFAULT NULL,
    event_type VARCHAR(30) NOT NULL COMMENT 'VIEW_PRODUCT/CLICK_PRODUCT',
    product_id BIGINT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_activity_event_user_time (user_id, created_at),
    KEY idx_activity_event_product_time (product_id, created_at),
    KEY idx_activity_event_type_time (event_type, created_at),
    KEY idx_activity_event_created (created_at),
    CONSTRAINT fk_activity_event_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE CASCADE,
    CONSTRAINT fk_activity_event_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE CASCADE,
    CONSTRAINT ck_activity_event_type CHECK (event_type IN ('VIEW_PRODUCT', 'CLICK_PRODUCT'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='客户商品行为事件表';

CREATE TABLE coupon_festival (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL COMMENT '节日名称',
    start_month INT NOT NULL COMMENT '开始月份',
    start_day INT NOT NULL COMMENT '开始日期',
    end_month INT NOT NULL COMMENT '结束月份',
    end_day INT NOT NULL COMMENT '结束日期',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT ck_coupon_festival_month CHECK (start_month BETWEEN 1 AND 12 AND end_month BETWEEN 1 AND 12),
    CONSTRAINT ck_coupon_festival_day CHECK (start_day BETWEEN 1 AND 31 AND end_day BETWEEN 1 AND 31)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='优惠券节日表';

CREATE TABLE coupon (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL COMMENT '优惠券名称',
    threshold_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '使用门槛',
    discount_amount DECIMAL(10,2) NOT NULL COMMENT '优惠金额',
    scope_type VARCHAR(20) NOT NULL DEFAULT 'ALL' COMMENT 'ALL全场/PRODUCT指定商品',
    validity_type VARCHAR(20) NOT NULL DEFAULT 'FIXED' COMMENT 'FIXED固定/REGISTRATION注册后/FESTIVAL节日',
    festival_id BIGINT DEFAULT NULL COMMENT '节日ID',
    registration_valid_days INT DEFAULT NULL COMMENT '注册后有效天数',
    valid_from DATETIME(3) DEFAULT NULL,
    valid_to DATETIME(3) DEFAULT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ENABLED' COMMENT 'ENABLED/DISABLED',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_coupon_status (status),
    KEY idx_coupon_festival (festival_id),
    CONSTRAINT fk_coupon_festival FOREIGN KEY (festival_id) REFERENCES coupon_festival (id) ON DELETE RESTRICT,
    CONSTRAINT ck_coupon_amount CHECK (threshold_amount >= 0 AND discount_amount >= 0),
    CONSTRAINT ck_coupon_scope CHECK (scope_type IN ('ALL', 'PRODUCT')),
    CONSTRAINT ck_coupon_validity CHECK (validity_type IN ('FIXED', 'REGISTRATION', 'FESTIVAL')),
    CONSTRAINT ck_coupon_registration_days CHECK (registration_valid_days IS NULL OR registration_valid_days > 0),
    CONSTRAINT ck_coupon_valid_range CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to > valid_from),
    CONSTRAINT ck_coupon_status CHECK (status IN ('ENABLED', 'DISABLED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='优惠券模板表';

CREATE TABLE coupon_product (
    id BIGINT NOT NULL AUTO_INCREMENT,
    coupon_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_coupon_product (coupon_id, product_id),
    KEY idx_coupon_product_product (product_id),
    CONSTRAINT fk_coupon_product_coupon FOREIGN KEY (coupon_id) REFERENCES coupon (id) ON DELETE CASCADE,
    CONSTRAINT fk_coupon_product_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='优惠券适用商品表';

CREATE TABLE shop_order (
    id BIGINT NOT NULL AUTO_INCREMENT,
    order_no VARCHAR(40) NOT NULL,
    user_id BIGINT NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '优惠金额',
    pay_amount DECIMAL(10,2) NOT NULL,
    coupon_name VARCHAR(100) DEFAULT NULL COMMENT '优惠券名称快照',
    user_coupon_id BIGINT DEFAULT NULL COMMENT '使用的用户优惠券ID',
    status VARCHAR(30) NOT NULL COMMENT 'PENDING_PAYMENT/PAID/FULFILLING/COMPLETED/CANCELLED/AFTER_SALE/REFUNDED',
    receiver_name VARCHAR(50) NOT NULL,
    receiver_phone VARCHAR(20) NOT NULL,
    receiver_address VARCHAR(255) NOT NULL,
    receiver_longitude DECIMAL(10,7) DEFAULT NULL,
    receiver_latitude DECIMAL(10,7) DEFAULT NULL,
    store_id BIGINT DEFAULT NULL COMMENT '履约店铺ID',
    store_name VARCHAR(60) DEFAULT NULL COMMENT '店铺名称快照',
    store_address VARCHAR(200) DEFAULT NULL COMMENT '店铺地址快照',
    store_longitude DECIMAL(10,7) DEFAULT NULL COMMENT '店铺经度快照',
    store_latitude DECIMAL(10,7) DEFAULT NULL COMMENT '店铺纬度快照',
    delivery_type VARCHAR(20) NOT NULL DEFAULT 'DELIVERY' COMMENT 'DELIVERY同城配送/EXPRESS快递',
    delivery_distance_km DECIMAL(6,2) DEFAULT NULL COMMENT '收货地址距店铺距离（公里）',
    tracking_no VARCHAR(50) DEFAULT NULL COMMENT '快递单号',
    remark VARCHAR(255) DEFAULT NULL,
    greeting_card VARCHAR(100) DEFAULT NULL COMMENT '手写贺卡内容',
    delivery_at DATETIME(3) DEFAULT NULL COMMENT '预约送达时间',
    cancel_reason VARCHAR(200) DEFAULT NULL,
    after_sale_reason VARCHAR(500) DEFAULT NULL,
    payment_expire_at DATETIME(3) DEFAULT NULL COMMENT '支付截止时间',
    paid_at DATETIME(3) DEFAULT NULL,
    completed_at DATETIME(3) DEFAULT NULL,
    version INT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    deleted_at DATETIME(3) DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_order_no (order_no),
    KEY idx_order_user_deleted (user_id, deleted_at),
    KEY idx_order_user_status_deleted (user_id, status, deleted_at),
    KEY idx_order_store_deleted (store_id, deleted_at),
    KEY idx_order_store_status_deleted (store_id, status, deleted_at),
    KEY idx_order_status_deleted_created (status, deleted_at, created_at),
    KEY idx_order_status_deleted_payment_expire (status, deleted_at, payment_expire_at),
    KEY idx_order_deleted_created (deleted_at, created_at),
    KEY idx_order_user_coupon (user_coupon_id),
    CONSTRAINT fk_order_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE RESTRICT,
    CONSTRAINT fk_order_store FOREIGN KEY (store_id) REFERENCES store (id) ON DELETE SET NULL,
    CONSTRAINT ck_order_amount CHECK (total_amount >= 0 AND discount_amount >= 0 AND pay_amount >= 0),
    CONSTRAINT ck_order_pay_amount CHECK (pay_amount = total_amount - discount_amount),
    CONSTRAINT ck_order_status CHECK (status IN ('PENDING_PAYMENT', 'PAID', 'FULFILLING', 'COMPLETED', 'CANCELLED', 'AFTER_SALE', 'REFUNDED')),
    CONSTRAINT ck_order_delivery_type CHECK (delivery_type IN ('DELIVERY', 'EXPRESS')),
    CONSTRAINT ck_order_distance CHECK (delivery_distance_km IS NULL OR delivery_distance_km >= 0),
    CONSTRAINT ck_order_receiver_longitude CHECK (receiver_longitude IS NULL OR receiver_longitude BETWEEN -180 AND 180),
    CONSTRAINT ck_order_receiver_latitude CHECK (receiver_latitude IS NULL OR receiver_latitude BETWEEN -90 AND 90),
    CONSTRAINT ck_order_store_longitude CHECK (store_longitude IS NULL OR store_longitude BETWEEN -180 AND 180),
    CONSTRAINT ck_order_store_latitude CHECK (store_latitude IS NULL OR store_latitude BETWEEN -90 AND 90),
    CONSTRAINT ck_order_version CHECK (version >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='订单表';

CREATE TABLE user_coupon (
    id BIGINT NOT NULL AUTO_INCREMENT,
    coupon_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    name VARCHAR(100) NOT NULL COMMENT '名称快照',
    threshold_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '门槛快照',
    discount_amount DECIMAL(10,2) NOT NULL COMMENT '优惠金额快照',
    scope_type VARCHAR(20) NOT NULL DEFAULT 'ALL' COMMENT '范围快照',
    valid_from DATETIME(3) DEFAULT NULL,
    valid_to DATETIME(3) DEFAULT NULL,
    claim_expire_at DATETIME(3) DEFAULT NULL COMMENT '待领取券的领取截止时间',
    claimed_at DATETIME(3) DEFAULT NULL COMMENT '领取时间',
    source_type VARCHAR(20) DEFAULT NULL COMMENT 'ORDER/DISTRIBUTION',
    distribution_id BIGINT DEFAULT NULL COMMENT '优惠券发放记录ID',
    issue_seq INT NOT NULL DEFAULT 1 COMMENT '同一来源发放序号',
    status VARCHAR(20) NOT NULL DEFAULT 'UNUSED' COMMENT 'UNCLAIMED/UNUSED/USED/EXPIRED',
    source_order_id BIGINT DEFAULT NULL COMMENT '发放来源订单',
    issued_by BIGINT DEFAULT NULL COMMENT '发放人',
    used_order_id BIGINT DEFAULT NULL COMMENT '使用订单',
    used_at DATETIME(3) DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_coupon_source (user_id, source_order_id, coupon_id, issue_seq),
    UNIQUE KEY uk_user_coupon_distribution (distribution_id, user_id, issue_seq),
    KEY idx_user_coupon_user_status (user_id, status),
    KEY idx_user_coupon_claim_expire (status, claim_expire_at),
    KEY idx_user_coupon_source_order (source_order_id),
    KEY idx_user_coupon_used_order (used_order_id),
    KEY idx_user_coupon_issued_by (issued_by),
    CONSTRAINT fk_user_coupon_coupon FOREIGN KEY (coupon_id) REFERENCES coupon (id) ON DELETE RESTRICT,
    CONSTRAINT fk_user_coupon_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE RESTRICT,
    CONSTRAINT fk_user_coupon_source_order FOREIGN KEY (source_order_id) REFERENCES shop_order (id) ON DELETE RESTRICT,
    CONSTRAINT fk_user_coupon_issued_by FOREIGN KEY (issued_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT fk_user_coupon_used_order FOREIGN KEY (used_order_id) REFERENCES shop_order (id) ON DELETE RESTRICT,
    CONSTRAINT ck_user_coupon_amount CHECK (threshold_amount >= 0 AND discount_amount >= 0),
    CONSTRAINT ck_user_coupon_scope CHECK (scope_type IN ('ALL', 'PRODUCT')),
    CONSTRAINT ck_user_coupon_source_type CHECK (source_type IS NULL OR source_type IN ('ORDER', 'DISTRIBUTION')),
    CONSTRAINT ck_user_coupon_status CHECK (status IN ('UNCLAIMED', 'UNUSED', 'USED', 'EXPIRED')),
    CONSTRAINT ck_user_coupon_issue_seq CHECK (issue_seq >= 1),
    CONSTRAINT ck_user_coupon_valid_range CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to > valid_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户优惠券表';

ALTER TABLE shop_order
    ADD CONSTRAINT fk_order_user_coupon FOREIGN KEY (user_coupon_id) REFERENCES user_coupon (id) ON DELETE SET NULL;

CREATE TABLE user_coupon_product (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_coupon_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_coupon_product (user_coupon_id, product_id),
    KEY idx_user_coupon_product_product (product_id),
    CONSTRAINT fk_user_coupon_product_coupon FOREIGN KEY (user_coupon_id) REFERENCES user_coupon (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_coupon_product_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户优惠券适用商品表';

CREATE TABLE coupon_distribution (
    id BIGINT NOT NULL AUTO_INCREMENT,
    coupon_id BIGINT NOT NULL,
    title VARCHAR(100) NOT NULL COMMENT '发放标题',
    audience_type VARCHAR(20) NOT NULL DEFAULT 'ALL' COMMENT 'ALL/NEW/SPECIFIED',
    claim_expire_minutes INT NOT NULL DEFAULT 60 COMMENT '领取截止时间（分钟）',
    quantity INT NOT NULL DEFAULT 1 COMMENT '发放总数量',
    remark VARCHAR(200) DEFAULT NULL,
    created_by BIGINT DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_coupon_distribution_audience (audience_type, created_at),
    KEY idx_coupon_distribution_coupon (coupon_id),
    KEY idx_coupon_distribution_created (created_at),
    KEY idx_coupon_distribution_creator (created_by),
    CONSTRAINT fk_coupon_distribution_coupon FOREIGN KEY (coupon_id) REFERENCES coupon (id) ON DELETE RESTRICT,
    CONSTRAINT fk_coupon_distribution_creator FOREIGN KEY (created_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_coupon_distribution_audience CHECK (audience_type IN ('ALL', 'NEW', 'SPECIFIED')),
    CONSTRAINT ck_coupon_distribution_claim_expire CHECK (claim_expire_minutes BETWEEN 1 AND 43200),
    CONSTRAINT ck_coupon_distribution_quantity CHECK (quantity BETWEEN 1 AND 100000000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='优惠券发放记录表';

CREATE TABLE coupon_distribution_user (
    id BIGINT NOT NULL AUTO_INCREMENT,
    distribution_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_coupon_distribution_user (distribution_id, user_id),
    KEY idx_coupon_distribution_user_user (user_id),
    CONSTRAINT fk_coupon_distribution_user_distribution FOREIGN KEY (distribution_id) REFERENCES coupon_distribution (id) ON DELETE CASCADE,
    CONSTRAINT fk_coupon_distribution_user_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='优惠券发放对象表';

CREATE TABLE order_item (
    id BIGINT NOT NULL AUTO_INCREMENT,
    order_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    product_name VARCHAR(100) NOT NULL,
    product_image VARCHAR(500) DEFAULT NULL,
    category VARCHAR(30) DEFAULT NULL,
    spec_id BIGINT NOT NULL DEFAULT 0,
    spec_name VARCHAR(60) DEFAULT NULL,
    wrap_id BIGINT NOT NULL DEFAULT 0,
    wrap_name VARCHAR(60) DEFAULT NULL,
    flower_summary VARCHAR(500) DEFAULT NULL COMMENT '花材种类与数量快照',
    gift_accessories VARCHAR(200) DEFAULT NULL COMMENT '随赠配件快照',
    unit_price DECIMAL(10,2) NOT NULL,
    quantity INT NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    reviewed TINYINT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_order_item_order (order_id),
    KEY idx_order_item_product (product_id),
    CONSTRAINT fk_order_item_order FOREIGN KEY (order_id) REFERENCES shop_order (id) ON DELETE RESTRICT,
    CONSTRAINT fk_order_item_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE RESTRICT,
    CONSTRAINT ck_order_item_price CHECK (unit_price >= 0 AND subtotal >= 0),
    CONSTRAINT ck_order_item_quantity CHECK (quantity > 0),
    CONSTRAINT ck_order_item_subtotal CHECK (subtotal = unit_price * quantity),
    CONSTRAINT ck_order_item_reviewed CHECK (reviewed IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='订单明细表';

CREATE TABLE payment_record (
    id BIGINT NOT NULL AUTO_INCREMENT,
    payment_no VARCHAR(40) NOT NULL,
    order_id BIGINT NOT NULL,
    order_no VARCHAR(40) NOT NULL,
    user_id BIGINT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    channel VARCHAR(20) NOT NULL DEFAULT 'MOCK',
    status VARCHAR(20) NOT NULL COMMENT 'PENDING/SUCCESS/FAILED/REFUNDED',
    paid_at DATETIME(3) DEFAULT NULL,
    callback_at DATETIME(3) DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_payment_no (payment_no),
    KEY idx_payment_order (order_id),
    KEY idx_payment_status (status, created_at),
    KEY idx_payment_user (user_id),
    CONSTRAINT fk_payment_order FOREIGN KEY (order_id) REFERENCES shop_order (id) ON DELETE RESTRICT,
    CONSTRAINT fk_payment_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE RESTRICT,
    CONSTRAINT ck_payment_amount CHECK (amount >= 0),
    CONSTRAINT ck_payment_status CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='支付记录表';

CREATE TABLE fulfillment_record (
    id BIGINT NOT NULL AUTO_INCREMENT,
    order_id BIGINT NOT NULL,
    order_no VARCHAR(40) NOT NULL,
    node VARCHAR(20) NOT NULL COMMENT 'ACCEPTED/PREPARING/DELIVERING/SIGNED',
    operator_id BIGINT DEFAULT NULL,
    operator_name VARCHAR(50) DEFAULT NULL,
    remark VARCHAR(200) DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_fulfillment_order_node (order_id, node),
    KEY idx_fulfillment_node_order (node, order_id),
    KEY idx_fulfillment_operator (operator_id),
    CONSTRAINT fk_fulfillment_order FOREIGN KEY (order_id) REFERENCES shop_order (id) ON DELETE RESTRICT,
    CONSTRAINT fk_fulfillment_operator FOREIGN KEY (operator_id) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_fulfillment_node CHECK (node IN ('ACCEPTED', 'PREPARING', 'DELIVERING', 'SIGNED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='履约记录表';

CREATE TABLE review (
    id BIGINT NOT NULL AUTO_INCREMENT,
    order_id BIGINT NOT NULL,
    order_item_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    rating TINYINT NOT NULL,
    content VARCHAR(500) DEFAULT NULL,
    reply VARCHAR(500) DEFAULT NULL,
    reply_read_at DATETIME(3) DEFAULT NULL COMMENT '商家回复已读时间',
    status VARCHAR(20) NOT NULL DEFAULT 'VISIBLE' COMMENT 'VISIBLE/HIDDEN',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_review_order_item (order_item_id),
    KEY idx_review_product_status (product_id, status, created_at),
    KEY idx_review_status_created (status, created_at),
    KEY idx_review_user_reply_read (user_id, reply_read_at),
    KEY idx_review_order (order_id),
    CONSTRAINT fk_review_order FOREIGN KEY (order_id) REFERENCES shop_order (id) ON DELETE RESTRICT,
    CONSTRAINT fk_review_order_item FOREIGN KEY (order_item_id) REFERENCES order_item (id) ON DELETE RESTRICT,
    CONSTRAINT fk_review_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE RESTRICT,
    CONSTRAINT fk_review_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE RESTRICT,
    CONSTRAINT ck_review_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT ck_review_status CHECK (status IN ('VISIBLE', 'HIDDEN'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='售后评价表';

CREATE TABLE review_image (
    id BIGINT NOT NULL AUTO_INCREMENT,
    review_id BIGINT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_review_image_review (review_id, sort_order),
    CONSTRAINT fk_review_image_review FOREIGN KEY (review_id) REFERENCES review (id) ON DELETE CASCADE,
    CONSTRAINT ck_review_image_sort CHECK (sort_order >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='评价图片';

CREATE TABLE recommendation_scene_weight (
    scene VARCHAR(30) NOT NULL,
    content_weight DECIMAL(4,3) NOT NULL DEFAULT 0.400,
    popularity_weight DECIMAL(4,3) NOT NULL DEFAULT 0.200,
    festival_weight DECIMAL(4,3) NOT NULL DEFAULT 0.250,
    rating_weight DECIMAL(4,3) NOT NULL DEFAULT 0.150,
    enabled TINYINT NOT NULL DEFAULT 1,
    updated_by BIGINT DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (scene),
    KEY idx_rec_scene_weight_updater (updated_by),
    CONSTRAINT fk_rec_scene_weight_updater FOREIGN KEY (updated_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_rec_scene_weight_scene CHECK (scene IN ('home', 'catalog', 'recommendations', 'product')),
    CONSTRAINT ck_rec_scene_weight_enabled CHECK (enabled IN (0, 1)),
    CONSTRAINT ck_rec_scene_weight_values CHECK (
        content_weight BETWEEN 0 AND 1 AND popularity_weight BETWEEN 0 AND 1
        AND festival_weight BETWEEN 0 AND 1 AND rating_weight BETWEEN 0 AND 1
    ),
    CONSTRAINT ck_recommendation_scene_weight_sum CHECK (
        ABS(content_weight + popularity_weight + festival_weight + rating_weight - 1.000) <= 0.001
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='推荐场景权重配置表';

CREATE TABLE recommendation_weight (
    id BIGINT NOT NULL COMMENT '全局兜底权重单例，固定为 1',
    content_weight DECIMAL(4,3) NOT NULL DEFAULT 0.400,
    popularity_weight DECIMAL(4,3) NOT NULL DEFAULT 0.200,
    festival_weight DECIMAL(4,3) NOT NULL DEFAULT 0.250,
    rating_weight DECIMAL(4,3) NOT NULL DEFAULT 0.150,
    updated_by BIGINT DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_rec_weight_updater (updated_by),
    CONSTRAINT fk_rec_weight_updater FOREIGN KEY (updated_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_rec_weight_singleton CHECK (id = 1),
    CONSTRAINT ck_rec_weight_values CHECK (
        content_weight BETWEEN 0 AND 1 AND popularity_weight BETWEEN 0 AND 1
        AND festival_weight BETWEEN 0 AND 1 AND rating_weight BETWEEN 0 AND 1
    ),
    CONSTRAINT ck_recommendation_weight_sum CHECK (
        ABS(content_weight + popularity_weight + festival_weight + rating_weight - 1.000) <= 0.001
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='推荐权重配置表';

CREATE TABLE recommendation_log (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT DEFAULT NULL,
    scene VARCHAR(30) DEFAULT NULL,
    festival VARCHAR(20) DEFAULT NULL,
    season VARCHAR(20) DEFAULT NULL,
    cold_start TINYINT NOT NULL DEFAULT 0,
    weights_json VARCHAR(500) DEFAULT NULL,
    product_ids VARCHAR(1000) DEFAULT NULL,
    detail_json TEXT,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_rec_log_user (user_id, created_at),
    KEY idx_rec_log_scene_created (scene, created_at),
    KEY idx_rec_log_created (created_at),
    CONSTRAINT fk_rec_log_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_rec_log_cold_start CHECK (cold_start IN (0, 1)),
    CONSTRAINT ck_rec_log_scene CHECK (scene IS NULL OR scene IN ('home', 'catalog', 'recommendations', 'product'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='推荐日志表';

CREATE TABLE recommendation_advice_log (
    id BIGINT NOT NULL AUTO_INCREMENT,
    scene VARCHAR(30) NOT NULL,
    days INT NOT NULL DEFAULT 30,
    window_start DATE DEFAULT NULL,
    window_end DATE DEFAULT NULL,
    current_weights_json VARCHAR(500) DEFAULT NULL,
    suggested_weights_json VARCHAR(500) DEFAULT NULL,
    signals_json MEDIUMTEXT,
    reason VARCHAR(500) DEFAULT NULL,
    confidence DECIMAL(4,3) DEFAULT NULL,
    guardrails_json TEXT,
    evidence_json TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
    degraded TINYINT NOT NULL DEFAULT 0,
    fallback_reason VARCHAR(255) DEFAULT NULL,
    created_by BIGINT DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    applied TINYINT NOT NULL DEFAULT 0,
    applied_at DATETIME(3) DEFAULT NULL,
    applied_by BIGINT DEFAULT NULL,
    PRIMARY KEY (id),
    KEY idx_rec_advice_scene (scene, created_at),
    KEY idx_rec_advice_created (created_at),
    KEY idx_rec_advice_creator (created_by, created_at),
    KEY idx_rec_advice_applied_by (applied_by),
    CONSTRAINT fk_rec_advice_creator FOREIGN KEY (created_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT fk_rec_advice_applied_by FOREIGN KEY (applied_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_rec_advice_scene CHECK (scene IN ('home', 'catalog', 'recommendations', 'product')),
    CONSTRAINT ck_rec_advice_days CHECK (days > 0),
    CONSTRAINT ck_rec_advice_window CHECK (window_end IS NULL OR window_start IS NULL OR window_end >= window_start),
    CONSTRAINT ck_rec_advice_confidence CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
    CONSTRAINT ck_rec_advice_status CHECK (status IN ('SUCCESS', 'FALLBACK')),
    CONSTRAINT ck_rec_advice_degraded CHECK (degraded IN (0, 1)),
    CONSTRAINT ck_rec_advice_applied CHECK (applied IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='推荐调参建议历史表';

CREATE TABLE operation_log (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT DEFAULT NULL,
    username VARCHAR(30) DEFAULT NULL,
    module VARCHAR(30) NOT NULL,
    operation VARCHAR(50) NOT NULL,
    method VARCHAR(150) DEFAULT NULL,
    request_uri VARCHAR(200) DEFAULT NULL,
    request_method VARCHAR(10) DEFAULT NULL,
    request_params TEXT,
    success TINYINT NOT NULL DEFAULT 1,
    error_message VARCHAR(500) DEFAULT NULL,
    ip VARCHAR(64) DEFAULT NULL,
    duration_ms BIGINT DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_op_log_created (created_at),
    KEY idx_op_log_module (module, created_at),
    KEY idx_op_log_user (user_id, created_at),
    CONSTRAINT fk_op_log_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_op_log_success CHECK (success IN (0, 1)),
    CONSTRAINT ck_op_log_duration CHECK (duration_ms IS NULL OR duration_ms >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='操作日志表';

CREATE TABLE appearance_setting (
    id BIGINT NOT NULL,
    auth_background_image VARCHAR(500) DEFAULT NULL,
    background_type VARCHAR(20) DEFAULT NULL COMMENT 'NONE/GRADIENT/IMAGE/ANIMATED',
    background_opacity DECIMAL(4,3) NOT NULL DEFAULT 0.780,
    background_blur INT NOT NULL DEFAULT 0,
    component_opacity DECIMAL(4,3) NOT NULL DEFAULT 1.000,
    auth_palette VARCHAR(32) NOT NULL DEFAULT 'default' COMMENT '默认表面配色',
    auth_accent VARCHAR(32) NOT NULL DEFAULT 'sky' COMMENT '登录页强调色',
    auth_custom_accent VARCHAR(16) NOT NULL DEFAULT '#38bdf8' COMMENT '自定义强调色 #RRGGBB',
    auth_font_family VARCHAR(20) NOT NULL DEFAULT 'default' COMMENT '登录页字体风格：default/serif/rounded/kai',
    auth_font_size DECIMAL(5,2) NOT NULL DEFAULT 14.00 COMMENT '登录页字体大小（px）',
    auth_show_mascot TINYINT NOT NULL DEFAULT 1 COMMENT '登录页是否显示看板娘',
    auth_show_back_to_top TINYINT NOT NULL DEFAULT 1 COMMENT '登录页是否显示装饰置顶按钮',
    updated_by BIGINT DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_appearance_updater (updated_by),
    CONSTRAINT fk_appearance_updater FOREIGN KEY (updated_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_appearance_singleton CHECK (id = 1),
    CONSTRAINT ck_appearance_bg_type CHECK (background_type IS NULL OR background_type IN ('NONE', 'GRADIENT', 'IMAGE', 'ANIMATED')),
    CONSTRAINT ck_appearance_opacity CHECK (
        background_opacity BETWEEN 0 AND 1 AND component_opacity BETWEEN 0 AND 1
    ),
    CONSTRAINT ck_appearance_blur CHECK (background_blur >= 0),
    CONSTRAINT ck_appearance_font_size CHECK (auth_font_size > 0),
    CONSTRAINT ck_appearance_booleans CHECK (auth_show_mascot IN (0, 1) AND auth_show_back_to_top IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='外观设置表';

CREATE TABLE announcement (
    id BIGINT NOT NULL AUTO_INCREMENT,
    title VARCHAR(120) NOT NULL COMMENT '公告标题',
    summary VARCHAR(255) DEFAULT NULL COMMENT '公告摘要',
    content VARCHAR(2000) DEFAULT NULL COMMENT '公告正文',
    category VARCHAR(20) NOT NULL DEFAULT 'store' COMMENT '公告分类',
    pinned TINYINT NOT NULL DEFAULT 0 COMMENT '是否置顶',
    hot TINYINT NOT NULL DEFAULT 0 COMMENT '是否热门',
    enabled TINYINT NOT NULL DEFAULT 1 COMMENT '是否启用',
    view_count INT NOT NULL DEFAULT 0 COMMENT '浏览量',
    published_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '发布时间',
    updated_by BIGINT DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_announcement_enabled_published (enabled, published_at),
    KEY idx_announcement_updater (updated_by),
    CONSTRAINT fk_announcement_updater FOREIGN KEY (updated_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_announcement_booleans CHECK (pinned IN (0, 1) AND hot IN (0, 1) AND enabled IN (0, 1)),
    CONSTRAINT ck_announcement_view_count CHECK (view_count >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='首页公告栏';
CREATE TABLE user_feedback (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT DEFAULT NULL,
    username VARCHAR(50) NOT NULL,
    nickname VARCHAR(60) DEFAULT NULL,
    role VARCHAR(20) NOT NULL,
    content VARCHAR(1000) NOT NULL,
    contact VARCHAR(100) DEFAULT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    handled_by BIGINT DEFAULT NULL,
    handled_by_name VARCHAR(60) DEFAULT NULL,
    handled_at DATETIME(3) DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_feedback_status_created (status, created_at),
    KEY idx_feedback_user_created (user_id, created_at),
    KEY idx_feedback_handled_by (handled_by),
    CONSTRAINT fk_feedback_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT fk_feedback_handler FOREIGN KEY (handled_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_feedback_role CHECK (role IN ('CUSTOMER', 'STAFF', 'ADMIN')),
    CONSTRAINT ck_feedback_status CHECK (status IN ('PENDING', 'HANDLED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户反馈';


CREATE TABLE tag_option (
    id BIGINT NOT NULL AUTO_INCREMENT,
    tag_type VARCHAR(20) NOT NULL,
    name VARCHAR(30) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    home_visible TINYINT NOT NULL DEFAULT 1 COMMENT '是否在商城首页展示',
    home_sort_order INT NOT NULL DEFAULT 0 COMMENT '商城首页展示排序',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_tag_type_name (tag_type, name),
    KEY idx_tag_type_sort (tag_type, sort_order),
    KEY idx_tag_home (tag_type, home_visible, home_sort_order),
    CONSTRAINT ck_tag_option_home_visible CHECK (home_visible IN (0, 1)),
    CONSTRAINT ck_tag_option_sort CHECK (sort_order >= 0 AND home_sort_order >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品标签选项表';

CREATE TABLE tag_type_setting (
    tag_type VARCHAR(20) NOT NULL,
    max_select_count INT NOT NULL DEFAULT 8,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (tag_type),
    CONSTRAINT ck_tag_type_max_select CHECK (max_select_count BETWEEN 1 AND 30)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='标签类型配置表';

CREATE TABLE metric_config (
    id TINYINT NOT NULL DEFAULT 1,
    price_mid_threshold DECIMAL(10,2) NOT NULL DEFAULT 100.00,
    price_high_threshold DECIMAL(10,2) NOT NULL DEFAULT 300.00,
    stock_low_threshold INT NOT NULL DEFAULT 10,
    stock_high_threshold INT NOT NULL DEFAULT 50,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT ck_metric_config_singleton CHECK (id = 1),
    CONSTRAINT ck_metric_config_price CHECK (price_mid_threshold >= 0 AND price_high_threshold >= price_mid_threshold),
    CONSTRAINT ck_metric_config_stock CHECK (stock_low_threshold >= 0 AND stock_high_threshold >= stock_low_threshold)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='价格带与库存指标配置表';

CREATE TABLE order_setting (
    id TINYINT NOT NULL DEFAULT 1,
    payment_timeout_minutes INT NOT NULL DEFAULT 30,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT ck_order_setting_singleton CHECK (id = 1),
    CONSTRAINT ck_order_setting_timeout CHECK (payment_timeout_minutes BETWEEN 1 AND 1440)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='订单业务配置表';

  CREATE TABLE retention_setting (
      id TINYINT NOT NULL DEFAULT 1,
      cleanup_cron VARCHAR(64) NOT NULL DEFAULT '0 30 3 * * *',
      auto_cleanup_enabled TINYINT NOT NULL DEFAULT 1,
      auto_tables VARCHAR(255) NOT NULL DEFAULT 'OPERATION_LOG,AI_CALL_LOG,RECOMMENDATION_LOG,CUSTOMER_ACTIVITY_EVENT',
      operation_log_days INT NOT NULL DEFAULT 180,
      staff_menu_operation_log_days INT NOT NULL DEFAULT 180,
      ai_call_log_days INT NOT NULL DEFAULT 180,
      recommendation_log_days INT NOT NULL DEFAULT 90,
      customer_activity_days INT NOT NULL DEFAULT 90,
      customer_online_session_days INT NOT NULL DEFAULT 30,
      coupon_distribution_days INT NOT NULL DEFAULT 180,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      CONSTRAINT ck_retention_setting_singleton CHECK (id = 1),
      CONSTRAINT ck_retention_auto_enabled CHECK (auto_cleanup_enabled IN (0, 1)),
      CONSTRAINT ck_retention_days CHECK (
          operation_log_days BETWEEN 1 AND 3650
          AND staff_menu_operation_log_days BETWEEN 1 AND 3650
          AND ai_call_log_days BETWEEN 1 AND 3650
          AND recommendation_log_days BETWEEN 1 AND 3650
          AND customer_activity_days BETWEEN 1 AND 3650
          AND customer_online_session_days BETWEEN 1 AND 3650
          AND coupon_distribution_days BETWEEN 1 AND 3650
      )
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='数据维护自动清理配置表';

CREATE TABLE user_theme_preference (
    user_id BIGINT NOT NULL,
    mode VARCHAR(20) NOT NULL DEFAULT 'system',
    palette VARCHAR(40) NOT NULL DEFAULT 'default',
    accent VARCHAR(20) NOT NULL DEFAULT 'sky',
    custom_accent VARCHAR(20) NOT NULL DEFAULT '#38bdf8',
    font_family VARCHAR(20) NOT NULL DEFAULT 'default',
    font_size DECIMAL(5,2) NOT NULL DEFAULT 14.00,
    radius VARCHAR(20) NOT NULL DEFAULT 'default',
    density VARCHAR(20) NOT NULL DEFAULT 'comfortable',
    sidebar_style VARCHAR(20) NOT NULL DEFAULT 'follow',
    scale DECIMAL(5,3) NOT NULL DEFAULT 1.000,
    reduce_motion TINYINT NOT NULL DEFAULT 0,
    high_contrast TINYINT NOT NULL DEFAULT 0,
    background VARCHAR(20) NOT NULL DEFAULT 'solid',
    background_image VARCHAR(500) DEFAULT NULL,
    background_opacity DECIMAL(4,3) NOT NULL DEFAULT 0.820,
    background_blur INT NOT NULL DEFAULT 0,
    component_opacity DECIMAL(4,3) NOT NULL DEFAULT 1.000,
    sidebar_pinned TINYINT NOT NULL DEFAULT 0,
    sidebar_locked TINYINT NOT NULL DEFAULT 0,
    map_snap_to_landmark TINYINT NOT NULL DEFAULT 0,
    map_show_delivery_radius TINYINT NOT NULL DEFAULT 1,
    topbar_visible TINYINT NOT NULL DEFAULT 1,
    nav_layout VARCHAR(20) NOT NULL DEFAULT 'sidebar',
    mascot_model VARCHAR(20) NOT NULL DEFAULT 'Diana',
    mascot_collapsed TINYINT NOT NULL DEFAULT 0,
    coupon_admin_overview_chart TINYINT NOT NULL DEFAULT 1,
    coupon_admin_visual_stats TINYINT NOT NULL DEFAULT 1,
    coupon_staff_overview TINYINT NOT NULL DEFAULT 0,
    coupon_staff_card_chart TINYINT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (user_id),
    CONSTRAINT fk_theme_pref_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE CASCADE,
    CONSTRAINT ck_theme_pref_nav_layout CHECK (nav_layout IN ('sidebar', 'top')),
    CONSTRAINT ck_theme_pref_opacity CHECK (
        background_opacity BETWEEN 0 AND 1 AND component_opacity BETWEEN 0 AND 1
    ),
    CONSTRAINT ck_theme_pref_scale CHECK (font_size > 0 AND scale > 0 AND background_blur >= 0),
    CONSTRAINT ck_theme_pref_booleans CHECK (
        reduce_motion IN (0, 1) AND high_contrast IN (0, 1) AND sidebar_pinned IN (0, 1)
        AND sidebar_locked IN (0, 1) AND map_snap_to_landmark IN (0, 1)
        AND map_show_delivery_radius IN (0, 1) AND topbar_visible IN (0, 1)
        AND mascot_collapsed IN (0, 1) AND coupon_admin_overview_chart IN (0, 1)
        AND coupon_admin_visual_stats IN (0, 1) AND coupon_staff_overview IN (0, 1)
        AND coupon_staff_card_chart IN (0, 1)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户外观偏好表';

CREATE TABLE staff_user_menu_config (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    menu_key VARCHAR(64) NOT NULL,
    enabled TINYINT NOT NULL DEFAULT 1,
    scope VARCHAR(16) NOT NULL DEFAULT 'MAINTAIN',
    updated_by BIGINT DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_staff_user_menu (user_id, menu_key),
    KEY idx_staff_user_menu_updated (updated_at),
    KEY idx_staff_user_menu_updater (updated_by),
    CONSTRAINT fk_staff_user_menu_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE CASCADE,
    CONSTRAINT fk_staff_user_menu_updated_by FOREIGN KEY (updated_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_staff_user_menu_enabled CHECK (enabled IN (0, 1)),
    CONSTRAINT ck_staff_user_menu_scope CHECK (scope IN ('FULL', 'MAINTAIN', 'READ_ONLY'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='店员菜单与操作范围配置';

CREATE TABLE staff_menu_template (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(30) NOT NULL,
    description VARCHAR(200) NOT NULL DEFAULT '',
    icon VARCHAR(30) NOT NULL DEFAULT 'shield',
    tone VARCHAR(20) NOT NULL DEFAULT 'sage',
    menus_json TEXT NOT NULL,
    created_by BIGINT DEFAULT NULL,
    updated_by BIGINT DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_staff_menu_template_name (name),
    KEY idx_staff_menu_template_created_by (created_by),
    KEY idx_staff_menu_template_updated_by (updated_by),
    CONSTRAINT fk_staff_menu_template_created_by FOREIGN KEY (created_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT fk_staff_menu_template_updated_by FOREIGN KEY (updated_by) REFERENCES sys_user (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='店员角色模板';

INSERT INTO sys_user (id, username, password, nickname, phone, email, role, status, created_at) VALUES
(1, 'admin', '$2a$10$35/6kxXtuaL1EReRCGBtkOJLxqGRTaneTZfa2a9J/7LDnOOMfYsb2', '系统管理员', '13800000001', 'admin@flower.local', 'ADMIN', 'ENABLED', DATE_SUB(NOW(), INTERVAL 180 DAY)),
(2, 'staff', '$2a$10$uTa4iQ7rC4shnrvDBGtjTeg40A3TRTfAWzSq8sSVTEryfxRCXF9ka', '花艺店员', '13800000002', 'staff@flower.local', 'STAFF', 'ENABLED', DATE_SUB(NOW(), INTERVAL 150 DAY)),
(3, 'customer', '$2a$10$UOWDZ803o1iJSyi9sC2D3.ZlTtg2qIYK0E8lZ9TaRLYe0OiV5w2CO', '小玫', '13900000003', 'customer@flower.local', 'CUSTOMER', 'ENABLED', DATE_SUB(NOW(), INTERVAL 120 DAY)),
(4, 'alice', '$2a$10$0tqIg0C4j23jTHWxyU5JQObjXiseEH6hQf8kq9eAYs9C04f/AfH0O', '爱丽丝', '13900000004', 'alice@flower.local', 'CUSTOMER', 'ENABLED', DATE_SUB(NOW(), INTERVAL 90 DAY)),
(5, 'bob', '$2a$10$UOWDZ803o1iJSyi9sC2D3.ZlTtg2qIYK0E8lZ9TaRLYe0OiV5w2CO', '新用户鲍勃', '13900000005', 'bob@flower.local', 'CUSTOMER', 'ENABLED', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(6, 'disabled', '$2a$10$UOWDZ803o1iJSyi9sC2D3.ZlTtg2qIYK0E8lZ9TaRLYe0OiV5w2CO', '已停用用户', '13900000006', 'disabled@flower.local', 'CUSTOMER', 'DISABLED', DATE_SUB(NOW(), INTERVAL 30 DAY));

INSERT INTO staff_menu_template
(id, name, description, icon, tone, menus_json, created_by, updated_by, created_at, updated_at) VALUES
(1, '门店店长', '覆盖商品、订单、客户与门店协作，适合负责整店运营的伙伴。', 'shield', 'sage',
 '[{"key":"staff.products","enabled":true,"scope":"FULL"},{"key":"staff.catalog","enabled":true,"scope":"FULL"},{"key":"staff.tags","enabled":true,"scope":"FULL"},{"key":"staff.metrics","enabled":true,"scope":"MAINTAIN"},{"key":"staff.orders","enabled":true,"scope":"MAINTAIN"},{"key":"staff.inventory","enabled":true,"scope":"MAINTAIN"},{"key":"staff.service","enabled":true,"scope":"MAINTAIN"},{"key":"staff.insights","enabled":true,"scope":"READ_ONLY"},{"key":"staff.coupons","enabled":true,"scope":"FULL"},{"key":"staff.store","enabled":true,"scope":"READ_ONLY"},{"key":"staff.ai","enabled":true,"scope":"FULL"}]',
 1, 1, DATE_SUB(NOW(), INTERVAL 120 DAY), DATE_SUB(NOW(), INTERVAL 120 DAY)),
(2, '花艺师', '专注商品维护、库存准备与订单制作，减少日常操作干扰。', 'flower', 'sand',
 '[{"key":"staff.products","enabled":true,"scope":"MAINTAIN"},{"key":"staff.catalog","enabled":true,"scope":"MAINTAIN"},{"key":"staff.tags","enabled":true,"scope":"MAINTAIN"},{"key":"staff.metrics","enabled":true,"scope":"MAINTAIN"},{"key":"staff.orders","enabled":true,"scope":"MAINTAIN"},{"key":"staff.inventory","enabled":true,"scope":"MAINTAIN"},{"key":"staff.service","enabled":true,"scope":"MAINTAIN"},{"key":"staff.insights","enabled":false,"scope":"READ_ONLY"},{"key":"staff.coupons","enabled":false,"scope":"READ_ONLY"},{"key":"staff.store","enabled":true,"scope":"READ_ONLY"},{"key":"staff.ai","enabled":true,"scope":"FULL"}]',
 1, 1, DATE_SUB(NOW(), INTERVAL 120 DAY), DATE_SUB(NOW(), INTERVAL 120 DAY)),
(3, '客户顾问', '负责订单咨询、售后沟通与优惠券发放，及时照顾客户体验。', 'headset', 'lavender',
 '[{"key":"staff.products","enabled":false,"scope":"MAINTAIN"},{"key":"staff.catalog","enabled":false,"scope":"MAINTAIN"},{"key":"staff.tags","enabled":false,"scope":"MAINTAIN"},{"key":"staff.metrics","enabled":false,"scope":"MAINTAIN"},{"key":"staff.orders","enabled":true,"scope":"FULL"},{"key":"staff.inventory","enabled":false,"scope":"MAINTAIN"},{"key":"staff.service","enabled":true,"scope":"FULL"},{"key":"staff.insights","enabled":true,"scope":"READ_ONLY"},{"key":"staff.coupons","enabled":true,"scope":"FULL"},{"key":"staff.store","enabled":true,"scope":"READ_ONLY"},{"key":"staff.ai","enabled":true,"scope":"FULL"}]',
 1, 1, DATE_SUB(NOW(), INTERVAL 120 DAY), DATE_SUB(NOW(), INTERVAL 120 DAY)),
(4, '配送专员', '查看配送订单、更新库存并跟踪送达，聚焦履约链路。', 'truck', 'blue',
 '[{"key":"staff.products","enabled":false,"scope":"MAINTAIN"},{"key":"staff.catalog","enabled":false,"scope":"MAINTAIN"},{"key":"staff.tags","enabled":false,"scope":"MAINTAIN"},{"key":"staff.metrics","enabled":false,"scope":"MAINTAIN"},{"key":"staff.orders","enabled":true,"scope":"MAINTAIN"},{"key":"staff.inventory","enabled":true,"scope":"MAINTAIN"},{"key":"staff.service","enabled":false,"scope":"MAINTAIN"},{"key":"staff.insights","enabled":false,"scope":"READ_ONLY"},{"key":"staff.coupons","enabled":false,"scope":"READ_ONLY"},{"key":"staff.store","enabled":true,"scope":"READ_ONLY"},{"key":"staff.ai","enabled":true,"scope":"FULL"}]',
 1, 1, DATE_SUB(NOW(), INTERVAL 120 DAY), DATE_SUB(NOW(), INTERVAL 120 DAY));

INSERT INTO user_address (id, user_id, receiver_name, receiver_phone, label, province, city, district, detail_address, formatted_address, longitude, latitude, is_default, created_at) VALUES
(1, 3, '小玫', '13900000003', '家', '上海市', '上海市', '徐汇区', '衡山路88号1号楼502', '上海市徐汇区衡山路88号', 121.4468000, 31.2043000, 1, DATE_SUB(NOW(), INTERVAL 100 DAY)),
(2, 3, '小玫', '13900000003', '公司', '上海市', '上海市', '静安区', '南京西路1266号恒隆广场20层', '上海市静安区南京西路1266号', 121.4539000, 31.2279000, 0, DATE_SUB(NOW(), INTERVAL 80 DAY)),
(3, 4, '爱丽丝', '13900000004', '家', '上海市', '上海市', '静安区', '南京西路1266号', '上海市静安区南京西路1266号', 121.4539000, 31.2279000, 1, DATE_SUB(NOW(), INTERVAL 60 DAY));

INSERT INTO product (id, name, category, flower_meaning, occasion_tags, festival_tags, price, original_price, stock, image_url, description, season_suitability, sales_count, rating_avg, rating_count, status, created_at) VALUES
(1, '经典红玫瑰礼盒·11朵', '玫瑰', '热烈爱情，至死不渝', '表白,纪念日,生日', '情人节,七夕', 199.00, 239.00, 120, '/images/products/rose-11.svg', '精选厄瓜多尔红玫瑰11朵，搭配尤加利叶与雾面礼盒，适合表白与纪念日。', 'ALL', 320, 4.80, 86, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 160 DAY)),
(2, '香槟玫瑰·99朵', '玫瑰', '天长地久，只此一人', '求婚,纪念日,表白', '情人节,七夕', 599.00, 699.00, 43, '/images/products/rose-99.svg', '99朵香槟玫瑰巨型花束，手工包扎，适合求婚与重要纪念日。', 'ALL', 96, 4.90, 30, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 155 DAY)),
(3, '粉色康乃馨花束', '康乃馨', '感恩母爱，温柔守护', '母亲节,教师节,生日', '母亲节,教师节', 129.00, 159.00, 80, '/images/products/carnation-pink.svg', '粉色康乃馨搭配洋桔梗，温柔配色，送给母亲与老师的心意之选。', 'SPRING', 210, 4.70, 55, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 150 DAY)),
(4, '白百合花束', '百合', '纯洁高雅，百年好合', '婚礼,开业,生日', '春节', 159.00, 199.00, 60, '/images/products/lily-white.svg', '香水百合6枝，搭配白色满天星，清雅大气，适合婚礼与开业。', 'ALL', 180, 4.60, 40, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 145 DAY)),
(5, '向日葵花束', '向日葵', '阳光忠诚，勇敢追梦', '毕业季,生日,探望', '毕业季', 109.00, 139.00, 90, '/images/products/sunflower.svg', '向日葵5枝搭配尤加利叶，明亮温暖，为毕业与生日送上祝福。', 'SUMMER', 150, 4.50, 33, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 140 DAY)),
(6, '郁金香花束', '郁金香', '爱的告白，优雅浪漫', '情人节,生日,日常', '情人节', 139.00, 169.00, 70, '/images/products/tulip.svg', '进口郁金香10枝，色彩柔和，日常送花与告白皆宜。', 'SPRING', 130, 4.60, 25, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 130 DAY)),
(7, '混搭鲜花礼盒', '混合花束', '温暖祝福，日日欢喜', '生日,日常,探望', '', 189.00, 229.00, 100, '/images/products/mixed-box.svg', '玫瑰、洋桔梗、小雏菊混搭礼盒，明亮配色，适合日常送礼。', 'ALL', 260, 4.70, 62, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 120 DAY)),
(8, '永生玫瑰礼盒', '永生花', '永恒的爱，永不凋零', '情人节,纪念日,求婚', '情人节,七夕', 329.00, 399.00, 30, '/images/products/preserved-rose.svg', '厄瓜多尔永生玫瑰搭配玻璃罩与灯串，长久保存的浪漫纪念。', 'ALL', 88, 4.80, 21, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 110 DAY)),
(9, '绿色小盆栽', '绿植', '生机陪伴，清新每一天', '日常,办公', '', 49.00, 69.00, 150, '/images/products/green-plant.svg', '易打理绿植盆栽，附赠养护卡片，适合办公桌与家居点缀。', 'ALL', 400, 4.40, 70, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 100 DAY)),
(10, '满天星花束', '满天星', '思念守望，温柔星河', '生日,日常,毕业季', '毕业季', 79.00, 99.00, 120, '/images/products/babys-breath.svg', '大束满天星，轻盈如星，适合日常惊喜与毕业赠礼。', 'ALL', 190, 4.30, 28, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 95 DAY)),
(11, '康乃馨百合组合', '混合花束', '感恩祝福，平安顺遂', '母亲节,教师节,探望', '母亲节,教师节', 169.00, 199.00, 65, '/images/products/carnation-lily.svg', '康乃馨与百合组合花束，表达感恩与祝福，长辈送礼首选。', 'SPRING', 143, 4.70, 37, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 90 DAY)),
(12, '圣诞花环', '礼盒', '节日祝福，温暖团圆', '圣诞派对,新年', '圣诞节,春节', 119.00, 149.00, 50, '/images/products/christmas-wreath.svg', '松枝与红果手工花环，节日氛围浓厚，可悬挂于门庭。', 'WINTER', 100, 4.50, 18, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 85 DAY)),
(13, '七夕星空玫瑰', '玫瑰', '浪漫星河，只为你来', '七夕,情人节,表白', '七夕,情人节', 269.00, 319.00, 45, '/images/products/starry-rose.svg', '蓝白玫瑰与满天星打造星空主题花束，七夕限定设计。', 'SUMMER', 120, 4.90, 26, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 80 DAY)),
(14, '婚礼手捧花', '混合花束', '百年好合，幸福启程', '婚礼,纪念日', '', 399.00, 459.00, 20, '/images/products/wedding-bouquet.svg', '新娘手捧花，白玫瑰与洋桔梗手工定制，可预约色系搭配。', 'ALL', 66, 4.80, 15, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 75 DAY)),
(15, '下架测试百合', '百合', '测试商品', '日常', '', 99.00, 129.00, 10, '/images/products/lily-test.svg', '用于验证下架商品不可下单。', 'ALL', 0, 0.00, 0, 'OFF_SHELF', DATE_SUB(NOW(), INTERVAL 60 DAY)),
(16, '康乃馨单支', '康乃馨', '感恩每一天', '母亲节,教师节,日常', '母亲节,教师节', 19.00, 29.00, 6, '/images/products/carnation-single.svg', '单支康乃馨，简单心意，适合日常表达感谢。', 'SPRING', 500, 4.20, 12, 'ON_SALE', DATE_SUB(NOW(), INTERVAL 50 DAY));

INSERT INTO flower_material (id, name, latin_name, note, color_hex, enabled, sort_order) VALUES
(1, '红玫瑰', 'Rosa rugosa', '主花，热烈浓郁，适合表达爱意', '#B23A48', 1, 10),
(2, '尤加利', 'Eucalyptus cinerea', '叶材，清冽木质香，增加线条感', '#7D8F69', 1, 20),
(3, '洋桔梗', 'Eustoma grandiflorum', '配花，花瓣层叠柔和', '#E8B4C8', 1, 30),
(4, '满天星', 'Gypsophila paniculata', '点缀花，轻盈星点', '#F2EFE9', 1, 40),
(5, '康乃馨', 'Dianthus caryophyllus', '主花，温柔耐放，适合感恩主题', '#E7A6B1', 1, 50),
(6, '香水百合', 'Lilium orientalis', '主花，清雅芬芳', '#F7F3EA', 1, 60),
(7, '向日葵', 'Helianthus annuus', '主花，明亮勇敢', '#E9B949', 1, 70),
(8, '郁金香', 'Tulipa gesneriana', '主花，优雅柔和', '#D96C75', 1, 80);

INSERT INTO wrap_color (id, name, hex, ring_hex, description, enabled, sort_order) VALUES
(1, '雾面米白', '#EFE7D8', '#D7CBB8', '经典百搭，突出花材本色', 1, 10),
(2, '苔藓绿', '#6F7D5C', '#4E5B41', '自然森系，适合枝叶类花束', 1, 20),
(3, '胭脂粉', '#D9A6B0', '#B77A86', '柔和浪漫，适合告白与纪念日', 1, 30),
(4, '夜墨黑', '#2E3034', '#17181A', '利落高级，适合红玫瑰', 1, 40),
(5, '香槟金', '#C9A86A', '#A88A4E', '温润典雅，适合婚礼与庆典', 1, 50);

INSERT INTO business_hour (day_of_week, open_time, close_time, enabled, note) VALUES
(1, '09:00:00', '20:00:00', 1, '周一鲜切花正常供应'),
(2, '09:00:00', '20:00:00', 1, '周二鲜切花正常供应'),
(3, '09:00:00', '20:00:00', 1, '周三鲜切花正常供应'),
(4, '09:00:00', '20:00:00', 1, '周四鲜切花正常供应'),
(5, '09:00:00', '20:00:00', 1, '周五鲜切花正常供应'),
(6, '09:00:00', '20:00:00', 1, '周末建议提前预约'),
(7, '09:00:00', '20:00:00', 1, '周末建议提前预约');

INSERT INTO product_flower_material (product_id, material_id, sort_order) VALUES
(1, 1, 10), (1, 2, 20),
(2, 1, 10), (2, 2, 20),
(3, 5, 10), (3, 3, 20),
(4, 6, 10), (4, 4, 20),
(5, 7, 10), (5, 2, 20),
(6, 8, 10), (6, 2, 20),
(7, 1, 10), (7, 3, 20), (7, 4, 30),
(8, 1, 10), (8, 2, 20),
(10, 4, 10),
(11, 5, 10), (11, 6, 20),
(13, 1, 10), (13, 4, 20),
(14, 1, 10), (14, 3, 20), (14, 6, 30),
(15, 6, 10),
(16, 5, 10);

INSERT INTO product_spec (id, product_id, name, description, price, sort_order, enabled) VALUES
(1, 1, '心动款 · 11枝', '11朵红玫瑰搭配尤加利叶，适合日常告白', 199.00, 10, 1),
(2, 1, '深爱款 · 19枝', '19朵红玫瑰，加入满天星点缀，更有层次', 329.00, 20, 1),
(3, 1, '至臻款 · 33枝', '33朵红玫瑰，仪式感十足的纪念日选择', 529.00, 30, 1),
(4, 2, '经典款 · 99枝', '99朵香槟玫瑰，巨型花束手工包扎', 599.00, 10, 1),
(5, 7, '日常款', '玫瑰、洋桔梗与满天星混搭', 189.00, 10, 1),
(6, 7, '丰盛款', '加大花量，适合生日与探望', 269.00, 20, 1),
(7, 13, '星河款 · 11枝', '蓝白玫瑰与满天星，轻巧日常款', 269.00, 10, 1),
(8, 13, '璀璨款 · 19枝', '加量蓝白玫瑰，适合表白与纪念日', 399.00, 20, 1),
(9, 14, '经典手捧款', '白玫瑰、洋桔梗与香水百合经典搭配', 399.00, 10, 1),
(10, 14, '臻选定制款', '加量花材，支持预约色系搭配', 529.00, 20, 1),
(11, 15, '测试款 · 6枝', '下架测试用百合花束', 99.00, 10, 1),
(12, 16, '单支款', '单支康乃馨，日常表达感谢', 19.00, 10, 1);

INSERT INTO product_spec_flower (spec_id, material_id, quantity) VALUES
(1, 1, 11), (1, 2, 3),
(2, 1, 19), (2, 2, 5), (2, 4, 2),
(3, 1, 33), (3, 2, 8), (3, 4, 3),
(4, 1, 99), (4, 2, 12),
(5, 1, 6), (5, 3, 4), (5, 4, 2),
(6, 1, 9), (6, 3, 6), (6, 4, 3),
(7, 1, 11), (7, 4, 2),
(8, 1, 19), (8, 4, 3),
(9, 1, 12), (9, 3, 6), (9, 6, 4),
(10, 1, 18), (10, 3, 8), (10, 6, 6),
(11, 6, 6),
(12, 5, 1);

INSERT INTO shop_order (id, order_no, user_id, total_amount, pay_amount, status, receiver_name, receiver_phone, receiver_address, receiver_longitude, receiver_latitude, remark, greeting_card, delivery_at, cancel_reason, payment_expire_at, paid_at, completed_at, version, created_at) VALUES
(1, 'FL202605010001', 3, 358.00, 358.00, 'COMPLETED', '小玫', '13900000003', '上海市徐汇区衡山路88号', 121.4468000, 31.2043000, '请在工作日下午配送', '愿每一天都有花开的好心情。', DATE_SUB(NOW(), INTERVAL 3 DAY), NULL, NULL, DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY), 0, DATE_SUB(NOW(), INTERVAL 5 DAY)),
(2, 'FL202605020002', 4, 298.00, 298.00, 'COMPLETED', '爱丽丝', '13900000004', '上海市静安区南京西路1266号', 121.4539000, 31.2279000, '母亲节礼物，请附贺卡', '妈妈，节日快乐，愿您被温柔以待。', DATE_SUB(NOW(), INTERVAL 8 DAY), NULL, NULL, DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_SUB(NOW(), INTERVAL 8 DAY), 0, DATE_SUB(NOW(), INTERVAL 10 DAY)),
(3, 'FL202605030003', 4, 238.00, 238.00, 'PENDING_PAYMENT', '爱丽丝', '13900000004', '上海市静安区南京西路1266号', 121.4539000, 31.2279000, NULL, NULL, DATE_ADD(NOW(), INTERVAL 2 DAY), NULL, DATE_ADD(NOW(), INTERVAL 30 MINUTE), NULL, NULL, 0, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(4, 'FL202605040004', 3, 599.00, 599.00, 'CANCELLED', '小玫', '13900000003', '上海市徐汇区衡山路88号', 121.4468000, 31.2043000, NULL, NULL, NULL, '临时取消，改日再订', NULL, NULL, NULL, 0, DATE_SUB(NOW(), INTERVAL 15 DAY)),
(5, 'FL202605050005', 4, 189.00, 189.00, 'PAID', '爱丽丝', '13900000004', '上海市静安区南京西路1266号', 121.4539000, 31.2279000, '希望18点前送达', '谢谢你一直陪在我身边。', DATE_ADD(NOW(), INTERVAL 1 DAY), NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR), NULL, 0, DATE_SUB(NOW(), INTERVAL 2 HOUR));

INSERT INTO order_item (id, order_id, product_id, product_name, product_image, category, spec_id, spec_name, wrap_id, wrap_name, flower_summary, gift_accessories, unit_price, quantity, subtotal, reviewed) VALUES
(1, 1, 1, '经典红玫瑰礼盒·11朵', '/images/products/rose-11.svg', '玫瑰', 1, '心动款 · 11枝', 1, '雾面米白', '红玫瑰 ×11、尤加利 ×3', '手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1', 199.00, 1, 199.00, 1),
(2, 1, 4, '白百合花束', '/images/products/lily-white.svg', '百合', 0, NULL, 2, '苔藓绿', '香水百合、满天星', '手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1', 159.00, 1, 159.00, 0),
(3, 2, 3, '粉色康乃馨花束', '/images/products/carnation-pink.svg', '康乃馨', 0, NULL, 3, '胭脂粉', '康乃馨、洋桔梗', '手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1', 129.00, 1, 129.00, 1),
(4, 2, 11, '康乃馨百合组合', '/images/products/carnation-lily.svg', '混合花束', 0, NULL, 1, '雾面米白', '康乃馨、香水百合', '手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1', 169.00, 1, 169.00, 0),
(5, 3, 12, '圣诞花环', '/images/products/christmas-wreath.svg', '礼盒', 0, NULL, 2, '苔藓绿', NULL, '手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1', 119.00, 2, 238.00, 0),
(6, 4, 2, '香槟玫瑰·99朵', '/images/products/rose-99.svg', '玫瑰', 4, '经典款 · 99枝', 4, '夜墨黑', '红玫瑰 ×99、尤加利 ×12', '手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1', 599.00, 1, 599.00, 0),
(7, 5, 7, '混搭鲜花礼盒', '/images/products/mixed-box.svg', '混合花束', 5, '日常款', 1, '雾面米白', '红玫瑰 ×6、洋桔梗 ×4、满天星 ×2', '手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1', 189.00, 1, 189.00, 0);

INSERT INTO coupon (id, name, threshold_amount, discount_amount, scope_type, valid_from, valid_to, status, created_at) VALUES
(1, '新客立减20元券', 99.00, 20.00, 'ALL', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), 'ENABLED', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, '玫瑰系列满199减30', 199.00, 30.00, 'PRODUCT', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), 'ENABLED', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(3, '已停用测试券', 50.00, 10.00, 'ALL', NULL, NULL, 'DISABLED', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(4, '每日专享满129减15', 129.00, 15.00, 'ALL', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), 'ENABLED', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(5, '节日限定满299减50', 299.00, 50.00, 'ALL', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), 'ENABLED', DATE_SUB(NOW(), INTERVAL 1 DAY));

INSERT INTO coupon_product (coupon_id, product_id) VALUES
(2, 1), (2, 2);

INSERT INTO user_coupon (id, coupon_id, user_id, name, threshold_amount, discount_amount, scope_type, valid_from, valid_to, status, source_order_id, issued_by, created_at) VALUES
(1, 1, 3, '新客立减20元券', 99.00, 20.00, 'ALL', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), 'UNUSED', 1, 2, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, 2, 4, '玫瑰系列满199减30', 199.00, 30.00, 'PRODUCT', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), 'UNUSED', 2, 2, DATE_SUB(NOW(), INTERVAL 1 DAY));

INSERT INTO user_coupon_product (user_coupon_id, product_id) VALUES
(2, 1), (2, 2);

INSERT INTO coupon_distribution (id, coupon_id, title, audience_type, claim_expire_minutes, remark, created_by, created_at) VALUES
(1, 1, '新人见面礼', 'ALL', 1440, '首页限时领取，领取后可在有效期内使用', 1, DATE_SUB(NOW(), INTERVAL 1 HOUR)),
(2, 4, '新客每日专享', 'NEW', 60, '新注册用户自动获得领取资格', 1, DATE_SUB(NOW(), INTERVAL 1 HOUR));

INSERT INTO coupon_distribution_user (distribution_id, user_id) VALUES
(1, 3), (1, 4), (1, 5);

INSERT INTO user_coupon (id, coupon_id, user_id, name, threshold_amount, discount_amount, scope_type, valid_from, valid_to, claim_expire_at, source_type, distribution_id, status, created_at) VALUES
(3, 1, 3, '新客立减20元券', 99.00, 20.00, 'ALL', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), DATE_ADD(NOW(), INTERVAL 1 DAY), 'DISTRIBUTION', 1, 'UNCLAIMED', DATE_SUB(NOW(), INTERVAL 1 HOUR)),
(4, 1, 4, '新客立减20元券', 99.00, 20.00, 'ALL', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), DATE_ADD(NOW(), INTERVAL 1 DAY), 'DISTRIBUTION', 1, 'UNCLAIMED', DATE_SUB(NOW(), INTERVAL 1 HOUR)),
(5, 1, 5, '新客立减20元券', 99.00, 20.00, 'ALL', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 30 DAY), DATE_ADD(NOW(), INTERVAL 1 DAY), 'DISTRIBUTION', 1, 'UNCLAIMED', DATE_SUB(NOW(), INTERVAL 1 HOUR));

INSERT INTO payment_record (id, payment_no, order_id, order_no, user_id, amount, channel, status, paid_at, callback_at, created_at) VALUES
(1, 'PAY202605010001', 1, 'FL202605010001', 3, 358.00, 'MOCK', 'SUCCESS', DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 5 DAY)),
(2, 'PAY202605020002', 2, 'FL202605020002', 4, 298.00, 'MOCK', 'SUCCESS', DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_SUB(NOW(), INTERVAL 10 DAY)),
(3, 'PAY202605030003', 3, 'FL202605030003', 4, 238.00, 'MOCK', 'PENDING', NULL, NULL, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(4, 'PAY202605040004', 4, 'FL202605040004', 3, 599.00, 'MOCK', 'FAILED', NULL, NULL, DATE_SUB(NOW(), INTERVAL 15 DAY)),
(5, 'PAY202605050005', 5, 'FL202605050005', 4, 189.00, 'MOCK', 'SUCCESS', DATE_SUB(NOW(), INTERVAL 2 HOUR), DATE_SUB(NOW(), INTERVAL 2 HOUR), DATE_SUB(NOW(), INTERVAL 2 HOUR));

INSERT INTO fulfillment_record (id, order_id, order_no, node, operator_id, operator_name, remark, created_at) VALUES
(1, 1, 'FL202605010001', 'ACCEPTED', 2, '花艺店员', '门店已接单', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(2, 1, 'FL202605010001', 'PREPARING', 2, '花艺店员', '花材已备齐，开始制作', DATE_SUB(NOW(), INTERVAL 4 DAY)),
(3, 1, 'FL202605010001', 'DELIVERING', 2, '花艺店员', '骑手已取货', DATE_SUB(NOW(), INTERVAL 4 DAY)),
(4, 1, 'FL202605010001', 'SIGNED', 2, '花艺店员', '客户已签收', DATE_SUB(NOW(), INTERVAL 3 DAY)),
(5, 2, 'FL202605020002', 'ACCEPTED', 2, '花艺店员', '预约单已接单', DATE_SUB(NOW(), INTERVAL 10 DAY)),
(6, 2, 'FL202605020002', 'PREPARING', 2, '花艺店员', '贺卡已写好', DATE_SUB(NOW(), INTERVAL 9 DAY)),
(7, 2, 'FL202605020002', 'DELIVERING', 2, '花艺店员', '已出发配送', DATE_SUB(NOW(), INTERVAL 9 DAY)),
(8, 2, 'FL202605020002', 'SIGNED', 2, '花艺店员', '本人签收', DATE_SUB(NOW(), INTERVAL 8 DAY));

INSERT INTO review (id, order_id, order_item_id, user_id, product_id, rating, content, reply, status, created_at) VALUES
(1, 1, 1, 3, 1, 5, '花很新鲜，包装精致，配送也很准时。', '感谢您的认可，期待再次为您送花。', 'VISIBLE', DATE_SUB(NOW(), INTERVAL 3 DAY)),
(2, 2, 3, 4, 3, 5, '妈妈很喜欢，颜色比图片还温柔。', NULL, 'VISIBLE', DATE_SUB(NOW(), INTERVAL 8 DAY));

INSERT INTO inventory_record (id, product_id, product_name, change_type, change_quantity, stock_before, stock_after, order_no, operator_id, operator_name, remark, created_at) VALUES
(1, 1, '经典红玫瑰礼盒·11朵', 'ORDER_DEDUCT', -1, 121, 120, 'FL202605010001', 3, '小玫', '下单扣减库存', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(2, 4, '白百合花束', 'ORDER_DEDUCT', -1, 61, 60, 'FL202605010001', 3, '小玫', '下单扣减库存', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(3, 3, '粉色康乃馨花束', 'ORDER_DEDUCT', -1, 81, 80, 'FL202605020002', 4, '爱丽丝', '下单扣减库存', DATE_SUB(NOW(), INTERVAL 10 DAY)),
(4, 11, '康乃馨百合组合', 'ORDER_DEDUCT', -1, 66, 65, 'FL202605020002', 4, '爱丽丝', '下单扣减库存', DATE_SUB(NOW(), INTERVAL 10 DAY)),
(5, 12, '圣诞花环', 'ORDER_DEDUCT', -2, 52, 50, 'FL202605030003', 4, '爱丽丝', '下单扣减库存', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(6, 2, '香槟玫瑰·99朵', 'ORDER_DEDUCT', -1, 43, 42, 'FL202605040004', 3, '小玫', '下单扣减库存', DATE_SUB(NOW(), INTERVAL 15 DAY)),
(7, 2, '香槟玫瑰·99朵', 'ORDER_CANCEL', 1, 42, 43, 'FL202605040004', 3, '小玫', '取消订单回补库存', DATE_SUB(NOW(), INTERVAL 14 DAY)),
(8, 7, '混搭鲜花礼盒', 'ORDER_DEDUCT', -1, 101, 100, 'FL202605050005', 4, '爱丽丝', '下单扣减库存', DATE_SUB(NOW(), INTERVAL 2 HOUR));

INSERT INTO user_favorite (id, user_id, product_id, created_at) VALUES
(1, 3, 1, DATE_SUB(NOW(), INTERVAL 20 DAY)),
(2, 3, 6, DATE_SUB(NOW(), INTERVAL 18 DAY)),
(3, 3, 8, DATE_SUB(NOW(), INTERVAL 12 DAY)),
(4, 4, 3, DATE_SUB(NOW(), INTERVAL 25 DAY)),
(5, 4, 11, DATE_SUB(NOW(), INTERVAL 22 DAY)),
(6, 4, 8, DATE_SUB(NOW(), INTERVAL 6 DAY));

INSERT INTO recommendation_scene_weight (scene, content_weight, popularity_weight, festival_weight, rating_weight, enabled, updated_by, updated_at) VALUES
('home', 0.300, 0.230, 0.330, 0.140, 1, 1, DATE_SUB(NOW(), INTERVAL 30 DAY)),
('catalog', 0.250, 0.310, 0.260, 0.180, 1, 1, DATE_SUB(NOW(), INTERVAL 30 DAY)),
('recommendations', 0.460, 0.150, 0.240, 0.150, 1, 1, DATE_SUB(NOW(), INTERVAL 30 DAY)),
('product', 0.550, 0.090, 0.220, 0.140, 1, 1, DATE_SUB(NOW(), INTERVAL 30 DAY));

INSERT INTO recommendation_weight (id, content_weight, popularity_weight, festival_weight, rating_weight, updated_by, updated_at) VALUES
(1, 0.400, 0.200, 0.250, 0.150, 1, DATE_SUB(NOW(), INTERVAL 30 DAY));

INSERT INTO recommendation_log (id, user_id, scene, festival, season, cold_start, weights_json, product_ids, detail_json, created_at) VALUES
(1, 3, 'home', '情人节', 'SUMMER', 0, '{"content":0.4,"popularity":0.2,"festival":0.25,"rating":0.15}', '1,6,8,13', '[{"productId":1,"score":0.93},{"productId":8,"score":0.89}]', DATE_SUB(NOW(), INTERVAL 2 DAY)),
(2, 5, 'catalog', '无', 'SPRING', 1, '{"content":0.4,"popularity":0.2,"festival":0.25,"rating":0.15}', '7,9,10,3', '[{"productId":7,"score":0.81},{"productId":9,"score":0.78}]', DATE_SUB(NOW(), INTERVAL 1 DAY));

INSERT INTO operation_log (id, user_id, username, module, operation, method, request_uri, request_method, request_params, success, error_message, ip, duration_ms, created_at) VALUES
(1, 1, 'admin', '认证', '用户登录', 'AuthController.login', '/api/auth/login', 'POST', '{"username":"admin"}', 1, NULL, '127.0.0.1', 42, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, 2, 'staff', '履约管理', '订单接单', 'StaffOrderController.accept', '/api/staff/orders/1/accept', 'POST', NULL, 1, NULL, '127.0.0.1', 31, DATE_SUB(NOW(), INTERVAL 5 DAY));

INSERT INTO appearance_setting (id) VALUES (1);
INSERT INTO announcement
(id, title, summary, content, category, pinned, hot, enabled, view_count, published_at) VALUES
(1, '五月「玫瑰会员日」：全场满 ¥199 立减 ¥60，会员再加赠一次免费配送',
 '活动时间 5 月 20 日 00:00 — 5 月 22 日 24:00，优惠券数量有限，先到先得。',
 '亲爱的花友，一年一度的「玫瑰会员日」来啦！本周五至周日，全场鲜切花与花艺礼盒均可叠加会员日优惠券。\n① 满 ¥199 立减 ¥60，可与其他店铺券叠加使用（每单限用 1 张）；\n② 会员下单自动加赠一次同城免费配送，运费券在结算时自动抵扣；\n③ 活动期间下单满 ¥399，随单附赠「永生花小夜灯」一枚，赠完即止。\n温馨提示：活动订单高峰期配送时间可能延长 1—2 小时，我们会安排专属花艺师与您电话确认收花时间。感谢每一份耐心与喜欢。',
 'activity', 1, 1, 1, 12864, DATE_SUB(NOW(), INTERVAL 6 HOUR)),
(2, '新品上架：肯尼亚高原玫瑰「雪山」系列，39 元起尝鲜',
 '花头直径 5cm+，瓶插期 7—10 天，首批限量 300 束。',
 '「雪山」玫瑰来自肯尼亚奈瓦沙湖畔高原农场，昼夜温差大、花瓣厚实，花头直径普遍超过 5cm。\n本期上架：雪山白（19 支 / ¥99）、雪山粉（19 支 / ¥109）、雪山香槟（25 支 / ¥139）。\n首批限量 300 束，售完需等下一航班，急单请选择店内现货系列。',
 'new', 0, 0, 1, 6402, DATE_SUB(NOW(), INTERVAL 26 HOUR)),
(3, '配送调整：环城高速内「2 小时极送」服务恢复，晚间可约至 21:30',
 '冷运专车全程 4℃ 恒温，支持指定时间送达。',
 '与冷链配送伙伴完成系统升级后，环城高速以内的「2 小时极送」服务于今日恢复。\n可预约时段：每日 09:00 — 21:30，支持整点 / 半点指定时间；节假日不加价。\n偏远区域仍为「次日达」，遇极端天气会提前短信通知。',
 'delivery', 0, 0, 1, 3911, DATE_SUB(NOW(), INTERVAL 55 HOUR)),
(4, '门店公告：拾花·城南工作室试营业，到店自提享 9 折',
 '地址：城南梧桐里 12 号；营业时间 10:00 — 21:00。',
 '城南工作室已开放试营业，包含开放式花艺台、干花香氛区与小型摄影角。\n到店自提订单可享 9 折优惠（与线上优惠券不叠加），也可现场定制花束。\n每周六下午 15:00 有一场免费花艺体验课，限 8 席，可在门店小程序预约。',
 'store', 0, 0, 1, 2748, DATE_SUB(NOW(), INTERVAL 84 HOUR)),
(5, '520 预约开启：告白花盒提前 3 天预订享优先排产',
 '手写卡片 + 免费拍照记录，让心意准时抵达。',
 '520 表白季订单现已开启预约，提前 3 天下单可锁定花材并优先排产。\n全单含：手写贺卡（支持长文 300 字内）、收花瞬间拍照记录（可选）、同城冷链配送。\n高峰期建议选择 09:00—12:00 或 18:00 后送达时段，成功率更高。',
 'holiday', 0, 1, 1, 9157, DATE_SUB(NOW(), INTERVAL 98 HOUR)),
(6, '养护小课堂：芍药「睡莲期」别急着扔，温水醒花 4 小时',
 '附 3 分钟视频教程，芍药花期能延长 5 天。',
 '芍药到货时常常是紧闭的「睡莲期」花苞，这是正常的自我保护。\n醒花方法：45° 斜剪根部 2cm，去掉多余叶片，深水温水浸泡 4 小时，之后换浅水养护。\n避免阳光直射与空调出风口，花期可延长至 5—7 天。',
 'new', 0, 0, 1, 5123, DATE_SUB(NOW(), INTERVAL 162 HOUR)),
(7, '系统维护通知：本周三 02:00 — 04:00 暂停在线支付',
 '维护期间可正常浏览与加入购物车，付款稍后重试即可。',
 '为提升下单体验，我们将对支付系统进行升级维护。\n维护期间商品浏览、购物车、领券功能均正常，仅在线支付暂停。\n已生成的订单不受影响，配送照常进行。',
 'store', 0, 0, 1, 1880, DATE_SUB(NOW(), INTERVAL 193 HOUR));
INSERT INTO metric_config (id) VALUES (1);
INSERT INTO order_setting (id, payment_timeout_minutes) VALUES (1, 30);
INSERT INTO retention_setting (id, cleanup_cron, auto_tables) VALUES (1, '0 30 3 * * *', 'OPERATION_LOG,AI_CALL_LOG,RECOMMENDATION_LOG,CUSTOMER_ACTIVITY_EVENT');

INSERT INTO store (id, name, phone, province, city, district, detail_address, formatted_address, longitude, latitude, delivery_radius_km, enabled, sort_order) VALUES
(1, '花间集·徐汇旗舰店', '021-64381234', '上海市', '上海市', '徐汇区', '衡山路88号', '上海市徐汇区衡山路88号', 121.4468000, 31.2043000, 15.00, 1, 10);

UPDATE sys_user SET store_id = 1 WHERE id = 2;
UPDATE shop_order SET store_id = 1, store_name = '花间集·徐汇旗舰店', store_address = '上海市徐汇区衡山路88号', store_longitude = 121.4468000, store_latitude = 31.2043000, delivery_type = 'DELIVERY' WHERE id <= 5;

CREATE TABLE ai_call_log (
    id BIGINT NOT NULL AUTO_INCREMENT,
    request_id VARCHAR(64) NOT NULL,
    user_id BIGINT DEFAULT NULL,
    user_role VARCHAR(20) DEFAULT NULL,
    scene VARCHAR(30) NOT NULL,
    model VARCHAR(80) DEFAULT NULL,
    status VARCHAR(20) NOT NULL,
    degraded TINYINT NOT NULL DEFAULT 0,
    degraded_stage VARCHAR(60) DEFAULT NULL,
    fallback_reason VARCHAR(255) DEFAULT NULL,
    latency_ms INT NOT NULL DEFAULT 0,
    first_token_ms INT DEFAULT NULL,
    prompt_tokens INT NOT NULL DEFAULT 0,
    completion_tokens INT NOT NULL DEFAULT 0,
    total_tokens INT NOT NULL DEFAULT 0,
    llm_calls INT NOT NULL DEFAULT 0,
    embedding_calls INT NOT NULL DEFAULT 0,
    rerank_calls INT NOT NULL DEFAULT 0,
    estimated_cost DECIMAL(12,6) NOT NULL DEFAULT 0,
    request_chars INT NOT NULL DEFAULT 0,
    response_chars INT NOT NULL DEFAULT 0,
    session_id VARCHAR(64) DEFAULT NULL,
    error_code INT DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_ai_log_created (created_at),
    KEY idx_ai_log_scene (scene, created_at),
    KEY idx_ai_log_status (status, created_at),
    KEY idx_ai_log_user (user_id, created_at),
    CONSTRAINT fk_ai_log_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_ai_log_status CHECK (status IN ('SUCCESS', 'FALLBACK', 'FAILED')),
    CONSTRAINT ck_ai_log_degraded CHECK (degraded IN (0, 1)),
    CONSTRAINT ck_ai_log_metrics CHECK (
        latency_ms >= 0 AND (first_token_ms IS NULL OR first_token_ms >= 0)
        AND prompt_tokens >= 0 AND completion_tokens >= 0 AND total_tokens >= 0
        AND llm_calls >= 0 AND embedding_calls >= 0 AND rerank_calls >= 0
        AND estimated_cost >= 0 AND request_chars >= 0 AND response_chars >= 0
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 调用日志表';

CREATE TABLE ai_chat_conversation (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT DEFAULT NULL,
    session_key VARCHAR(64) DEFAULT NULL,
    scene VARCHAR(20) NOT NULL DEFAULT 'FLORIST',
    title VARCHAR(120) NOT NULL DEFAULT '新的对话',
    pinned TINYINT NOT NULL DEFAULT 0,
    pinned_at DATETIME(3) DEFAULT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    last_message_at DATETIME(3) DEFAULT NULL,
    PRIMARY KEY (id),
    KEY idx_ai_conv_user (user_id, status, pinned, updated_at),
    KEY idx_ai_conv_session (session_key, status, pinned, updated_at),
    KEY idx_ai_conv_scene (scene, user_id, status, pinned, updated_at),
    CONSTRAINT fk_ai_conv_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE CASCADE,
    CONSTRAINT ck_ai_conv_scene CHECK (scene IN ('FLORIST', 'FULFILLMENT', 'MERCHANT')),
    CONSTRAINT ck_ai_conv_status CHECK (status IN ('ACTIVE', 'DELETED')),
    CONSTRAINT ck_ai_conv_owner CHECK (user_id IS NOT NULL OR session_key IS NOT NULL),
    CONSTRAINT ck_ai_conv_pinned CHECK (pinned IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 对话会话表';

CREATE TABLE ai_chat_message (
    id BIGINT NOT NULL AUTO_INCREMENT,
    conversation_id BIGINT NOT NULL,
    role VARCHAR(16) NOT NULL,
    content MEDIUMTEXT NOT NULL,
    products_json TEXT,
    citations_json TEXT,
    usage_json TEXT,
    suggested_questions TEXT,
    product_draft_json TEXT,
    model VARCHAR(80) DEFAULT NULL,
    degraded TINYINT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'COMPLETE',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_ai_msg_conversation (conversation_id, id),
    CONSTRAINT fk_ai_msg_conversation FOREIGN KEY (conversation_id) REFERENCES ai_chat_conversation (id) ON DELETE CASCADE,
    CONSTRAINT ck_ai_msg_role CHECK (role IN ('user', 'assistant')),
    CONSTRAINT ck_ai_msg_status CHECK (status IN ('COMPLETE', 'ABORTED', 'FAILED')),
    CONSTRAINT ck_ai_msg_degraded CHECK (degraded IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 对话消息表';

CREATE TABLE ai_prompt_tag (
    id BIGINT NOT NULL AUTO_INCREMENT,
    assistant_scope VARCHAR(20) NOT NULL DEFAULT 'MALL' COMMENT 'MALL/FULFILLMENT/MERCHANT',
    category VARCHAR(20) NOT NULL COMMENT 'SCENE/AUDIENCE/NEED/PROMPT',
    word VARCHAR(40) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_ai_prompt_tag_scope_category_word (assistant_scope, category, word),
    KEY idx_ai_prompt_tag_scope_category_sort (assistant_scope, category, sort_order),
    CONSTRAINT ck_ai_prompt_tag_scope CHECK (assistant_scope IN ('MALL', 'FULFILLMENT', 'MERCHANT')),
    CONSTRAINT ck_ai_prompt_tag_category CHECK (category IN ('SCENE', 'AUDIENCE', 'NEED', 'PROMPT')),
    CONSTRAINT ck_ai_prompt_tag_sort CHECK (sort_order >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 快捷提问标签表';

CREATE TABLE ai_knowledge_document (
    id BIGINT NOT NULL AUTO_INCREMENT,
    title VARCHAR(120) NOT NULL,
    category VARCHAR(30) NOT NULL,
    assistant_scopes VARCHAR(80) NOT NULL DEFAULT 'MALL,FULFILLMENT,MANAGEMENT',
    content TEXT NOT NULL,
    source VARCHAR(200) DEFAULT NULL,
    enabled TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_ai_knowledge_category (category),
    KEY idx_ai_knowledge_enabled (enabled),
    CONSTRAINT ck_ai_knowledge_category CHECK (category IN (
        '选花搭配', '订单服务', '配送签收', '花材验收', '制作打包',
        '异常处理', '商品运营', '花材知识', '经营分析', '合规话术'
    )),
    CONSTRAINT ck_ai_knowledge_scopes CHECK (CHAR_LENGTH(assistant_scopes) > 0),
    CONSTRAINT ck_ai_knowledge_enabled CHECK (enabled IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 知识库文档表';

CREATE TABLE customer_service_conversation (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    last_message_preview VARCHAR(140) DEFAULT NULL,
    last_message_at DATETIME(3) DEFAULT NULL,
    last_sender_role VARCHAR(16) DEFAULT NULL,
    customer_unread INT NOT NULL DEFAULT 0,
    staff_unread INT NOT NULL DEFAULT 0,
    locked_by BIGINT DEFAULT NULL,
    locked_by_name VARCHAR(60) DEFAULT NULL,
    locked_at DATETIME(3) DEFAULT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_cs_conv_user (user_id),
    KEY idx_cs_conv_last (last_message_at),
    KEY idx_cs_conv_lock (locked_by, locked_at),
    CONSTRAINT fk_cs_conv_user FOREIGN KEY (user_id) REFERENCES sys_user (id) ON DELETE CASCADE,
    CONSTRAINT fk_cs_conv_locked_by FOREIGN KEY (locked_by) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_cs_conv_unread CHECK (customer_unread >= 0 AND staff_unread >= 0),
    CONSTRAINT ck_cs_conv_last_sender CHECK (last_sender_role IS NULL OR last_sender_role IN ('CUSTOMER', 'STAFF'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='客服会话表';

CREATE TABLE customer_service_message (
    id BIGINT NOT NULL AUTO_INCREMENT,
    conversation_id BIGINT NOT NULL,
    sender_id BIGINT DEFAULT NULL,
    sender_role VARCHAR(16) NOT NULL,
    sender_name VARCHAR(60) NOT NULL,
    message_type VARCHAR(20) NOT NULL DEFAULT 'TEXT',
    content TEXT NOT NULL,
    image_url VARCHAR(500) DEFAULT NULL COMMENT '图片消息地址',
    context_json TEXT,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_cs_msg_conversation (conversation_id, id),
    KEY idx_cs_msg_sender (sender_id),
    CONSTRAINT fk_cs_msg_conversation FOREIGN KEY (conversation_id) REFERENCES customer_service_conversation (id) ON DELETE CASCADE,
    CONSTRAINT fk_cs_msg_sender FOREIGN KEY (sender_id) REFERENCES sys_user (id) ON DELETE SET NULL,
    CONSTRAINT ck_cs_msg_sender_role CHECK (sender_role IN ('CUSTOMER', 'STAFF')),
    CONSTRAINT ck_cs_msg_type CHECK (message_type IN ('TEXT', 'PRODUCT', 'ORDER'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='客服消息表';

INSERT INTO ai_prompt_tag (category, word, sort_order) VALUES
('SCENE', '日常用花', 1),
('SCENE', '生日惊喜', 2),
('SCENE', '纪念日', 3),
('SCENE', '母亲节', 4),
('SCENE', '情人节', 5),
('SCENE', '教师节', 6),
('SCENE', '毕业季', 7),
('SCENE', '约会表白', 8),
('SCENE', '探病慰问', 9),
('SCENE', '开业祝福', 10),
('AUDIENCE', '女朋友', 1),
('AUDIENCE', '男朋友', 2),
('AUDIENCE', '妈妈', 3),
('AUDIENCE', '爸爸', 4),
('AUDIENCE', '长辈', 5),
('AUDIENCE', '朋友', 6),
('AUDIENCE', '同事', 7),
('AUDIENCE', '客户', 8),
('AUDIENCE', '自己', 9),
('NEED', '预算200元以内', 1),
('NEED', '温柔一点', 2),
('NEED', '清新淡雅', 3),
('NEED', '有仪式感', 4),
('NEED', '好养活', 5),
('NEED', '寓意好', 6),
('NEED', '显档次', 7),
('NEED', '养护简单', 8),
('NEED', '香味不要太浓', 9);

INSERT INTO ai_prompt_tag (assistant_scope, category, word, sort_order) VALUES
('FULFILLMENT', 'PROMPT', '今天还有哪些订单待接单？', 1),
('FULFILLMENT', 'PROMPT', '哪些订单需要优先配送？', 2),
('FULFILLMENT', 'PROMPT', '帮我查看低库存商品', 3),
('FULFILLMENT', 'PROMPT', '这单花材不够怎么办？', 4),
('FULFILLMENT', 'PROMPT', '如何向客户解释配送延迟？', 5),
('FULFILLMENT', 'PROMPT', '总结今天的履约情况', 6),
('MERCHANT', 'PROMPT', '帮我分析本周销售趋势', 1),
('MERCHANT', 'PROMPT', '哪些商品需要补货？', 2),
('MERCHANT', 'PROMPT', '给我一个提升客单价的方案', 3),
('MERCHANT', 'PROMPT', '总结最近的售后问题', 4),
('MERCHANT', 'PROMPT', '推荐适合上新的花束', 5),
('MERCHANT', 'PROMPT', '看看库存积压的商品', 6);

INSERT INTO ai_knowledge_document (id, title, category, assistant_scopes, content, source, enabled) VALUES
(1, '玫瑰花语与送花场景', '选花搭配', 'MALL,MANAGEMENT', '红玫瑰代表热烈的爱情与告白，适合情人节、七夕、纪念日和表白；香槟玫瑰代表温柔与长久，适合纪念日和求婚；粉玫瑰更柔和，适合初恋、生日和日常惊喜。送玫瑰时优先确认对方是否喜欢浓香型花材，并搭配尤加利叶或满天星降低视觉压迫感。', '内置知识库', 1),
(2, '康乃馨与母亲节送花', '选花搭配', 'MALL,MANAGEMENT', '粉色康乃馨代表感恩、母爱与温柔，是母亲节、教师节和长辈生日最常用的花材之一。红色康乃馨更强调敬意与祝福，白色康乃馨可用于追思。送给母亲时建议选择粉康乃馨搭配百合或洋桔梗，避免过于浓烈的颜色。', '内置知识库', 1),
(3, '百合花语与注意事项', '选花搭配', 'MALL,MANAGEMENT', '白百合代表纯洁、庄重与百年好合，适合婚礼、开业和探望；香水百合香气较浓，室内摆放要注意通风。探望病人时建议选择颜色柔和的百合，并确认对方是否对花粉敏感。', '内置知识库', 1),
(4, '向日葵与毕业季送花', '选花搭配', 'MALL,MANAGEMENT', '向日葵代表阳光、忠诚和勇敢追梦，适合毕业季、生日、探望和鼓励场景。搭配尤加利叶或黄色系包装更显明亮。送给毕业生时可附一张手写卡片，表达对未来的祝福。', '内置知识库', 1),
(5, '鲜花养护基础', '花材知识', 'MALL,FULFILLMENT,MANAGEMENT', '收到花束后先拆除包装，斜剪花枝 2 至 3 厘米，去除浸水叶片，使用干净花瓶和清水。每 2 至 3 天换水并重新剪枝，避免阳光直射和空调出风口。玫瑰、康乃馨和百合都需要较浅水位，绣球和尤加利叶需水量更高。', '内置知识库', 1),
(6, '送花礼仪与禁忌', '选花搭配', 'MALL,MANAGEMENT', '送花前先确认收花人的喜好、过敏情况和场合。探病避免白色和黄色菊花，婚礼避免白色为主的花束，商务场合选择简洁大方的花礼。附卡片时写清称呼和祝福，避免使用过于私人或暧昧的表达。', '内置知识库', 1),
(7, '节日送花建议', '选花搭配', 'MALL,MANAGEMENT', '情人节和七夕以红玫瑰、香槟玫瑰为主；母亲节以康乃馨、百合和粉色系花束为主；教师节可选择康乃馨、向日葵或绿植；毕业季适合向日葵、满天星和混搭花束；春节可选择红色系、银柳和冬青等节日花材。', '内置知识库', 1),
(8, '配送、退款与售后说明', '订单服务', 'MALL,FULFILLMENT,MANAGEMENT', '鲜花属于易损耗商品，下单后请保持电话畅通。配送前会与收花人确认时间；如遇花材缺货，花艺师会在同价位内替换并提前沟通。签收后如发现明显质量问题，请在 24 小时内联系客服并提供照片，审核通过后可补发或退款。', '内置知识库', 1);

SET FOREIGN_KEY_CHECKS = 1;