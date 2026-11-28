DROP TABLE IF EXISTS recommendation_event;
DROP TABLE IF EXISTS order_item_attribution;
DROP TABLE IF EXISTS ai_experiment;
DROP TABLE IF EXISTS user_product_interaction;

ALTER TABLE cart_item
    DROP COLUMN source_request_id,
    DROP COLUMN source_event_id,
    DROP COLUMN source_scene,
    DROP COLUMN source_position,
    DROP COLUMN source_strategy,
    DROP COLUMN source_experiment_id,
    DROP COLUMN source_variant,
    DROP COLUMN attributed_at;

ALTER TABLE recommendation_log
    DROP COLUMN request_id,
    DROP COLUMN strategy,
    DROP COLUMN experiment_id,
    DROP COLUMN variant,
    DROP COLUMN mode;
