-- 移除全局门店营业电话：营业电话改为各店铺的必填字段 store.phone。
-- 适用于已存在的 flower_shop 数据库；全新安装请直接导入 flower_shop.sql。

DROP TABLE IF EXISTS store_profile;
