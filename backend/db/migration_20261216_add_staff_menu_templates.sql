SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS staff_menu_template (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(30) NOT NULL,
    description VARCHAR(200) NOT NULL DEFAULT '',
    icon VARCHAR(30) NOT NULL DEFAULT 'shield',
    tone VARCHAR(20) NOT NULL DEFAULT 'sage',
    menus_json TEXT NOT NULL,
    created_by BIGINT DEFAULT NULL,
    updated_by BIGINT DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_staff_menu_template_name (name),
    CONSTRAINT fk_staff_menu_template_created_by FOREIGN KEY (created_by) REFERENCES sys_user (id),
    CONSTRAINT fk_staff_menu_template_updated_by FOREIGN KEY (updated_by) REFERENCES sys_user (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='店员角色模板';

INSERT IGNORE INTO staff_menu_template
(id, name, description, icon, tone, menus_json, created_by, updated_by, created_at, updated_at) VALUES
(1, '门店店长', '覆盖商品、订单、客户与门店协作，适合负责整店运营的伙伴。', 'shield', 'sage',
 '[{"key":"staff.products","enabled":true,"scope":"FULL"},{"key":"staff.catalog","enabled":true,"scope":"FULL"},{"key":"staff.tags","enabled":true,"scope":"FULL"},{"key":"staff.metrics","enabled":true,"scope":"MAINTAIN"},{"key":"staff.orders","enabled":true,"scope":"MAINTAIN"},{"key":"staff.inventory","enabled":true,"scope":"MAINTAIN"},{"key":"staff.service","enabled":true,"scope":"MAINTAIN"},{"key":"staff.insights","enabled":true,"scope":"READ_ONLY"},{"key":"staff.coupons","enabled":true,"scope":"FULL"},{"key":"staff.store","enabled":true,"scope":"READ_ONLY"},{"key":"staff.ai","enabled":true,"scope":"FULL"}]',
 1, 1, DATE_SUB(NOW(), INTERVAL 120 DAY), DATE_SUB(NOW(), INTERVAL 120 DAY)),
(2, '花艺师', '专注商品维护、库存准备与订单制作，减少日常操作干扰。', 'flower', 'sand',
 '[{"key":"staff.products","enabled":true,"scope":"MAINTAIN"},{"key":"staff.catalog","enabled":true,"scope":"MAINTAIN"},{"key":"staff.tags","enabled":true,"scope":"MAINTAIN"},{"key":"staff.metrics","enabled":true,"scope":"MAINTAIN"},{"key":"staff.orders","enabled":true,"scope":"MAINTAIN"},{"key":"staff.inventory","enabled":true,"scope":"MAINTAIN"},{"key":"staff.service","enabled":true,"scope":"MAINTAIN"},{"key":"staff.insights","enabled":false,"scope":"READ_ONLY"},{"key":"staff.coupons","enabled":false,"scope":"READ_ONLY"},{"key":"staff.store","enabled":true,"scope":"READ_ONLY"},{"key":"staff.ai","enabled":true,"scope":"FULL"}]',
 1, 1, DATE_SUB(NOW(), INTERVAL 120 DAY), DATE_SUB(NOW(), INTERVAL 120 DAY)),
(3, '客户顾问', '负责订单咨询、售后沟通与优惠券发放，及时照顾客户体验。', 'headset', 'lavender',
 '[{"key":"staff.products","enabled":false,"scope":"MAINTAIN"},{"key":"staff.catalog","enabled":false,"scope":"MAINTAIN"},{"key":"staff.tags","enabled":false,"scope":"MAINTAIN"},{"key":"staff.metrics","enabled":false,"scope":"MAINTAIN"},{"key":"staff.orders","enabled":true,"scope":"FULL"},{"key":"staff.inventory","enabled":false,"scope":"MAINTAIN"},{"key":"staff.service","enabled":true,"scope":"FULL"},{"key":"staff.insights","enabled":true,"scope":"READ_ONLY"},{"key":"staff.coupons","enabled":true,"scope":"FULL"},{"key":"staff.store","enabled":true,"scope":"READ_ONLY"},{"key":"staff.ai","enabled":true,"scope":"FULL"}]',
 1, 1, DATE_SUB(NOW(), INTERVAL 120 DAY), DATE_SUB(NOW(), INTERVAL 120 DAY)),
(4, '配送专员', '查看配送订单、更新库存并跟踪送达，聚焦履约链路。', 'truck', 'blue',
 '[{"key":"staff.products","enabled":false,"scope":"MAINTAIN"},{"key":"staff.catalog","enabled":false,"scope":"MAINTAIN"},{"key":"staff.tags","enabled":false,"scope":"MAINTAIN"},{"key":"staff.metrics","enabled":false,"scope":"MAINTAIN"},{"key":"staff.orders","enabled":true,"scope":"MAINTAIN"},{"key":"staff.inventory","enabled":true,"scope":"MAINTAIN"},{"key":"staff.service","enabled":false,"scope":"MAINTAIN"},{"key":"staff.insights","enabled":false,"scope":"READ_ONLY"},{"key":"staff.coupons","enabled":false,"scope":"READ_ONLY"},{"key":"staff.store","enabled":true,"scope":"READ_ONLY"},{"key":"staff.ai","enabled":true,"scope":"FULL"}]',
 1, 1, DATE_SUB(NOW(), INTERVAL 120 DAY), DATE_SUB(NOW(), INTERVAL 120 DAY));
