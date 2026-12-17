-- 防止并发履约请求为同一订单重复写入同一节点记录。
SET NAMES utf8mb4;

ALTER TABLE `fulfillment_record`
    DROP INDEX `idx_fulfillment_order`,
    ADD UNIQUE KEY `uk_fulfillment_order_node` (`order_id`, `node`);
