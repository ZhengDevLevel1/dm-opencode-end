-- AI knowledge documents can be restricted to the storefront, fulfillment, or management assistants.
-- Apply once to an existing flower_shop database; fresh installs get the column from flower_shop.sql.

SET NAMES utf8mb4;

ALTER TABLE ai_knowledge_document
    ADD COLUMN assistant_scopes VARCHAR(80) NOT NULL DEFAULT 'MALL,FULFILLMENT,MANAGEMENT' AFTER category;

UPDATE ai_knowledge_document
SET assistant_scopes = 'MALL,MANAGEMENT'
WHERE category IN ('花语', '礼仪', '节日');

UPDATE ai_knowledge_document
SET assistant_scopes = 'MALL,FULFILLMENT,MANAGEMENT'
WHERE category IN ('养护', '售后');
