-- 优惠券领取/发放中心、首页公告栏、客服图片消息
-- 适用于已初始化的 flower_shop 数据库，请按顺序执行一次。

SET NAMES utf8mb4;

ALTER TABLE user_coupon
    ADD COLUMN claim_expire_at DATETIME DEFAULT NULL COMMENT '待领取券的领取截止时间' AFTER valid_to,
    ADD COLUMN claimed_at DATETIME DEFAULT NULL COMMENT '领取时间' AFTER claim_expire_at,
    ADD COLUMN source_type VARCHAR(20) DEFAULT NULL COMMENT 'ORDER/DISTRIBUTION' AFTER claimed_at,
    ADD COLUMN distribution_id BIGINT DEFAULT NULL COMMENT '优惠券发放记录ID' AFTER source_type,
    ADD KEY idx_user_coupon_claim_expire (status, claim_expire_at),
    ADD KEY idx_user_coupon_distribution (distribution_id),
    ADD UNIQUE KEY uk_user_coupon_distribution (distribution_id, user_id);

CREATE TABLE coupon_distribution (
    id BIGINT NOT NULL AUTO_INCREMENT,
    coupon_id BIGINT NOT NULL,
    title VARCHAR(100) NOT NULL COMMENT '发放标题',
    audience_type VARCHAR(20) NOT NULL DEFAULT 'ALL' COMMENT 'ALL/NEW/SPECIFIED',
    claim_expire_minutes INT NOT NULL DEFAULT 60 COMMENT '领取截止时间（分钟）',
    remark VARCHAR(200) DEFAULT NULL,
    created_by BIGINT DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_coupon_distribution_audience (audience_type),
    KEY idx_coupon_distribution_coupon (coupon_id),
    CONSTRAINT fk_coupon_distribution_coupon FOREIGN KEY (coupon_id) REFERENCES coupon (id),
    CONSTRAINT fk_coupon_distribution_creator FOREIGN KEY (created_by) REFERENCES sys_user (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='优惠券发放记录表';

CREATE TABLE coupon_distribution_user (
    id BIGINT NOT NULL AUTO_INCREMENT,
    distribution_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_coupon_distribution_user (distribution_id, user_id),
    KEY idx_coupon_distribution_user_user (user_id),
    CONSTRAINT fk_coupon_distribution_user_distribution FOREIGN KEY (distribution_id) REFERENCES coupon_distribution (id),
    CONSTRAINT fk_coupon_distribution_user_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='优惠券发放对象表';

CREATE TABLE announcement (
    id BIGINT NOT NULL,
    content VARCHAR(500) DEFAULT NULL COMMENT '公告内容',
    enabled TINYINT NOT NULL DEFAULT 1 COMMENT '是否启用',
    updated_by BIGINT DEFAULT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='首页公告栏设置表';

INSERT INTO announcement (id, content, enabled) VALUES
(1, '花间集鲜花商城 · 今日下单满 199 元免配送费，会员生日月专享花礼折扣。', 1);

ALTER TABLE customer_service_message
    ADD COLUMN image_url VARCHAR(500) DEFAULT NULL COMMENT '图片消息地址' AFTER content;
