SET NAMES utf8mb4;

UPDATE ai_knowledge_document
SET category = '选花搭配'
WHERE category IN ('花语', '礼仪', '节日');

UPDATE ai_knowledge_document
SET category = '花材知识'
WHERE category = '养护';

UPDATE ai_knowledge_document
SET category = '订单服务'
WHERE category = '售后';
