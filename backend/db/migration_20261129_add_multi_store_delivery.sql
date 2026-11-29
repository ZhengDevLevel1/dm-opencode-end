-- 多店铺与配送方式迁移
-- 适用于已存在的 flower_shop 数据库；全新安装请直接导入 flower_shop.sql。

CREATE TABLE IF NOT EXISTS store (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '店铺ID',
    name VARCHAR(60) NOT NULL COMMENT '店铺名称',
    phone VARCHAR(30) DEFAULT NULL COMMENT '店铺电话',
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
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted TINYINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    KEY idx_store_enabled_sort (enabled, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='店铺表';

ALTER TABLE sys_user
    ADD COLUMN store_id BIGINT DEFAULT NULL COMMENT '店员所属店铺' AFTER status,
    ADD KEY idx_user_store (store_id);

ALTER TABLE shop_order
    ADD COLUMN store_id BIGINT DEFAULT NULL COMMENT '履约店铺ID' AFTER receiver_latitude,
    ADD COLUMN store_name VARCHAR(60) DEFAULT NULL COMMENT '店铺名称快照' AFTER store_id,
    ADD COLUMN store_address VARCHAR(200) DEFAULT NULL COMMENT '店铺地址快照' AFTER store_name,
    ADD COLUMN store_longitude DECIMAL(10,7) DEFAULT NULL COMMENT '店铺经度快照' AFTER store_address,
    ADD COLUMN store_latitude DECIMAL(10,7) DEFAULT NULL COMMENT '店铺纬度快照' AFTER store_longitude,
    ADD COLUMN delivery_type VARCHAR(20) NOT NULL DEFAULT 'DELIVERY' COMMENT 'DELIVERY同城配送/EXPRESS快递' AFTER store_latitude,
    ADD COLUMN delivery_distance_km DECIMAL(6,2) DEFAULT NULL COMMENT '收货地址距店铺距离（公里）' AFTER delivery_type,
    ADD COLUMN tracking_no VARCHAR(50) DEFAULT NULL COMMENT '快递单号' AFTER delivery_distance_km,
    ADD KEY idx_order_store_status (store_id, status);
