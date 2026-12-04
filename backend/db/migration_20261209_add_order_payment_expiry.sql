ALTER TABLE shop_order
    ADD COLUMN payment_expire_at DATETIME(3) DEFAULT NULL COMMENT '支付截止时间' AFTER after_sale_reason,
    ADD KEY idx_order_status_payment_expire (status, payment_expire_at);

UPDATE shop_order
SET payment_expire_at = DATE_ADD(NOW(), INTERVAL 30 MINUTE)
WHERE status = 'PENDING_PAYMENT' AND deleted = 0;
