CREATE TABLE IF NOT EXISTS customer_online_session (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    session_key VARCHAR(64) NOT NULL,
    started_at DATETIME(3) NOT NULL,
    last_heartbeat_at DATETIME(3) NOT NULL,
    ended_at DATETIME(3) DEFAULT NULL,
    duration_seconds BIGINT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_online_session_key (session_key),
    KEY idx_online_session_user_time (user_id, last_heartbeat_at),
    KEY idx_online_session_open (ended_at, last_heartbeat_at),
    CONSTRAINT fk_online_session_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='客户在线会话表';

CREATE TABLE IF NOT EXISTS customer_activity_event (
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
    CONSTRAINT fk_activity_event_user FOREIGN KEY (user_id) REFERENCES sys_user (id),
    CONSTRAINT fk_activity_event_product FOREIGN KEY (product_id) REFERENCES product (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='客户商品行为事件表';
