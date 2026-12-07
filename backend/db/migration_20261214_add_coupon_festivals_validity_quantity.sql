SET NAMES utf8mb4;

CREATE TABLE coupon_festival (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL COMMENT '节日名称',
    start_month INT NOT NULL COMMENT '开始月份',
    start_day INT NOT NULL COMMENT '开始日期',
    end_month INT NOT NULL COMMENT '结束月份',
    end_day INT NOT NULL COMMENT '结束日期',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='优惠券节日表';

ALTER TABLE coupon
    ADD COLUMN validity_type VARCHAR(20) NOT NULL DEFAULT 'FIXED' COMMENT 'FIXED固定/REGISTRATION注册后/FESTIVAL节日' AFTER scope_type,
    ADD COLUMN festival_id BIGINT DEFAULT NULL COMMENT '节日ID' AFTER validity_type,
    ADD COLUMN registration_valid_days INT DEFAULT NULL COMMENT '注册后有效天数' AFTER festival_id,
    ADD KEY idx_coupon_festival (festival_id),
    ADD CONSTRAINT fk_coupon_festival FOREIGN KEY (festival_id) REFERENCES coupon_festival (id);

ALTER TABLE user_coupon
    ADD COLUMN issue_seq INT NOT NULL DEFAULT 1 COMMENT '同一来源发放序号' AFTER distribution_id;

ALTER TABLE user_coupon
    DROP INDEX uk_user_coupon_source,
    DROP INDEX uk_user_coupon_distribution,
    ADD UNIQUE KEY uk_user_coupon_source (user_id, source_order_id, coupon_id, issue_seq),
    ADD UNIQUE KEY uk_user_coupon_distribution (distribution_id, user_id, issue_seq);

ALTER TABLE coupon_distribution
    ADD COLUMN quantity INT NOT NULL DEFAULT 1 COMMENT '发放总数量' AFTER claim_expire_minutes;
