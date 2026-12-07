SET NAMES utf8mb4;

ALTER TABLE announcement
    ADD COLUMN title VARCHAR(120) NOT NULL DEFAULT '店铺公告' COMMENT '公告标题' AFTER id,
    ADD COLUMN summary VARCHAR(255) DEFAULT NULL COMMENT '公告摘要' AFTER title,
    ADD COLUMN category VARCHAR(20) NOT NULL DEFAULT 'store' COMMENT '公告分类' AFTER content,
    ADD COLUMN pinned TINYINT NOT NULL DEFAULT 0 COMMENT '是否置顶' AFTER category,
    ADD COLUMN hot TINYINT NOT NULL DEFAULT 0 COMMENT '是否热门' AFTER pinned,
    ADD COLUMN view_count INT NOT NULL DEFAULT 0 COMMENT '浏览量' AFTER enabled,
    ADD COLUMN published_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '发布时间' AFTER view_count,
    MODIFY COLUMN id BIGINT NOT NULL AUTO_INCREMENT,
    MODIFY COLUMN content VARCHAR(2000) DEFAULT NULL COMMENT '公告正文',
    ADD KEY idx_announcement_enabled_published (enabled, published_at);

INSERT INTO announcement
(id, title, summary, content, category, pinned, hot, enabled, view_count, published_at) VALUES
(1, '五月「玫瑰会员日」：全场满 ¥199 立减 ¥60，会员再加赠一次免费配送',
 '活动时间 5 月 20 日 00:00 — 5 月 22 日 24:00，优惠券数量有限，先到先得。',
 '亲爱的花友，一年一度的「玫瑰会员日」来啦！本周五至周日，全场鲜切花与花艺礼盒均可叠加会员日优惠券。\n① 满 ¥199 立减 ¥60，可与其他店铺券叠加使用（每单限用 1 张）；\n② 会员下单自动加赠一次同城免费配送，运费券在结算时自动抵扣；\n③ 活动期间下单满 ¥399，随单附赠「永生花小夜灯」一枚，赠完即止。\n温馨提示：活动订单高峰期配送时间可能延长 1—2 小时，我们会安排专属花艺师与您电话确认收花时间。感谢每一份耐心与喜欢。',
 'activity', 1, 1, 1, 12864, DATE_SUB(NOW(), INTERVAL 6 HOUR)),
(2, '新品上架：肯尼亚高原玫瑰「雪山」系列，39 元起尝鲜',
 '花头直径 5cm+，瓶插期 7—10 天，首批限量 300 束。',
 '「雪山」玫瑰来自肯尼亚奈瓦沙湖畔高原农场，昼夜温差大、花瓣厚实，花头直径普遍超过 5cm。\n本期上架：雪山白（19 支 / ¥99）、雪山粉（19 支 / ¥109）、雪山香槟（25 支 / ¥139）。\n首批限量 300 束，售完需等下一航班，急单请选择店内现货系列。',
 'new', 0, 0, 1, 6402, DATE_SUB(NOW(), INTERVAL 26 HOUR)),
(3, '配送调整：环城高速内「2 小时极送」服务恢复，晚间可约至 21:30',
 '冷运专车全程 4℃ 恒温，支持指定时间送达。',
 '与冷链配送伙伴完成系统升级后，环城高速以内的「2 小时极送」服务于今日恢复。\n可预约时段：每日 09:00 — 21:30，支持整点 / 半点指定时间；节假日不加价。\n偏远区域仍为「次日达」，遇极端天气会提前短信通知。',
 'delivery', 0, 0, 1, 3911, DATE_SUB(NOW(), INTERVAL 55 HOUR)),
(4, '门店公告：拾花·城南工作室试营业，到店自提享 9 折',
 '地址：城南梧桐里 12 号；营业时间 10:00 — 21:00。',
 '城南工作室已开放试营业，包含开放式花艺台、干花香氛区与小型摄影角。\n到店自提订单可享 9 折优惠（与线上优惠券不叠加），也可现场定制花束。\n每周六下午 15:00 有一场免费花艺体验课，限 8 席，可在门店小程序预约。',
 'store', 0, 0, 1, 2748, DATE_SUB(NOW(), INTERVAL 84 HOUR)),
(5, '520 预约开启：告白花盒提前 3 天预订享优先排产',
 '手写卡片 + 免费拍照记录，让心意准时抵达。',
 '520 表白季订单现已开启预约，提前 3 天下单可锁定花材并优先排产。\n全单含：手写贺卡（支持长文 300 字内）、收花瞬间拍照记录（可选）、同城冷链配送。\n高峰期建议选择 09:00—12:00 或 18:00 后送达时段，成功率更高。',
 'holiday', 0, 1, 1, 9157, DATE_SUB(NOW(), INTERVAL 98 HOUR)),
(6, '养护小课堂：芍药「睡莲期」别急着扔，温水醒花 4 小时',
 '附 3 分钟视频教程，芍药花期能延长 5 天。',
 '芍药到货时常常是紧闭的「睡莲期」花苞，这是正常的自我保护。\n醒花方法：45° 斜剪根部 2cm，去掉多余叶片，深水温水浸泡 4 小时，之后换浅水养护。\n避免阳光直射与空调出风口，花期可延长至 5—7 天。',
 'new', 0, 0, 1, 5123, DATE_SUB(NOW(), INTERVAL 162 HOUR)),
(7, '系统维护通知：本周三 02:00 — 04:00 暂停在线支付',
 '维护期间可正常浏览与加入购物车，付款稍后重试即可。',
 '为提升下单体验，我们将对支付系统进行升级维护。\n维护期间商品浏览、购物车、领券功能均正常，仅在线支付暂停。\n已生成的订单不受影响，配送照常进行。',
 'store', 0, 0, 1, 1880, DATE_SUB(NOW(), INTERVAL 193 HOUR))
ON DUPLICATE KEY UPDATE
    title = VALUES(title),
    summary = VALUES(summary),
    content = VALUES(content),
    category = VALUES(category),
    pinned = VALUES(pinned),
    hot = VALUES(hot),
    enabled = VALUES(enabled),
    view_count = VALUES(view_count),
    published_at = VALUES(published_at);
