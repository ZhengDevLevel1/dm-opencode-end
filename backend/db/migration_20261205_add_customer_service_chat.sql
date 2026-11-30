-- Customer service chat: one shared conversation per customer, staff reply lock.
-- Apply once to an existing flower_shop database.

CREATE TABLE IF NOT EXISTS customer_service_conversation (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    last_message_preview VARCHAR(140) DEFAULT NULL,
    last_message_at DATETIME DEFAULT NULL,
    last_sender_role VARCHAR(16) DEFAULT NULL,
    customer_unread INT NOT NULL DEFAULT 0,
    staff_unread INT NOT NULL DEFAULT 0,
    locked_by BIGINT DEFAULT NULL,
    locked_by_name VARCHAR(60) DEFAULT NULL,
    locked_at DATETIME DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_cs_conv_user (user_id),
    KEY idx_cs_conv_last (last_message_at),
    KEY idx_cs_conv_lock (locked_by, locked_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='客服会话表';

CREATE TABLE IF NOT EXISTS customer_service_message (
    id BIGINT NOT NULL AUTO_INCREMENT,
    conversation_id BIGINT NOT NULL,
    sender_id BIGINT NOT NULL,
    sender_role VARCHAR(16) NOT NULL,
    sender_name VARCHAR(60) NOT NULL,
    message_type VARCHAR(20) NOT NULL DEFAULT 'TEXT',
    content TEXT NOT NULL,
    context_json TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_cs_msg_conversation (conversation_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='客服消息表';
