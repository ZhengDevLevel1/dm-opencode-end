ALTER TABLE shop_order
    ADD COLUMN discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '优惠金额' AFTER total_amount,
    ADD COLUMN coupon_name VARCHAR(100) DEFAULT NULL COMMENT '优惠券名称快照' AFTER pay_amount,
    ADD COLUMN user_coupon_id BIGINT DEFAULT NULL COMMENT '使用的用户优惠券ID' AFTER coupon_name;

CREATE TABLE IF NOT EXISTS coupon (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL COMMENT '优惠券名称',
    threshold_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '使用门槛',
    discount_amount DECIMAL(10,2) NOT NULL COMMENT '优惠金额',
    scope_type VARCHAR(20) NOT NULL DEFAULT 'ALL' COMMENT 'ALL全场/PRODUCT指定商品',
    valid_from DATETIME DEFAULT NULL,
    valid_to DATETIME DEFAULT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ENABLED' COMMENT 'ENABLED/DISABLED',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_coupon_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='优惠券模板表';

CREATE TABLE IF NOT EXISTS coupon_product (
    id BIGINT NOT NULL AUTO_INCREMENT,
    coupon_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_coupon_product (coupon_id, product_id),
    KEY idx_coupon_product_product (product_id),
    CONSTRAINT fk_coupon_product_coupon FOREIGN KEY (coupon_id) REFERENCES coupon (id),
    CONSTRAINT fk_coupon_product_product FOREIGN KEY (product_id) REFERENCES product (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='优惠券适用商品表';

CREATE TABLE IF NOT EXISTS user_coupon (
    id BIGINT NOT NULL AUTO_INCREMENT,
    coupon_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    name VARCHAR(100) NOT NULL COMMENT '名称快照',
    threshold_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '门槛快照',
    discount_amount DECIMAL(10,2) NOT NULL COMMENT '优惠金额快照',
    scope_type VARCHAR(20) NOT NULL DEFAULT 'ALL' COMMENT '范围快照',
    valid_from DATETIME DEFAULT NULL,
    valid_to DATETIME DEFAULT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'UNUSED' COMMENT 'UNUSED/USED',
    source_order_id BIGINT DEFAULT NULL COMMENT '发放来源订单',
    issued_by BIGINT DEFAULT NULL COMMENT '发放人',
    used_order_id BIGINT DEFAULT NULL COMMENT '使用订单',
    used_at DATETIME DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_coupon_source (user_id, source_order_id, coupon_id),
    KEY idx_user_coupon_user_status (user_id, status),
    KEY idx_user_coupon_used_order (used_order_id),
    CONSTRAINT fk_user_coupon_coupon FOREIGN KEY (coupon_id) REFERENCES coupon (id),
    CONSTRAINT fk_user_coupon_user FOREIGN KEY (user_id) REFERENCES sys_user (id),
    CONSTRAINT fk_user_coupon_source_order FOREIGN KEY (source_order_id) REFERENCES shop_order (id),
    CONSTRAINT fk_user_coupon_issued_by FOREIGN KEY (issued_by) REFERENCES sys_user (id),
    CONSTRAINT fk_user_coupon_used_order FOREIGN KEY (used_order_id) REFERENCES shop_order (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户优惠券表';

CREATE TABLE IF NOT EXISTS user_coupon_product (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_coupon_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_coupon_product (user_coupon_id, product_id),
    KEY idx_user_coupon_product_product (product_id),
    CONSTRAINT fk_user_coupon_product_coupon FOREIGN KEY (user_coupon_id) REFERENCES user_coupon (id),
    CONSTRAINT fk_user_coupon_product_product FOREIGN KEY (product_id) REFERENCES product (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户优惠券适用商品表';
