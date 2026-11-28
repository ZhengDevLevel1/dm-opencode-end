-- Merchant AI assistant: scene-scoped conversations and product creation drafts.
-- Apply once to an existing flower_shop database.

ALTER TABLE ai_chat_conversation
    ADD COLUMN scene VARCHAR(20) NOT NULL DEFAULT 'FLORIST' AFTER session_key;

ALTER TABLE ai_chat_message
    ADD COLUMN product_draft_json TEXT NULL AFTER suggested_questions;

CREATE INDEX idx_ai_conv_scene ON ai_chat_conversation (user_id, scene, status, pinned, last_message_at);
