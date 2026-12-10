SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS recommendation_advice_log (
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
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    applied TINYINT NOT NULL DEFAULT 0,
    applied_at DATETIME DEFAULT NULL,
    applied_by BIGINT DEFAULT NULL,
    PRIMARY KEY (id),
    KEY idx_rec_advice_scene (scene, created_at),
    KEY idx_rec_advice_creator (created_by, created_at),
    CONSTRAINT fk_rec_advice_creator FOREIGN KEY (created_by) REFERENCES sys_user (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='推荐调参建议历史表';
