-- ============================================================
-- 花店管理系统 数据库结构加固与无损迁移脚本
-- 适用版本：执行本迁移前的最新版 flower_shop 数据库（MySQL 8.0.16+ / 9.x）
-- 迁移内容：
--   1. 逻辑删除字段 deleted(TINYINT) -> deleted_at(DATETIME(3))，并回填删除时间
--   2. 时间字段统一为 DATETIME(3)，默认值与 ON UPDATE 统一到毫秒精度
--   3. 补齐审计字段 created_at / updated_at，可空字段按 SET NULL 策略调整
--   4. 精度字段 DOUBLE -> DECIMAL，去除 recommendation_weight.id 自增
--   5. 重建索引、外键（全部显式 ON DELETE）与 CHECK 约束
-- 执行前请备份数据库；脚本不删除业务数据，仅重建约束和索引。
-- ============================================================

SET NAMES utf8mb4;

-- ---------- 1. 补齐审计字段（逻辑删除字段在第 3 节单独迁移） ----------
ALTER TABLE `ai_chat_message`
    ADD COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3) AFTER `created_at`;

ALTER TABLE `announcement`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `updated_by`;

ALTER TABLE `appearance_setting`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `updated_by`;

ALTER TABLE `business_hour`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `note`,
    ADD COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3) AFTER `created_at`;

ALTER TABLE `coupon_product`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `product_id`;

ALTER TABLE `metric_config`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `stock_high_threshold`;

ALTER TABLE `order_item`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `reviewed`,
    ADD COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3) AFTER `created_at`;

ALTER TABLE `order_setting`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `payment_timeout_minutes`;

ALTER TABLE `payment_record`
    ADD COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3) AFTER `created_at`;

ALTER TABLE `product_flower_material`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `sort_order`,
    ADD COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3) AFTER `created_at`;

ALTER TABLE `product_spec_flower`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `quantity`,
    ADD COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3) AFTER `created_at`;

ALTER TABLE `recommendation_advice_log`
    ADD COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3) AFTER `created_at`;

ALTER TABLE `recommendation_scene_weight`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `updated_by`;

ALTER TABLE `recommendation_weight`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `updated_by`;

ALTER TABLE `retention_setting`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `coupon_distribution_days`;

ALTER TABLE `tag_type_setting`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `max_select_count`;

ALTER TABLE `user_coupon_product`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `product_id`;

ALTER TABLE `user_theme_preference`
    ADD COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `coupon_staff_card_chart`;

-- ---------- 2. 调整已有字段类型、默认值与可空性 ----------
ALTER TABLE `ai_call_log`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `ai_chat_conversation`
    MODIFY COLUMN `pinned_at` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `last_message_at` datetime(3) NULL DEFAULT NULL;

ALTER TABLE `ai_chat_message`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `ai_knowledge_document`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `ai_prompt_tag`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `announcement`
    MODIFY COLUMN `published_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '发布时间',
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `appearance_setting`
    MODIFY COLUMN `background_opacity` decimal(4,3) NOT NULL DEFAULT 0.780,
    MODIFY COLUMN `component_opacity` decimal(4,3) NOT NULL DEFAULT 1.000,
    MODIFY COLUMN `auth_font_size` decimal(5,2) NOT NULL DEFAULT 14.00 COMMENT '登录页字体大小（px）',
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `cart_item`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `coupon`
    MODIFY COLUMN `valid_from` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `valid_to` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `coupon_distribution`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `coupon_distribution_user`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `coupon_festival`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `customer_online_session`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `customer_service_conversation`
    MODIFY COLUMN `last_message_at` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `locked_at` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `customer_service_message`
    MODIFY COLUMN `sender_id` bigint NULL DEFAULT NULL,
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `flower_material`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `fulfillment_record`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `inventory_record`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `map_annotation`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `metric_config`
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `operation_log`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `order_setting`
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `payment_record`
    MODIFY COLUMN `paid_at` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `callback_at` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `product`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `product_image`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `product_spec`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `recommendation_advice_log`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `applied_at` datetime(3) NULL DEFAULT NULL;

ALTER TABLE `recommendation_log`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `recommendation_scene_weight`
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `recommendation_weight`
    MODIFY COLUMN `id` bigint NOT NULL COMMENT '全局兜底权重单例，固定为 1',
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `retention_setting`
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `review`
    MODIFY COLUMN `reply_read_at` datetime(3) NULL DEFAULT NULL COMMENT '商家回复已读时间',
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `review_image`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `shop_order`
    MODIFY COLUMN `delivery_at` datetime(3) NULL DEFAULT NULL COMMENT '预约送达时间',
    MODIFY COLUMN `paid_at` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `completed_at` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `staff_menu_template`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `staff_user_menu_config`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `store`
    MODIFY COLUMN `phone` varchar(30) NOT NULL COMMENT '店铺电话',
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `sys_user`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `tag_option`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `tag_type_setting`
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `user_address`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `user_coupon`
    MODIFY COLUMN `valid_from` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `valid_to` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `claim_expire_at` datetime(3) NULL DEFAULT NULL COMMENT '待领取券的领取截止时间',
    MODIFY COLUMN `claimed_at` datetime(3) NULL DEFAULT NULL COMMENT '领取时间',
    MODIFY COLUMN `used_at` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `user_favorite`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `user_feedback`
    MODIFY COLUMN `user_id` bigint NULL DEFAULT NULL,
    MODIFY COLUMN `handled_at` datetime(3) NULL DEFAULT NULL,
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `user_theme_preference`
    MODIFY COLUMN `font_size` decimal(5,2) NOT NULL DEFAULT 14.00,
    MODIFY COLUMN `scale` decimal(5,3) NOT NULL DEFAULT 1.000,
    MODIFY COLUMN `background_opacity` decimal(4,3) NOT NULL DEFAULT 0.820,
    MODIFY COLUMN `component_opacity` decimal(4,3) NOT NULL DEFAULT 1.000,
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

ALTER TABLE `wrap_color`
    MODIFY COLUMN `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY COLUMN `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) on update CURRENT_TIMESTAMP(3);

-- ---------- 3. 逻辑删除迁移：deleted -> deleted_at ----------
ALTER TABLE `map_annotation` ADD COLUMN `deleted_at` datetime(3) NULL DEFAULT NULL COMMENT '逻辑删除时间，NULL 表示未删除' AFTER `updated_at`;
UPDATE `map_annotation` SET `deleted_at` = `updated_at`, `updated_at` = `updated_at` WHERE `deleted` <> 0;
ALTER TABLE `map_annotation` DROP COLUMN `deleted`;

ALTER TABLE `product` ADD COLUMN `deleted_at` datetime(3) NULL DEFAULT NULL COMMENT '逻辑删除时间，NULL 表示未删除' AFTER `updated_at`;
UPDATE `product` SET `deleted_at` = `updated_at`, `updated_at` = `updated_at` WHERE `deleted` <> 0;
ALTER TABLE `product` DROP COLUMN `deleted`;

ALTER TABLE `shop_order` ADD COLUMN `deleted_at` datetime(3) NULL DEFAULT NULL AFTER `updated_at`;
UPDATE `shop_order` SET `deleted_at` = `updated_at`, `updated_at` = `updated_at` WHERE `deleted` <> 0;
ALTER TABLE `shop_order` DROP COLUMN `deleted`;

ALTER TABLE `store` ADD COLUMN `deleted_at` datetime(3) NULL DEFAULT NULL COMMENT '逻辑删除时间，NULL 表示未删除' AFTER `updated_at`;
UPDATE `store` SET `deleted_at` = `updated_at`, `updated_at` = `updated_at` WHERE `deleted` <> 0;
ALTER TABLE `store` DROP COLUMN `deleted`;

ALTER TABLE `sys_user` ADD COLUMN `deleted_at` datetime(3) NULL DEFAULT NULL COMMENT '逻辑删除时间，NULL 表示未删除' AFTER `updated_at`;
UPDATE `sys_user` SET `deleted_at` = `updated_at`, `updated_at` = `updated_at` WHERE `deleted` <> 0;
ALTER TABLE `sys_user` DROP COLUMN `deleted`;

ALTER TABLE `user_address` ADD COLUMN `deleted_at` datetime(3) NULL DEFAULT NULL COMMENT '逻辑删除时间，NULL 表示未删除' AFTER `updated_at`;
UPDATE `user_address` SET `deleted_at` = `updated_at`, `updated_at` = `updated_at` WHERE `deleted` <> 0;
ALTER TABLE `user_address` DROP COLUMN `deleted`;

-- ---------- 4. 移除外键（随后按新结构统一重建） ----------
ALTER TABLE `cart_item`
    DROP FOREIGN KEY `fk_cart_product`,
    DROP FOREIGN KEY `fk_cart_user`;
ALTER TABLE `coupon`
    DROP FOREIGN KEY `fk_coupon_festival`;
ALTER TABLE `coupon_distribution`
    DROP FOREIGN KEY `fk_coupon_distribution_coupon`,
    DROP FOREIGN KEY `fk_coupon_distribution_creator`;
ALTER TABLE `coupon_distribution_user`
    DROP FOREIGN KEY `fk_coupon_distribution_user_distribution`,
    DROP FOREIGN KEY `fk_coupon_distribution_user_user`;
ALTER TABLE `coupon_product`
    DROP FOREIGN KEY `fk_coupon_product_coupon`,
    DROP FOREIGN KEY `fk_coupon_product_product`;
ALTER TABLE `customer_activity_event`
    DROP FOREIGN KEY `fk_activity_event_product`,
    DROP FOREIGN KEY `fk_activity_event_user`;
ALTER TABLE `customer_online_session`
    DROP FOREIGN KEY `fk_online_session_user`;
ALTER TABLE `fulfillment_record`
    DROP FOREIGN KEY `fk_fulfillment_order`;
ALTER TABLE `inventory_record`
    DROP FOREIGN KEY `fk_inventory_product`;
ALTER TABLE `map_annotation`
    DROP FOREIGN KEY `fk_map_annotation_user`;
ALTER TABLE `order_item`
    DROP FOREIGN KEY `fk_order_item_order`,
    DROP FOREIGN KEY `fk_order_item_product`;
ALTER TABLE `payment_record`
    DROP FOREIGN KEY `fk_payment_order`,
    DROP FOREIGN KEY `fk_payment_user`;
ALTER TABLE `product_flower_material`
    DROP FOREIGN KEY `fk_pfm_material`,
    DROP FOREIGN KEY `fk_pfm_product`;
ALTER TABLE `product_image`
    DROP FOREIGN KEY `fk_product_image_product`;
ALTER TABLE `product_spec`
    DROP FOREIGN KEY `fk_product_spec_product`;
ALTER TABLE `product_spec_flower`
    DROP FOREIGN KEY `fk_psf_material`,
    DROP FOREIGN KEY `fk_psf_spec`;
ALTER TABLE `recommendation_advice_log`
    DROP FOREIGN KEY `fk_rec_advice_creator`;
ALTER TABLE `recommendation_log`
    DROP FOREIGN KEY `fk_rec_log_user`;
ALTER TABLE `review`
    DROP FOREIGN KEY `fk_review_order`,
    DROP FOREIGN KEY `fk_review_order_item`,
    DROP FOREIGN KEY `fk_review_product`,
    DROP FOREIGN KEY `fk_review_user`;
ALTER TABLE `review_image`
    DROP FOREIGN KEY `fk_review_image_review`;
ALTER TABLE `shop_order`
    DROP FOREIGN KEY `fk_order_user`;
ALTER TABLE `staff_menu_template`
    DROP FOREIGN KEY `fk_staff_menu_template_created_by`,
    DROP FOREIGN KEY `fk_staff_menu_template_updated_by`;
ALTER TABLE `staff_user_menu_config`
    DROP FOREIGN KEY `fk_staff_user_menu_updated_by`,
    DROP FOREIGN KEY `fk_staff_user_menu_user`;
ALTER TABLE `user_address`
    DROP FOREIGN KEY `fk_address_user`;
ALTER TABLE `user_coupon`
    DROP FOREIGN KEY `fk_user_coupon_coupon`,
    DROP FOREIGN KEY `fk_user_coupon_issued_by`,
    DROP FOREIGN KEY `fk_user_coupon_source_order`,
    DROP FOREIGN KEY `fk_user_coupon_used_order`,
    DROP FOREIGN KEY `fk_user_coupon_user`;
ALTER TABLE `user_coupon_product`
    DROP FOREIGN KEY `fk_user_coupon_product_coupon`,
    DROP FOREIGN KEY `fk_user_coupon_product_product`;
ALTER TABLE `user_favorite`
    DROP FOREIGN KEY `fk_favorite_product`,
    DROP FOREIGN KEY `fk_favorite_user`;
ALTER TABLE `user_theme_preference`
    DROP FOREIGN KEY `fk_theme_pref_user`;

-- ---------- 5. 移除旧索引（含变更和废弃） ----------
ALTER TABLE `ai_chat_conversation`
    DROP INDEX `idx_ai_conv_scene`,
    DROP INDEX `idx_ai_conv_session`,
    DROP INDEX `idx_ai_conv_user`;
ALTER TABLE `cart_item`
    DROP INDEX `fk_cart_product`;
ALTER TABLE `coupon_distribution`
    DROP INDEX `fk_coupon_distribution_creator`,
    DROP INDEX `idx_coupon_distribution_audience`;
ALTER TABLE `inventory_record`
    DROP INDEX `idx_inventory_order_no`,
    DROP INDEX `idx_inventory_product`;
ALTER TABLE `map_annotation`
    DROP INDEX `idx_map_annotation_user_updated`;
ALTER TABLE `operation_log`
    DROP INDEX `idx_op_log_module`,
    DROP INDEX `idx_op_log_user`;
ALTER TABLE `payment_record`
    DROP INDEX `fk_payment_user`,
    DROP INDEX `idx_payment_status`;
ALTER TABLE `product`
    DROP INDEX `idx_product_price`,
    DROP INDEX `idx_product_sales`,
    DROP INDEX `idx_product_status_category`;
ALTER TABLE `product_flower_material`
    DROP INDEX `fk_pfm_material`;
ALTER TABLE `product_image`
    DROP INDEX `idx_product_image_product`;
ALTER TABLE `product_spec`
    DROP INDEX `idx_product_spec_product`;
ALTER TABLE `product_spec_flower`
    DROP INDEX `fk_psf_material`;
ALTER TABLE `recommendation_log`
    DROP INDEX `idx_rec_log_user`;
ALTER TABLE `review`
    DROP INDEX `fk_review_order`,
    DROP INDEX `idx_review_product_status`,
    DROP INDEX `idx_review_user`;
ALTER TABLE `review_image`
    DROP INDEX `idx_review_image_review`;
ALTER TABLE `shop_order`
    DROP INDEX `idx_order_status_created`,
    DROP INDEX `idx_order_status_payment_expire`,
    DROP INDEX `idx_order_store_status`,
    DROP INDEX `idx_order_user_status`;
ALTER TABLE `staff_menu_template`
    DROP INDEX `fk_staff_menu_template_created_by`,
    DROP INDEX `fk_staff_menu_template_updated_by`;
ALTER TABLE `staff_user_menu_config`
    DROP INDEX `fk_staff_user_menu_updated_by`;
ALTER TABLE `store`
    DROP INDEX `idx_store_enabled_sort`;
ALTER TABLE `sys_user`
    DROP INDEX `idx_user_role_status`;
ALTER TABLE `user_address`
    DROP INDEX `idx_address_user_default`;
ALTER TABLE `user_coupon`
    DROP INDEX `fk_user_coupon_issued_by`,
    DROP INDEX `fk_user_coupon_source_order`,
    DROP INDEX `idx_user_coupon_distribution`;
ALTER TABLE `user_favorite`
    DROP INDEX `fk_favorite_product`;

-- ---------- 6. 添加新索引与复合索引 ----------
ALTER TABLE `ai_chat_conversation`
    ADD INDEX `idx_ai_conv_scene` (`scene`, `user_id`, `status`, `pinned`, `updated_at`),
    ADD INDEX `idx_ai_conv_user` (`user_id`, `status`, `pinned`, `updated_at`),
    ADD INDEX `idx_ai_conv_session` (`session_key`, `status`, `pinned`, `updated_at`);
ALTER TABLE `announcement`
    ADD INDEX `idx_announcement_updater` (`updated_by`);
ALTER TABLE `appearance_setting`
    ADD INDEX `idx_appearance_updater` (`updated_by`);
ALTER TABLE `cart_item`
    ADD INDEX `idx_cart_user` (`user_id`),
    ADD INDEX `idx_cart_product` (`product_id`);
ALTER TABLE `coupon_distribution`
    ADD INDEX `idx_coupon_distribution_audience` (`audience_type`, `created_at`),
    ADD INDEX `idx_coupon_distribution_creator` (`created_by`),
    ADD INDEX `idx_coupon_distribution_created` (`created_at`);
ALTER TABLE `customer_activity_event`
    ADD INDEX `idx_activity_event_created` (`created_at`);
ALTER TABLE `customer_online_session`
    ADD INDEX `idx_online_session_heartbeat` (`last_heartbeat_at`);
ALTER TABLE `customer_service_message`
    ADD INDEX `idx_cs_msg_sender` (`sender_id`);
ALTER TABLE `flower_material`
    ADD INDEX `idx_flower_material_enabled_sort` (`enabled`, `sort_order`);
ALTER TABLE `fulfillment_record`
    ADD INDEX `idx_fulfillment_node_order` (`node`, `order_id`),
    ADD INDEX `idx_fulfillment_operator` (`operator_id`);
ALTER TABLE `inventory_record`
    ADD INDEX `idx_inventory_operator` (`operator_id`),
    ADD INDEX `idx_inventory_type_time` (`change_type`, `created_at`),
    ADD INDEX `idx_inventory_order_no_time` (`order_no`, `created_at`),
    ADD INDEX `idx_inventory_product_time` (`product_id`, `created_at`);
ALTER TABLE `map_annotation`
    ADD INDEX `idx_map_annotation_user_updated` (`user_id`, `deleted_at`, `updated_at`);
ALTER TABLE `operation_log`
    ADD INDEX `idx_op_log_module` (`module`, `created_at`),
    ADD INDEX `idx_op_log_user` (`user_id`, `created_at`);
ALTER TABLE `payment_record`
    ADD INDEX `idx_payment_user` (`user_id`),
    ADD INDEX `idx_payment_status` (`status`, `created_at`);
ALTER TABLE `product`
    ADD INDEX `idx_product_rating` (`deleted_at`, `rating_avg`),
    ADD INDEX `idx_product_sales` (`deleted_at`, `sales_count`),
    ADD INDEX `idx_product_category_sales` (`deleted_at`, `category`, `sales_count`),
    ADD INDEX `idx_product_stock` (`deleted_at`, `stock`),
    ADD INDEX `idx_product_price` (`deleted_at`, `price`),
    ADD INDEX `idx_product_created` (`deleted_at`, `created_at`);
ALTER TABLE `product_flower_material`
    ADD INDEX `idx_pfm_product_sort` (`product_id`, `sort_order`),
    ADD INDEX `idx_pfm_material` (`material_id`);
ALTER TABLE `product_image`
    ADD INDEX `idx_product_image_product` (`product_id`, `sort_order`);
ALTER TABLE `product_spec`
    ADD INDEX `idx_product_spec_product_sort` (`product_id`, `sort_order`);
ALTER TABLE `product_spec_flower`
    ADD INDEX `idx_psf_material` (`material_id`);
ALTER TABLE `recommendation_advice_log`
    ADD INDEX `idx_rec_advice_applied_by` (`applied_by`),
    ADD INDEX `idx_rec_advice_created` (`created_at`);
ALTER TABLE `recommendation_log`
    ADD INDEX `idx_rec_log_user` (`user_id`, `created_at`),
    ADD INDEX `idx_rec_log_scene_created` (`scene`, `created_at`);
ALTER TABLE `recommendation_scene_weight`
    ADD INDEX `idx_rec_scene_weight_updater` (`updated_by`);
ALTER TABLE `recommendation_weight`
    ADD INDEX `idx_rec_weight_updater` (`updated_by`);
ALTER TABLE `review`
    ADD INDEX `idx_review_order` (`order_id`),
    ADD INDEX `idx_review_status_created` (`status`, `created_at`),
    ADD INDEX `idx_review_product_status` (`product_id`, `status`, `created_at`);
ALTER TABLE `review_image`
    ADD INDEX `idx_review_image_review` (`review_id`, `sort_order`);
ALTER TABLE `shop_order`
    ADD INDEX `idx_order_deleted_created` (`deleted_at`, `created_at`),
    ADD INDEX `idx_order_user_coupon` (`user_coupon_id`),
    ADD INDEX `idx_order_store_deleted` (`store_id`, `deleted_at`),
    ADD INDEX `idx_order_status_deleted_created` (`status`, `deleted_at`, `created_at`),
    ADD INDEX `idx_order_user_status_deleted` (`user_id`, `status`, `deleted_at`),
    ADD INDEX `idx_order_store_status_deleted` (`store_id`, `status`, `deleted_at`),
    ADD INDEX `idx_order_status_deleted_payment_expire` (`status`, `deleted_at`, `payment_expire_at`),
    ADD INDEX `idx_order_user_deleted` (`user_id`, `deleted_at`);
ALTER TABLE `staff_menu_template`
    ADD INDEX `idx_staff_menu_template_created_by` (`created_by`),
    ADD INDEX `idx_staff_menu_template_updated_by` (`updated_by`);
ALTER TABLE `staff_user_menu_config`
    ADD INDEX `idx_staff_user_menu_updater` (`updated_by`);
ALTER TABLE `store`
    ADD INDEX `idx_store_enabled_deleted_sort` (`enabled`, `deleted_at`, `sort_order`);
ALTER TABLE `sys_user`
    ADD INDEX `idx_user_deleted` (`deleted_at`),
    ADD INDEX `idx_user_role_status_deleted` (`role`, `status`, `deleted_at`);
ALTER TABLE `user_address`
    ADD INDEX `idx_address_user_default` (`user_id`, `deleted_at`, `is_default`, `updated_at`);
ALTER TABLE `user_coupon`
    ADD INDEX `idx_user_coupon_source_order` (`source_order_id`),
    ADD INDEX `idx_user_coupon_issued_by` (`issued_by`);
ALTER TABLE `user_favorite`
    ADD INDEX `idx_favorite_product` (`product_id`),
    ADD INDEX `idx_favorite_created` (`created_at`),
    ADD INDEX `idx_favorite_user` (`user_id`);
ALTER TABLE `user_feedback`
    ADD INDEX `idx_feedback_handled_by` (`handled_by`);
ALTER TABLE `wrap_color`
    ADD INDEX `idx_wrap_color_enabled_sort` (`enabled`, `sort_order`);

-- ---------- 7. 移除旧 CHECK 约束 ----------
ALTER TABLE `recommendation_scene_weight`
    DROP CHECK `ck_recommendation_scene_weight_sum`;
ALTER TABLE `recommendation_weight`
    DROP CHECK `ck_recommendation_weight_sum`;

-- ---------- 8. 归一化旧版推荐日志场景值（保留全部历史日志） ----------
UPDATE `recommendation_log` SET `scene` = CASE `scene` WHEN '生日' THEN 'home' WHEN '首页' THEN 'home' WHEN '日常' THEN 'catalog' WHEN '分类' THEN 'catalog' WHEN '推荐' THEN 'recommendations' WHEN '商品详情' THEN 'product' WHEN '详情' THEN 'product' ELSE `scene` END WHERE `scene` IN ('生日','首页','日常','分类','推荐','商品详情','详情');
UPDATE `recommendation_advice_log` SET `scene` = CASE `scene` WHEN '生日' THEN 'home' WHEN '首页' THEN 'home' WHEN '日常' THEN 'catalog' WHEN '分类' THEN 'catalog' WHEN '推荐' THEN 'recommendations' WHEN '商品详情' THEN 'product' WHEN '详情' THEN 'product' ELSE `scene` END, `updated_at` = `updated_at` WHERE `scene` IN ('生日','首页','日常','分类','推荐','商品详情','详情');

-- ---------- 9. 添加 CHECK 约束（枚举、布尔、金额、库存、坐标、时间范围等） ----------
ALTER TABLE `ai_call_log`
    ADD CONSTRAINT `ck_ai_log_degraded` CHECK ((`degraded` in (0,1))),
    ADD CONSTRAINT `ck_ai_log_metrics` CHECK (((`latency_ms` >= 0) and ((`first_token_ms` is null) or (`first_token_ms` >= 0)) and (`prompt_tokens` >= 0) and (`completion_tokens` >= 0) and (`total_tokens` >= 0) and (`llm_calls` >= 0) and (`embedding_calls` >= 0) and (`rerank_calls` >= 0) and (`estimated_cost` >= 0) and (`request_chars` >= 0) and (`response_chars` >= 0))),
    ADD CONSTRAINT `ck_ai_log_status` CHECK ((`status` in (_utf8mb4'SUCCESS',_utf8mb4'FALLBACK',_utf8mb4'FAILED')));
ALTER TABLE `ai_chat_conversation`
    ADD CONSTRAINT `ck_ai_conv_owner` CHECK (((`user_id` is not null) or (`session_key` is not null))),
    ADD CONSTRAINT `ck_ai_conv_pinned` CHECK ((`pinned` in (0,1))),
    ADD CONSTRAINT `ck_ai_conv_scene` CHECK ((`scene` in (_utf8mb4'FLORIST',_utf8mb4'FULFILLMENT',_utf8mb4'MERCHANT'))),
    ADD CONSTRAINT `ck_ai_conv_status` CHECK ((`status` in (_utf8mb4'ACTIVE',_utf8mb4'DELETED')));
ALTER TABLE `ai_chat_message`
    ADD CONSTRAINT `ck_ai_msg_degraded` CHECK ((`degraded` in (0,1))),
    ADD CONSTRAINT `ck_ai_msg_role` CHECK ((`role` in (_utf8mb4'user',_utf8mb4'assistant'))),
    ADD CONSTRAINT `ck_ai_msg_status` CHECK ((`status` in (_utf8mb4'COMPLETE',_utf8mb4'ABORTED',_utf8mb4'FAILED')));
ALTER TABLE `ai_knowledge_document`
    ADD CONSTRAINT `ck_ai_knowledge_category` CHECK ((category in ('选花搭配','订单服务','配送签收','花材验收','制作打包','异常处理','商品运营','花材知识','经营分析','合规话术'))),
    ADD CONSTRAINT `ck_ai_knowledge_enabled` CHECK ((`enabled` in (0,1))),
    ADD CONSTRAINT `ck_ai_knowledge_scopes` CHECK ((char_length(`assistant_scopes`) > 0));
ALTER TABLE `ai_prompt_tag`
    ADD CONSTRAINT `ck_ai_prompt_tag_category` CHECK ((`category` in (_utf8mb4'SCENE',_utf8mb4'AUDIENCE',_utf8mb4'NEED',_utf8mb4'PROMPT'))),
    ADD CONSTRAINT `ck_ai_prompt_tag_scope` CHECK ((`assistant_scope` in (_utf8mb4'MALL',_utf8mb4'FULFILLMENT',_utf8mb4'MERCHANT'))),
    ADD CONSTRAINT `ck_ai_prompt_tag_sort` CHECK ((`sort_order` >= 0));
ALTER TABLE `announcement`
    ADD CONSTRAINT `ck_announcement_booleans` CHECK (((`pinned` in (0,1)) and (`hot` in (0,1)) and (`enabled` in (0,1)))),
    ADD CONSTRAINT `ck_announcement_view_count` CHECK ((`view_count` >= 0));
ALTER TABLE `appearance_setting`
    ADD CONSTRAINT `ck_appearance_bg_type` CHECK (((`background_type` is null) or (`background_type` in (_utf8mb4'NONE',_utf8mb4'GRADIENT',_utf8mb4'IMAGE')))),
    ADD CONSTRAINT `ck_appearance_blur` CHECK ((`background_blur` >= 0)),
    ADD CONSTRAINT `ck_appearance_booleans` CHECK (((`auth_show_mascot` in (0,1)) and (`auth_show_back_to_top` in (0,1)))),
    ADD CONSTRAINT `ck_appearance_font_size` CHECK ((`auth_font_size` > 0)),
    ADD CONSTRAINT `ck_appearance_opacity` CHECK (((`background_opacity` between 0 and 1) and (`component_opacity` between 0 and 1))),
    ADD CONSTRAINT `ck_appearance_singleton` CHECK ((`id` = 1));
ALTER TABLE `business_hour`
    ADD CONSTRAINT `ck_business_hour_day` CHECK ((`day_of_week` between 1 and 7)),
    ADD CONSTRAINT `ck_business_hour_enabled` CHECK ((`enabled` in (0,1))),
    ADD CONSTRAINT `ck_business_hour_range` CHECK ((`close_time` > `open_time`));
ALTER TABLE `cart_item`
    ADD CONSTRAINT `ck_cart_quantity` CHECK ((`quantity` between 1 and 99));
ALTER TABLE `coupon`
    ADD CONSTRAINT `ck_coupon_amount` CHECK (((`threshold_amount` >= 0) and (`discount_amount` >= 0))),
    ADD CONSTRAINT `ck_coupon_registration_days` CHECK (((`registration_valid_days` is null) or (`registration_valid_days` > 0))),
    ADD CONSTRAINT `ck_coupon_scope` CHECK ((`scope_type` in (_utf8mb4'ALL',_utf8mb4'PRODUCT'))),
    ADD CONSTRAINT `ck_coupon_status` CHECK ((`status` in (_utf8mb4'ENABLED',_utf8mb4'DISABLED'))),
    ADD CONSTRAINT `ck_coupon_valid_range` CHECK (((`valid_to` is null) or (`valid_from` is null) or (`valid_to` > `valid_from`))),
    ADD CONSTRAINT `ck_coupon_validity` CHECK ((`validity_type` in (_utf8mb4'FIXED',_utf8mb4'REGISTRATION',_utf8mb4'FESTIVAL')));
ALTER TABLE `coupon_distribution`
    ADD CONSTRAINT `ck_coupon_distribution_audience` CHECK ((`audience_type` in (_utf8mb4'ALL',_utf8mb4'NEW',_utf8mb4'SPECIFIED'))),
    ADD CONSTRAINT `ck_coupon_distribution_claim_expire` CHECK ((`claim_expire_minutes` between 1 and 43200)),
    ADD CONSTRAINT `ck_coupon_distribution_quantity` CHECK ((`quantity` between 1 and 100000000));
ALTER TABLE `coupon_festival`
    ADD CONSTRAINT `ck_coupon_festival_day` CHECK (((`start_day` between 1 and 31) and (`end_day` between 1 and 31))),
    ADD CONSTRAINT `ck_coupon_festival_month` CHECK (((`start_month` between 1 and 12) and (`end_month` between 1 and 12)));
ALTER TABLE `customer_activity_event`
    ADD CONSTRAINT `ck_activity_event_type` CHECK ((`event_type` in (_utf8mb4'VIEW_PRODUCT',_utf8mb4'CLICK_PRODUCT')));
ALTER TABLE `customer_online_session`
    ADD CONSTRAINT `ck_online_session_duration` CHECK ((`duration_seconds` >= 0)),
    ADD CONSTRAINT `ck_online_session_heartbeat` CHECK ((`last_heartbeat_at` >= `started_at`)),
    ADD CONSTRAINT `ck_online_session_time` CHECK (((`ended_at` is null) or (`ended_at` >= `started_at`)));
ALTER TABLE `customer_service_conversation`
    ADD CONSTRAINT `ck_cs_conv_last_sender` CHECK (((`last_sender_role` is null) or (`last_sender_role` in (_utf8mb4'CUSTOMER',_utf8mb4'STAFF')))),
    ADD CONSTRAINT `ck_cs_conv_unread` CHECK (((`customer_unread` >= 0) and (`staff_unread` >= 0)));
ALTER TABLE `customer_service_message`
    ADD CONSTRAINT `ck_cs_msg_sender_role` CHECK ((`sender_role` in (_utf8mb4'CUSTOMER',_utf8mb4'STAFF'))),
    ADD CONSTRAINT `ck_cs_msg_type` CHECK ((`message_type` in (_utf8mb4'TEXT',_utf8mb4'PRODUCT',_utf8mb4'ORDER')));
ALTER TABLE `flower_material`
    ADD CONSTRAINT `ck_flower_material_enabled` CHECK ((`enabled` in (0,1))),
    ADD CONSTRAINT `ck_flower_material_sort` CHECK ((`sort_order` >= 0));
ALTER TABLE `fulfillment_record`
    ADD CONSTRAINT `ck_fulfillment_node` CHECK ((`node` in (_utf8mb4'ACCEPTED',_utf8mb4'PREPARING',_utf8mb4'DELIVERING',_utf8mb4'SIGNED')));
ALTER TABLE `inventory_record`
    ADD CONSTRAINT `ck_inventory_after` CHECK ((`stock_after` >= 0)),
    ADD CONSTRAINT `ck_inventory_balance` CHECK ((`stock_after` = (`stock_before` + `change_quantity`))),
    ADD CONSTRAINT `ck_inventory_before` CHECK ((`stock_before` >= 0)),
    ADD CONSTRAINT `ck_inventory_quantity` CHECK ((`change_quantity` <> 0)),
    ADD CONSTRAINT `ck_inventory_type` CHECK ((`change_type` in (_utf8mb4'STOCK_IN',_utf8mb4'ORDER_DEDUCT',_utf8mb4'ORDER_CANCEL',_utf8mb4'MANUAL_ADJUST',_utf8mb4'AFTER_SALE_RESTORE')));
ALTER TABLE `map_annotation`
    ADD CONSTRAINT `ck_map_annotation_latitude` CHECK ((`latitude` between -(90) and 90)),
    ADD CONSTRAINT `ck_map_annotation_longitude` CHECK ((`longitude` between -(180) and 180));
ALTER TABLE `metric_config`
    ADD CONSTRAINT `ck_metric_config_price` CHECK (((`price_mid_threshold` >= 0) and (`price_high_threshold` >= `price_mid_threshold`))),
    ADD CONSTRAINT `ck_metric_config_singleton` CHECK ((`id` = 1)),
    ADD CONSTRAINT `ck_metric_config_stock` CHECK (((`stock_low_threshold` >= 0) and (`stock_high_threshold` >= `stock_low_threshold`)));
ALTER TABLE `operation_log`
    ADD CONSTRAINT `ck_op_log_duration` CHECK (((`duration_ms` is null) or (`duration_ms` >= 0))),
    ADD CONSTRAINT `ck_op_log_success` CHECK ((`success` in (0,1)));
ALTER TABLE `order_item`
    ADD CONSTRAINT `ck_order_item_price` CHECK (((`unit_price` >= 0) and (`subtotal` >= 0))),
    ADD CONSTRAINT `ck_order_item_quantity` CHECK ((`quantity` > 0)),
    ADD CONSTRAINT `ck_order_item_reviewed` CHECK ((`reviewed` in (0,1))),
    ADD CONSTRAINT `ck_order_item_subtotal` CHECK ((`subtotal` = (`unit_price` * `quantity`)));
ALTER TABLE `order_setting`
    ADD CONSTRAINT `ck_order_setting_singleton` CHECK ((`id` = 1)),
    ADD CONSTRAINT `ck_order_setting_timeout` CHECK ((`payment_timeout_minutes` between 1 and 1440));
ALTER TABLE `payment_record`
    ADD CONSTRAINT `ck_payment_amount` CHECK ((`amount` >= 0)),
    ADD CONSTRAINT `ck_payment_status` CHECK ((`status` in (_utf8mb4'PENDING',_utf8mb4'SUCCESS',_utf8mb4'FAILED',_utf8mb4'REFUNDED')));
ALTER TABLE `product`
    ADD CONSTRAINT `ck_product_original_price` CHECK (((`original_price` is null) or (`original_price` >= 0))),
    ADD CONSTRAINT `ck_product_price` CHECK ((`price` >= 0)),
    ADD CONSTRAINT `ck_product_rating` CHECK ((`rating_avg` between 0 and 5)),
    ADD CONSTRAINT `ck_product_rating_count` CHECK ((`rating_count` >= 0)),
    ADD CONSTRAINT `ck_product_sales` CHECK ((`sales_count` >= 0)),
    ADD CONSTRAINT `ck_product_season` CHECK ((`season_suitability` in (_utf8mb4'ALL',_utf8mb4'SPRING',_utf8mb4'SUMMER',_utf8mb4'AUTUMN',_utf8mb4'WINTER'))),
    ADD CONSTRAINT `ck_product_status` CHECK ((`status` in (_utf8mb4'ON_SALE',_utf8mb4'OFF_SHELF'))),
    ADD CONSTRAINT `ck_product_stock` CHECK ((`stock` >= 0)),
    ADD CONSTRAINT `ck_product_version` CHECK ((`version` >= 0));
ALTER TABLE `product_flower_material`
    ADD CONSTRAINT `ck_pfm_sort` CHECK ((`sort_order` >= 0));
ALTER TABLE `product_image`
    ADD CONSTRAINT `ck_product_image_sort` CHECK ((`sort_order` >= 0));
ALTER TABLE `product_spec`
    ADD CONSTRAINT `ck_product_spec_enabled` CHECK ((`enabled` in (0,1))),
    ADD CONSTRAINT `ck_product_spec_original_price` CHECK (((`original_price` is null) or (`original_price` >= 0))),
    ADD CONSTRAINT `ck_product_spec_price` CHECK (((`price` is null) or (`price` >= 0))),
    ADD CONSTRAINT `ck_product_spec_sort` CHECK ((`sort_order` >= 0));
ALTER TABLE `product_spec_flower`
    ADD CONSTRAINT `ck_psf_quantity` CHECK ((`quantity` > 0));
ALTER TABLE `recommendation_advice_log`
    ADD CONSTRAINT `ck_rec_advice_applied` CHECK ((`applied` in (0,1))),
    ADD CONSTRAINT `ck_rec_advice_confidence` CHECK (((`confidence` is null) or (`confidence` between 0 and 1))),
    ADD CONSTRAINT `ck_rec_advice_days` CHECK ((`days` > 0)),
    ADD CONSTRAINT `ck_rec_advice_degraded` CHECK ((`degraded` in (0,1))),
    ADD CONSTRAINT `ck_rec_advice_scene` CHECK ((`scene` in (_utf8mb4'home',_utf8mb4'catalog',_utf8mb4'recommendations',_utf8mb4'product'))),
    ADD CONSTRAINT `ck_rec_advice_status` CHECK ((`status` in (_utf8mb4'SUCCESS',_utf8mb4'FALLBACK'))),
    ADD CONSTRAINT `ck_rec_advice_window` CHECK (((`window_end` is null) or (`window_start` is null) or (`window_end` >= `window_start`)));
ALTER TABLE `recommendation_log`
    ADD CONSTRAINT `ck_rec_log_cold_start` CHECK ((`cold_start` in (0,1))),
    ADD CONSTRAINT `ck_rec_log_scene` CHECK (((`scene` is null) or (`scene` in (_utf8mb4'home',_utf8mb4'catalog',_utf8mb4'recommendations',_utf8mb4'product'))));
ALTER TABLE `recommendation_scene_weight`
    ADD CONSTRAINT `ck_rec_scene_weight_enabled` CHECK ((`enabled` in (0,1))),
    ADD CONSTRAINT `ck_rec_scene_weight_scene` CHECK ((`scene` in (_utf8mb4'home',_utf8mb4'catalog',_utf8mb4'recommendations',_utf8mb4'product'))),
    ADD CONSTRAINT `ck_rec_scene_weight_values` CHECK (((`content_weight` between 0 and 1) and (`popularity_weight` between 0 and 1) and (`festival_weight` between 0 and 1) and (`rating_weight` between 0 and 1))),
    ADD CONSTRAINT `ck_recommendation_scene_weight_sum` CHECK ((abs(((((`content_weight` + `popularity_weight`) + `festival_weight`) + `rating_weight`) - 1.000)) <= 0.001));
ALTER TABLE `recommendation_weight`
    ADD CONSTRAINT `ck_rec_weight_singleton` CHECK ((`id` = 1)),
    ADD CONSTRAINT `ck_rec_weight_values` CHECK (((`content_weight` between 0 and 1) and (`popularity_weight` between 0 and 1) and (`festival_weight` between 0 and 1) and (`rating_weight` between 0 and 1))),
    ADD CONSTRAINT `ck_recommendation_weight_sum` CHECK ((abs(((((`content_weight` + `popularity_weight`) + `festival_weight`) + `rating_weight`) - 1.000)) <= 0.001));
ALTER TABLE `retention_setting`
    ADD CONSTRAINT `ck_retention_auto_enabled` CHECK ((`auto_cleanup_enabled` in (0,1))),
    ADD CONSTRAINT `ck_retention_days` CHECK (((`operation_log_days` between 1 and 3650) and (`staff_menu_operation_log_days` between 1 and 3650) and (`ai_call_log_days` between 1 and 3650) and (`recommendation_log_days` between 1 and 3650) and (`customer_activity_days` between 1 and 3650) and (`customer_online_session_days` between 1 and 3650) and (`coupon_distribution_days` between 1 and 3650))),
    ADD CONSTRAINT `ck_retention_setting_singleton` CHECK ((`id` = 1));
ALTER TABLE `review`
    ADD CONSTRAINT `ck_review_rating` CHECK ((`rating` between 1 and 5)),
    ADD CONSTRAINT `ck_review_status` CHECK ((`status` in (_utf8mb4'VISIBLE',_utf8mb4'HIDDEN')));
ALTER TABLE `review_image`
    ADD CONSTRAINT `ck_review_image_sort` CHECK ((`sort_order` >= 0));
ALTER TABLE `shop_order`
    ADD CONSTRAINT `ck_order_amount` CHECK (((`total_amount` >= 0) and (`discount_amount` >= 0) and (`pay_amount` >= 0))),
    ADD CONSTRAINT `ck_order_delivery_type` CHECK ((`delivery_type` in (_utf8mb4'DELIVERY',_utf8mb4'EXPRESS'))),
    ADD CONSTRAINT `ck_order_distance` CHECK (((`delivery_distance_km` is null) or (`delivery_distance_km` >= 0))),
    ADD CONSTRAINT `ck_order_pay_amount` CHECK ((`pay_amount` = (`total_amount` - `discount_amount`))),
    ADD CONSTRAINT `ck_order_receiver_latitude` CHECK (((`receiver_latitude` is null) or (`receiver_latitude` between -(90) and 90))),
    ADD CONSTRAINT `ck_order_receiver_longitude` CHECK (((`receiver_longitude` is null) or (`receiver_longitude` between -(180) and 180))),
    ADD CONSTRAINT `ck_order_status` CHECK ((`status` in (_utf8mb4'PENDING_PAYMENT',_utf8mb4'PAID',_utf8mb4'FULFILLING',_utf8mb4'COMPLETED',_utf8mb4'CANCELLED',_utf8mb4'AFTER_SALE',_utf8mb4'REFUNDED'))),
    ADD CONSTRAINT `ck_order_store_latitude` CHECK (((`store_latitude` is null) or (`store_latitude` between -(90) and 90))),
    ADD CONSTRAINT `ck_order_store_longitude` CHECK (((`store_longitude` is null) or (`store_longitude` between -(180) and 180))),
    ADD CONSTRAINT `ck_order_version` CHECK ((`version` >= 0));
ALTER TABLE `staff_user_menu_config`
    ADD CONSTRAINT `ck_staff_user_menu_enabled` CHECK ((`enabled` in (0,1))),
    ADD CONSTRAINT `ck_staff_user_menu_scope` CHECK ((`scope` in (_utf8mb4'FULL',_utf8mb4'MAINTAIN',_utf8mb4'READ_ONLY')));
ALTER TABLE `store`
    ADD CONSTRAINT `ck_store_enabled` CHECK ((`enabled` in (0,1))),
    ADD CONSTRAINT `ck_store_latitude` CHECK ((`latitude` between -(90) and 90)),
    ADD CONSTRAINT `ck_store_longitude` CHECK ((`longitude` between -(180) and 180)),
    ADD CONSTRAINT `ck_store_radius` CHECK (((`delivery_radius_km` > 0) and (`delivery_radius_km` <= 1000))),
    ADD CONSTRAINT `ck_store_sort_order` CHECK ((`sort_order` >= 0));
ALTER TABLE `sys_user`
    ADD CONSTRAINT `ck_user_role` CHECK ((`role` in (_utf8mb4'CUSTOMER',_utf8mb4'STAFF',_utf8mb4'ADMIN'))),
    ADD CONSTRAINT `ck_user_status` CHECK ((`status` in (_utf8mb4'ENABLED',_utf8mb4'DISABLED')));
ALTER TABLE `tag_option`
    ADD CONSTRAINT `ck_tag_option_home_visible` CHECK ((`home_visible` in (0,1))),
    ADD CONSTRAINT `ck_tag_option_sort` CHECK (((`sort_order` >= 0) and (`home_sort_order` >= 0)));
ALTER TABLE `tag_type_setting`
    ADD CONSTRAINT `ck_tag_type_max_select` CHECK ((`max_select_count` between 1 and 30));
ALTER TABLE `user_address`
    ADD CONSTRAINT `ck_address_default` CHECK ((`is_default` in (0,1))),
    ADD CONSTRAINT `ck_address_latitude` CHECK (((`latitude` is null) or (`latitude` between -(90) and 90))),
    ADD CONSTRAINT `ck_address_longitude` CHECK (((`longitude` is null) or (`longitude` between -(180) and 180)));
ALTER TABLE `user_coupon`
    ADD CONSTRAINT `ck_user_coupon_amount` CHECK (((`threshold_amount` >= 0) and (`discount_amount` >= 0))),
    ADD CONSTRAINT `ck_user_coupon_issue_seq` CHECK ((`issue_seq` >= 1)),
    ADD CONSTRAINT `ck_user_coupon_scope` CHECK ((`scope_type` in (_utf8mb4'ALL',_utf8mb4'PRODUCT'))),
    ADD CONSTRAINT `ck_user_coupon_source_type` CHECK (((`source_type` is null) or (`source_type` in (_utf8mb4'ORDER',_utf8mb4'DISTRIBUTION')))),
    ADD CONSTRAINT `ck_user_coupon_status` CHECK ((`status` in (_utf8mb4'UNCLAIMED',_utf8mb4'UNUSED',_utf8mb4'USED',_utf8mb4'EXPIRED'))),
    ADD CONSTRAINT `ck_user_coupon_valid_range` CHECK (((`valid_to` is null) or (`valid_from` is null) or (`valid_to` > `valid_from`)));
ALTER TABLE `user_feedback`
    ADD CONSTRAINT `ck_feedback_role` CHECK ((`role` in (_utf8mb4'CUSTOMER',_utf8mb4'STAFF',_utf8mb4'ADMIN'))),
    ADD CONSTRAINT `ck_feedback_status` CHECK ((`status` in (_utf8mb4'PENDING',_utf8mb4'HANDLED')));
ALTER TABLE `user_theme_preference`
    ADD CONSTRAINT `ck_theme_pref_booleans` CHECK (((`reduce_motion` in (0,1)) and (`high_contrast` in (0,1)) and (`sidebar_pinned` in (0,1)) and (`sidebar_locked` in (0,1)) and (`map_snap_to_landmark` in (0,1)) and (`map_show_delivery_radius` in (0,1)) and (`topbar_visible` in (0,1)) and (`mascot_collapsed` in (0,1)) and (`coupon_admin_overview_chart` in (0,1)) and (`coupon_admin_visual_stats` in (0,1)) and (`coupon_staff_overview` in (0,1)) and (`coupon_staff_card_chart` in (0,1)))),
    ADD CONSTRAINT `ck_theme_pref_nav_layout` CHECK ((`nav_layout` in (_utf8mb4'sidebar',_utf8mb4'top'))),
    ADD CONSTRAINT `ck_theme_pref_opacity` CHECK (((`background_opacity` between 0 and 1) and (`component_opacity` between 0 and 1))),
    ADD CONSTRAINT `ck_theme_pref_scale` CHECK (((`font_size` > 0) and (`scale` > 0) and (`background_blur` >= 0)));
ALTER TABLE `wrap_color`
    ADD CONSTRAINT `ck_wrap_color_enabled` CHECK ((`enabled` in (0,1))),
    ADD CONSTRAINT `ck_wrap_color_sort` CHECK ((`sort_order` >= 0));

-- ---------- 10. 重建外键（归属/派生 CASCADE，弱引用 SET NULL，历史数据 RESTRICT） ----------
ALTER TABLE `ai_call_log`
    ADD CONSTRAINT `fk_ai_log_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `ai_chat_conversation`
    ADD CONSTRAINT `fk_ai_conv_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE;
ALTER TABLE `ai_chat_message`
    ADD CONSTRAINT `fk_ai_msg_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `ai_chat_conversation` (`id`) ON DELETE CASCADE;
ALTER TABLE `announcement`
    ADD CONSTRAINT `fk_announcement_updater` FOREIGN KEY (`updated_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `appearance_setting`
    ADD CONSTRAINT `fk_appearance_updater` FOREIGN KEY (`updated_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `cart_item`
    ADD CONSTRAINT `fk_cart_product` FOREIGN KEY (`product_id`) REFERENCES `product` (`id`) ON DELETE CASCADE,
    ADD CONSTRAINT `fk_cart_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE;
ALTER TABLE `coupon`
    ADD CONSTRAINT `fk_coupon_festival` FOREIGN KEY (`festival_id`) REFERENCES `coupon_festival` (`id`) ON DELETE RESTRICT;
ALTER TABLE `coupon_distribution`
    ADD CONSTRAINT `fk_coupon_distribution_coupon` FOREIGN KEY (`coupon_id`) REFERENCES `coupon` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_coupon_distribution_creator` FOREIGN KEY (`created_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `coupon_distribution_user`
    ADD CONSTRAINT `fk_coupon_distribution_user_distribution` FOREIGN KEY (`distribution_id`) REFERENCES `coupon_distribution` (`id`) ON DELETE CASCADE,
    ADD CONSTRAINT `fk_coupon_distribution_user_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE;
ALTER TABLE `coupon_product`
    ADD CONSTRAINT `fk_coupon_product_coupon` FOREIGN KEY (`coupon_id`) REFERENCES `coupon` (`id`) ON DELETE CASCADE,
    ADD CONSTRAINT `fk_coupon_product_product` FOREIGN KEY (`product_id`) REFERENCES `product` (`id`) ON DELETE CASCADE;
ALTER TABLE `customer_activity_event`
    ADD CONSTRAINT `fk_activity_event_product` FOREIGN KEY (`product_id`) REFERENCES `product` (`id`) ON DELETE CASCADE,
    ADD CONSTRAINT `fk_activity_event_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE;
ALTER TABLE `customer_online_session`
    ADD CONSTRAINT `fk_online_session_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE;
ALTER TABLE `customer_service_conversation`
    ADD CONSTRAINT `fk_cs_conv_locked_by` FOREIGN KEY (`locked_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL,
    ADD CONSTRAINT `fk_cs_conv_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE;
ALTER TABLE `customer_service_message`
    ADD CONSTRAINT `fk_cs_msg_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `customer_service_conversation` (`id`) ON DELETE CASCADE,
    ADD CONSTRAINT `fk_cs_msg_sender` FOREIGN KEY (`sender_id`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `fulfillment_record`
    ADD CONSTRAINT `fk_fulfillment_operator` FOREIGN KEY (`operator_id`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL,
    ADD CONSTRAINT `fk_fulfillment_order` FOREIGN KEY (`order_id`) REFERENCES `shop_order` (`id`) ON DELETE RESTRICT;
ALTER TABLE `inventory_record`
    ADD CONSTRAINT `fk_inventory_operator` FOREIGN KEY (`operator_id`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL,
    ADD CONSTRAINT `fk_inventory_product` FOREIGN KEY (`product_id`) REFERENCES `product` (`id`) ON DELETE RESTRICT;
ALTER TABLE `map_annotation`
    ADD CONSTRAINT `fk_map_annotation_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE;
ALTER TABLE `operation_log`
    ADD CONSTRAINT `fk_op_log_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `order_item`
    ADD CONSTRAINT `fk_order_item_order` FOREIGN KEY (`order_id`) REFERENCES `shop_order` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_order_item_product` FOREIGN KEY (`product_id`) REFERENCES `product` (`id`) ON DELETE RESTRICT;
ALTER TABLE `payment_record`
    ADD CONSTRAINT `fk_payment_order` FOREIGN KEY (`order_id`) REFERENCES `shop_order` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_payment_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE RESTRICT;
ALTER TABLE `product_flower_material`
    ADD CONSTRAINT `fk_pfm_material` FOREIGN KEY (`material_id`) REFERENCES `flower_material` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_pfm_product` FOREIGN KEY (`product_id`) REFERENCES `product` (`id`) ON DELETE CASCADE;
ALTER TABLE `product_image`
    ADD CONSTRAINT `fk_product_image_product` FOREIGN KEY (`product_id`) REFERENCES `product` (`id`) ON DELETE CASCADE;
ALTER TABLE `product_spec`
    ADD CONSTRAINT `fk_product_spec_product` FOREIGN KEY (`product_id`) REFERENCES `product` (`id`) ON DELETE CASCADE;
ALTER TABLE `product_spec_flower`
    ADD CONSTRAINT `fk_psf_material` FOREIGN KEY (`material_id`) REFERENCES `flower_material` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_psf_spec` FOREIGN KEY (`spec_id`) REFERENCES `product_spec` (`id`) ON DELETE CASCADE;
ALTER TABLE `recommendation_advice_log`
    ADD CONSTRAINT `fk_rec_advice_applied_by` FOREIGN KEY (`applied_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL,
    ADD CONSTRAINT `fk_rec_advice_creator` FOREIGN KEY (`created_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `recommendation_log`
    ADD CONSTRAINT `fk_rec_log_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `recommendation_scene_weight`
    ADD CONSTRAINT `fk_rec_scene_weight_updater` FOREIGN KEY (`updated_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `recommendation_weight`
    ADD CONSTRAINT `fk_rec_weight_updater` FOREIGN KEY (`updated_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `review`
    ADD CONSTRAINT `fk_review_order` FOREIGN KEY (`order_id`) REFERENCES `shop_order` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_review_order_item` FOREIGN KEY (`order_item_id`) REFERENCES `order_item` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_review_product` FOREIGN KEY (`product_id`) REFERENCES `product` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_review_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE RESTRICT;
ALTER TABLE `review_image`
    ADD CONSTRAINT `fk_review_image_review` FOREIGN KEY (`review_id`) REFERENCES `review` (`id`) ON DELETE CASCADE;
ALTER TABLE `shop_order`
    ADD CONSTRAINT `fk_order_store` FOREIGN KEY (`store_id`) REFERENCES `store` (`id`) ON DELETE SET NULL,
    ADD CONSTRAINT `fk_order_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_order_user_coupon` FOREIGN KEY (`user_coupon_id`) REFERENCES `user_coupon` (`id`) ON DELETE SET NULL;
ALTER TABLE `staff_menu_template`
    ADD CONSTRAINT `fk_staff_menu_template_created_by` FOREIGN KEY (`created_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL,
    ADD CONSTRAINT `fk_staff_menu_template_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `staff_user_menu_config`
    ADD CONSTRAINT `fk_staff_user_menu_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL,
    ADD CONSTRAINT `fk_staff_user_menu_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE;
ALTER TABLE `sys_user`
    ADD CONSTRAINT `fk_user_store` FOREIGN KEY (`store_id`) REFERENCES `store` (`id`) ON DELETE SET NULL;
ALTER TABLE `user_address`
    ADD CONSTRAINT `fk_address_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE;
ALTER TABLE `user_coupon`
    ADD CONSTRAINT `fk_user_coupon_coupon` FOREIGN KEY (`coupon_id`) REFERENCES `coupon` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_user_coupon_issued_by` FOREIGN KEY (`issued_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL,
    ADD CONSTRAINT `fk_user_coupon_source_order` FOREIGN KEY (`source_order_id`) REFERENCES `shop_order` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_user_coupon_used_order` FOREIGN KEY (`used_order_id`) REFERENCES `shop_order` (`id`) ON DELETE RESTRICT,
    ADD CONSTRAINT `fk_user_coupon_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE RESTRICT;
ALTER TABLE `user_coupon_product`
    ADD CONSTRAINT `fk_user_coupon_product_coupon` FOREIGN KEY (`user_coupon_id`) REFERENCES `user_coupon` (`id`) ON DELETE CASCADE,
    ADD CONSTRAINT `fk_user_coupon_product_product` FOREIGN KEY (`product_id`) REFERENCES `product` (`id`) ON DELETE CASCADE;
ALTER TABLE `user_favorite`
    ADD CONSTRAINT `fk_favorite_product` FOREIGN KEY (`product_id`) REFERENCES `product` (`id`) ON DELETE CASCADE,
    ADD CONSTRAINT `fk_favorite_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE;
ALTER TABLE `user_feedback`
    ADD CONSTRAINT `fk_feedback_handler` FOREIGN KEY (`handled_by`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL,
    ADD CONSTRAINT `fk_feedback_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE SET NULL;
ALTER TABLE `user_theme_preference`
    ADD CONSTRAINT `fk_theme_pref_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`id`) ON DELETE CASCADE;

-- 迁移完成。建议执行以下校验：
-- SELECT COUNT(*) AS fk_without_delete_rule FROM information_schema.referential_constraints WHERE constraint_schema = DATABASE() AND delete_rule = 'NO ACTION';
-- SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND data_type = 'double';
