DROP TABLE IF EXISTS user_feedback;
DROP TABLE IF EXISTS customer_activity_event;
DROP TABLE IF EXISTS customer_online_session;
DROP TABLE IF EXISTS customer_service_message;
DROP TABLE IF EXISTS customer_service_conversation;
DROP TABLE IF EXISTS ai_prompt_tag;
DROP TABLE IF EXISTS ai_chat_message;
DROP TABLE IF EXISTS ai_chat_conversation;
DROP TABLE IF EXISTS ai_call_log;
DROP TABLE IF EXISTS ai_knowledge_document;
DROP TABLE IF EXISTS retention_setting;
DROP TABLE IF EXISTS order_setting;
DROP TABLE IF EXISTS metric_config;
DROP TABLE IF EXISTS tag_option;
DROP TABLE IF EXISTS tag_type_setting;
DROP TABLE IF EXISTS user_theme_preference;
DROP TABLE IF EXISTS appearance_setting;
DROP TABLE IF EXISTS operation_log;
DROP TABLE IF EXISTS recommendation_advice_log;
DROP TABLE IF EXISTS recommendation_log;
DROP TABLE IF EXISTS recommendation_scene_weight;
DROP TABLE IF EXISTS recommendation_weight;
DROP TABLE IF EXISTS review_image;
DROP TABLE IF EXISTS review;
DROP TABLE IF EXISTS fulfillment_record;
DROP TABLE IF EXISTS user_coupon_product;
DROP TABLE IF EXISTS user_coupon;
DROP TABLE IF EXISTS coupon_distribution_user;
DROP TABLE IF EXISTS coupon_distribution;
DROP TABLE IF EXISTS coupon_product;
DROP TABLE IF EXISTS coupon;
DROP TABLE IF EXISTS coupon_festival;
DROP TABLE IF EXISTS announcement;
DROP TABLE IF EXISTS payment_record;
DROP TABLE IF EXISTS order_item;
DROP TABLE IF EXISTS shop_order;
DROP TABLE IF EXISTS user_favorite;
DROP TABLE IF EXISTS cart_item;
DROP TABLE IF EXISTS inventory_record;
DROP TABLE IF EXISTS product_spec_flower;
DROP TABLE IF EXISTS product_spec;
DROP TABLE IF EXISTS product_flower_material;
DROP TABLE IF EXISTS product_image;
DROP TABLE IF EXISTS product;
DROP TABLE IF EXISTS business_hour;
DROP TABLE IF EXISTS wrap_color;
DROP TABLE IF EXISTS flower_material;
DROP TABLE IF EXISTS user_address;
DROP TABLE IF EXISTS map_annotation;
DROP TABLE IF EXISTS staff_menu_template;
DROP TABLE IF EXISTS staff_user_menu_config;
DROP TABLE IF EXISTS sys_user;
DROP TABLE IF EXISTS store;

CREATE TABLE store (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(60) NOT NULL,
    phone VARCHAR(30),
    province VARCHAR(30),
    city VARCHAR(30),
    district VARCHAR(30),
    detail_address VARCHAR(150) NOT NULL,
    formatted_address VARCHAR(200),
    longitude DECIMAL(10,7) NOT NULL,
    latitude DECIMAL(10,7) NOT NULL,
    delivery_radius_km DECIMAL(6,2) NOT NULL DEFAULT 20.00,
    enabled TINYINT NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME
);

CREATE TABLE sys_user (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(30) NOT NULL,
    password VARCHAR(100) NOT NULL,
    nickname VARCHAR(30),
    phone VARCHAR(20),
    email VARCHAR(100),
    avatar_url VARCHAR(500),
    role VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ENABLED',
    store_id BIGINT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME,
    CONSTRAINT uk_user_username UNIQUE (username),
    CONSTRAINT uk_user_email UNIQUE (email)
);

CREATE TABLE user_address (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    receiver_name VARCHAR(50) NOT NULL,
    receiver_phone VARCHAR(20) NOT NULL,
    label VARCHAR(10) NOT NULL DEFAULT '家',
    province VARCHAR(30),
    city VARCHAR(30),
    district VARCHAR(30),
    detail_address VARCHAR(100) NOT NULL,
    formatted_address VARCHAR(150),
    longitude DECIMAL(10,7),
    latitude DECIMAL(10,7),
    is_default TINYINT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME,
    CONSTRAINT fk_address_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
);

CREATE TABLE map_annotation (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    name VARCHAR(60) NOT NULL,
    note VARCHAR(255),
    longitude DECIMAL(10,7) NOT NULL,
    latitude DECIMAL(10,7) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME,
    CONSTRAINT fk_map_annotation_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
);

CREATE TABLE product (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(30) NOT NULL,
    flower_meaning VARCHAR(200),
    occasion_tags VARCHAR(200),
    festival_tags VARCHAR(200),
    price DECIMAL(10,2) NOT NULL,
    original_price DECIMAL(10,2),
    stock INT NOT NULL DEFAULT 0,
    image_url VARCHAR(500),
    description VARCHAR(2000),
    gift_accessories VARCHAR(200) NOT NULL DEFAULT '手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1',
    care_guide TEXT,
    ai_tags VARCHAR(255),
    ai_selling_points VARCHAR(500),
    season_suitability VARCHAR(20) NOT NULL DEFAULT 'ALL',
    sales_count INT NOT NULL DEFAULT 0,
    rating_avg DECIMAL(3,2) NOT NULL DEFAULT 0.00,
    rating_count INT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'OFF_SHELF',
    version INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME
);

CREATE TABLE flower_material (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    latin_name VARCHAR(80),
    note VARCHAR(200),
    color_hex VARCHAR(20),
    image_url VARCHAR(500),
    enabled TINYINT NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_flower_material_name UNIQUE (name)
);

CREATE TABLE wrap_color (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    hex VARCHAR(20) NOT NULL,
    ring_hex VARCHAR(20),
    description VARCHAR(200),
    enabled TINYINT NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_wrap_color_name UNIQUE (name)
);

CREATE TABLE business_hour (
    day_of_week TINYINT PRIMARY KEY,
    open_time TIME NOT NULL,
    close_time TIME NOT NULL,
    enabled TINYINT NOT NULL DEFAULT 1,
    note VARCHAR(100),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE product_image (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    product_id BIGINT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_product_image_product FOREIGN KEY (product_id) REFERENCES product (id)
);

CREATE TABLE product_flower_material (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    product_id BIGINT NOT NULL,
    material_id BIGINT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_product_flower_material UNIQUE (product_id, material_id),
    CONSTRAINT fk_pfm_product FOREIGN KEY (product_id) REFERENCES product (id),
    CONSTRAINT fk_pfm_material FOREIGN KEY (material_id) REFERENCES flower_material (id)
);

CREATE TABLE product_spec (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    product_id BIGINT NOT NULL,
    name VARCHAR(60) NOT NULL,
    description VARCHAR(200),
    price DECIMAL(10,2),
    original_price DECIMAL(10,2),
    sort_order INT NOT NULL DEFAULT 0,
    enabled TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_product_spec_name UNIQUE (product_id, name),
    CONSTRAINT fk_product_spec_product FOREIGN KEY (product_id) REFERENCES product (id)
);

CREATE TABLE product_spec_flower (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    spec_id BIGINT NOT NULL,
    material_id BIGINT NOT NULL,
    quantity INT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_product_spec_flower UNIQUE (spec_id, material_id),
    CONSTRAINT fk_psf_spec FOREIGN KEY (spec_id) REFERENCES product_spec (id),
    CONSTRAINT fk_psf_material FOREIGN KEY (material_id) REFERENCES flower_material (id)
);

CREATE TABLE inventory_record (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    product_id BIGINT NOT NULL,
    product_name VARCHAR(100) NOT NULL,
    change_type VARCHAR(30) NOT NULL,
    change_quantity INT NOT NULL,
    stock_before INT NOT NULL,
    stock_after INT NOT NULL,
    order_no VARCHAR(40),
    operator_id BIGINT,
    operator_name VARCHAR(50),
    remark VARCHAR(200),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_inventory_product FOREIGN KEY (product_id) REFERENCES product (id)
);

CREATE TABLE cart_item (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    spec_id BIGINT NOT NULL DEFAULT 0,
    wrap_id BIGINT NOT NULL DEFAULT 0,
    quantity INT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_cart_user_product UNIQUE (user_id, product_id, spec_id, wrap_id),
    CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES sys_user (id),
    CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES product (id)
);

CREATE TABLE user_favorite (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_favorite_user_product UNIQUE (user_id, product_id),
    CONSTRAINT fk_favorite_user FOREIGN KEY (user_id) REFERENCES sys_user (id),
    CONSTRAINT fk_favorite_product FOREIGN KEY (product_id) REFERENCES product (id)
);

CREATE TABLE customer_online_session (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    session_key VARCHAR(64) NOT NULL,
    started_at DATETIME NOT NULL,
    last_heartbeat_at DATETIME NOT NULL,
    ended_at DATETIME,
    duration_seconds BIGINT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_online_session_key UNIQUE (session_key),
    CONSTRAINT fk_online_session_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
);

CREATE TABLE customer_activity_event (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    session_key VARCHAR(64),
    event_type VARCHAR(30) NOT NULL,
    product_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_activity_event_user FOREIGN KEY (user_id) REFERENCES sys_user (id),
    CONSTRAINT fk_activity_event_product FOREIGN KEY (product_id) REFERENCES product (id)
);

CREATE TABLE coupon_festival (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    start_month INT NOT NULL,
    start_day INT NOT NULL,
    end_month INT NOT NULL,
    end_day INT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE coupon (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    threshold_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(10,2) NOT NULL,
    scope_type VARCHAR(20) NOT NULL DEFAULT 'ALL',
    validity_type VARCHAR(20) NOT NULL DEFAULT 'FIXED',
    festival_id BIGINT,
    registration_valid_days INT,
    valid_from DATETIME,
    valid_to DATETIME,
    status VARCHAR(20) NOT NULL DEFAULT 'ENABLED',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_coupon_festival FOREIGN KEY (festival_id) REFERENCES coupon_festival (id)
);

CREATE TABLE coupon_product (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    coupon_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_coupon_product UNIQUE (coupon_id, product_id),
    CONSTRAINT fk_coupon_product_coupon FOREIGN KEY (coupon_id) REFERENCES coupon (id),
    CONSTRAINT fk_coupon_product_product FOREIGN KEY (product_id) REFERENCES product (id)
);

CREATE TABLE shop_order (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_no VARCHAR(40) NOT NULL,
    user_id BIGINT NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    pay_amount DECIMAL(10,2) NOT NULL,
    coupon_name VARCHAR(100),
    user_coupon_id BIGINT,
    status VARCHAR(30) NOT NULL,
    receiver_name VARCHAR(50) NOT NULL,
    receiver_phone VARCHAR(20) NOT NULL,
    receiver_address VARCHAR(255) NOT NULL,
    receiver_longitude DECIMAL(10,7),
    receiver_latitude DECIMAL(10,7),
    store_id BIGINT,
    store_name VARCHAR(60),
    store_address VARCHAR(200),
    store_longitude DECIMAL(10,7),
    store_latitude DECIMAL(10,7),
    delivery_type VARCHAR(20) NOT NULL DEFAULT 'DELIVERY',
    delivery_distance_km DECIMAL(6,2),
    tracking_no VARCHAR(50),
    remark VARCHAR(255),
    greeting_card VARCHAR(100),
    delivery_at DATETIME,
    cancel_reason VARCHAR(200),
    after_sale_reason VARCHAR(500),
    payment_expire_at DATETIME,
    paid_at DATETIME,
    completed_at DATETIME,
    version INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME,
    CONSTRAINT uk_order_no UNIQUE (order_no),
    CONSTRAINT fk_order_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
);

CREATE TABLE user_coupon (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    coupon_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    name VARCHAR(100) NOT NULL,
    threshold_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(10,2) NOT NULL,
    scope_type VARCHAR(20) NOT NULL DEFAULT 'ALL',
    valid_from DATETIME,
    valid_to DATETIME,
    claim_expire_at DATETIME,
    claimed_at DATETIME,
    source_type VARCHAR(20),
    distribution_id BIGINT,
    issue_seq INT NOT NULL DEFAULT 1,
    status VARCHAR(20) NOT NULL DEFAULT 'UNUSED',
    source_order_id BIGINT,
    issued_by BIGINT,
    used_order_id BIGINT,
    used_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_user_coupon_source UNIQUE (user_id, source_order_id, coupon_id, issue_seq),
    CONSTRAINT uk_user_coupon_distribution UNIQUE (distribution_id, user_id, issue_seq),
    CONSTRAINT fk_user_coupon_coupon FOREIGN KEY (coupon_id) REFERENCES coupon (id),
    CONSTRAINT fk_user_coupon_user FOREIGN KEY (user_id) REFERENCES sys_user (id),
    CONSTRAINT fk_user_coupon_source_order FOREIGN KEY (source_order_id) REFERENCES shop_order (id),
    CONSTRAINT fk_user_coupon_issued_by FOREIGN KEY (issued_by) REFERENCES sys_user (id),
    CONSTRAINT fk_user_coupon_used_order FOREIGN KEY (used_order_id) REFERENCES shop_order (id)
);

CREATE TABLE user_coupon_product (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_coupon_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_user_coupon_product UNIQUE (user_coupon_id, product_id),
    CONSTRAINT fk_user_coupon_product_coupon FOREIGN KEY (user_coupon_id) REFERENCES user_coupon (id),
    CONSTRAINT fk_user_coupon_product_product FOREIGN KEY (product_id) REFERENCES product (id)
);

CREATE TABLE coupon_distribution (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    coupon_id BIGINT NOT NULL,
    title VARCHAR(100) NOT NULL,
    audience_type VARCHAR(20) NOT NULL DEFAULT 'ALL',
    claim_expire_minutes INT NOT NULL DEFAULT 60,
    quantity INT NOT NULL DEFAULT 1,
    remark VARCHAR(200),
    created_by BIGINT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_coupon_distribution_coupon FOREIGN KEY (coupon_id) REFERENCES coupon (id),
    CONSTRAINT fk_coupon_distribution_creator FOREIGN KEY (created_by) REFERENCES sys_user (id)
);

CREATE TABLE coupon_distribution_user (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    distribution_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_coupon_distribution_user UNIQUE (distribution_id, user_id),
    CONSTRAINT fk_coupon_distribution_user_distribution FOREIGN KEY (distribution_id) REFERENCES coupon_distribution (id),
    CONSTRAINT fk_coupon_distribution_user_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
);

CREATE TABLE order_item (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    product_name VARCHAR(100) NOT NULL,
    product_image VARCHAR(500),
    category VARCHAR(30),
    spec_id BIGINT NOT NULL DEFAULT 0,
    spec_name VARCHAR(60),
    wrap_id BIGINT NOT NULL DEFAULT 0,
    wrap_name VARCHAR(60),
    flower_summary VARCHAR(500),
    gift_accessories VARCHAR(200),
    unit_price DECIMAL(10,2) NOT NULL,
    quantity INT NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    reviewed TINYINT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_order_item_order FOREIGN KEY (order_id) REFERENCES shop_order (id),
    CONSTRAINT fk_order_item_product FOREIGN KEY (product_id) REFERENCES product (id)
);

CREATE TABLE payment_record (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    payment_no VARCHAR(40) NOT NULL,
    order_id BIGINT NOT NULL,
    order_no VARCHAR(40) NOT NULL,
    user_id BIGINT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    channel VARCHAR(20) NOT NULL DEFAULT 'MOCK',
    status VARCHAR(20) NOT NULL,
    paid_at DATETIME,
    callback_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_payment_no UNIQUE (payment_no),
    CONSTRAINT fk_payment_order FOREIGN KEY (order_id) REFERENCES shop_order (id),
    CONSTRAINT fk_payment_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
);

CREATE TABLE fulfillment_record (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL,
    order_no VARCHAR(40) NOT NULL,
    node VARCHAR(20) NOT NULL,
    operator_id BIGINT,
    operator_name VARCHAR(50),
    remark VARCHAR(200),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_fulfillment_order_node UNIQUE (order_id, node),
    CONSTRAINT fk_fulfillment_order FOREIGN KEY (order_id) REFERENCES shop_order (id)
);

CREATE TABLE review (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL,
    order_item_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    rating TINYINT NOT NULL,
    content VARCHAR(500),
    reply VARCHAR(500),
    reply_read_at DATETIME,
    status VARCHAR(20) NOT NULL DEFAULT 'VISIBLE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_review_order_item UNIQUE (order_item_id),
    CONSTRAINT fk_review_order FOREIGN KEY (order_id) REFERENCES shop_order (id),
    CONSTRAINT fk_review_order_item FOREIGN KEY (order_item_id) REFERENCES order_item (id),
    CONSTRAINT fk_review_user FOREIGN KEY (user_id) REFERENCES sys_user (id),
    CONSTRAINT fk_review_product FOREIGN KEY (product_id) REFERENCES product (id)
);

CREATE TABLE review_image (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    review_id BIGINT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_review_image_review FOREIGN KEY (review_id) REFERENCES review (id)
);

CREATE TABLE recommendation_scene_weight (
    scene VARCHAR(30) PRIMARY KEY,
    content_weight DECIMAL(4,3) NOT NULL DEFAULT 0.400,
    popularity_weight DECIMAL(4,3) NOT NULL DEFAULT 0.200,
    festival_weight DECIMAL(4,3) NOT NULL DEFAULT 0.250,
    rating_weight DECIMAL(4,3) NOT NULL DEFAULT 0.150,
    enabled TINYINT NOT NULL DEFAULT 1,
    updated_by BIGINT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_recommendation_scene_weight_sum CHECK (
        ABS(content_weight + popularity_weight + festival_weight + rating_weight - 1.000) <= 0.001
    )
);

CREATE TABLE recommendation_weight (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    content_weight DECIMAL(4,3) NOT NULL DEFAULT 0.400,
    popularity_weight DECIMAL(4,3) NOT NULL DEFAULT 0.200,
    festival_weight DECIMAL(4,3) NOT NULL DEFAULT 0.250,
    rating_weight DECIMAL(4,3) NOT NULL DEFAULT 0.150,
    updated_by BIGINT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_recommendation_weight_sum CHECK (
        ABS(content_weight + popularity_weight + festival_weight + rating_weight - 1.000) <= 0.001
    )
);

CREATE TABLE recommendation_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT,
    scene VARCHAR(30),
    festival VARCHAR(20),
    season VARCHAR(20),
    cold_start TINYINT NOT NULL DEFAULT 0,
    weights_json VARCHAR(500),
    product_ids VARCHAR(1000),
    detail_json TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rec_log_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
);

CREATE TABLE recommendation_advice_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    scene VARCHAR(30) NOT NULL,
    days INT NOT NULL DEFAULT 30,
    window_start DATE,
    window_end DATE,
    current_weights_json VARCHAR(500),
    suggested_weights_json VARCHAR(500),
    signals_json TEXT,
    reason VARCHAR(500),
    confidence DECIMAL(4,3),
    guardrails_json TEXT,
    evidence_json TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
    degraded TINYINT NOT NULL DEFAULT 0,
    fallback_reason VARCHAR(255),
    created_by BIGINT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    applied TINYINT NOT NULL DEFAULT 0,
    applied_at DATETIME,
    applied_by BIGINT,
    CONSTRAINT fk_rec_advice_creator FOREIGN KEY (created_by) REFERENCES sys_user (id)
);

CREATE TABLE operation_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT,
    username VARCHAR(30),
    module VARCHAR(30) NOT NULL,
    operation VARCHAR(50) NOT NULL,
    method VARCHAR(150),
    request_uri VARCHAR(200),
    request_method VARCHAR(10),
    request_params TEXT,
    success TINYINT NOT NULL DEFAULT 1,
    error_message VARCHAR(500),
    ip VARCHAR(64),
    duration_ms BIGINT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE announcement (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(120) NOT NULL,
    summary VARCHAR(255),
    content VARCHAR(2000),
    category VARCHAR(20) NOT NULL DEFAULT 'store',
    pinned TINYINT NOT NULL DEFAULT 0,
    hot TINYINT NOT NULL DEFAULT 0,
    enabled TINYINT NOT NULL DEFAULT 1,
    view_count INT NOT NULL DEFAULT 0,
    published_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by BIGINT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE appearance_setting (
    id BIGINT PRIMARY KEY,
    auth_background_image VARCHAR(500),
    background_type VARCHAR(20),
    background_opacity DOUBLE DEFAULT 0.78,
    background_blur INT DEFAULT 0,
    component_opacity DOUBLE DEFAULT 1,
    auth_palette VARCHAR(32) DEFAULT 'default',
    auth_accent VARCHAR(32) DEFAULT 'sky',
    auth_custom_accent VARCHAR(16) DEFAULT '#38bdf8',
    auth_font_family VARCHAR(20) DEFAULT 'default',
    auth_font_size DOUBLE DEFAULT 14,
    auth_show_mascot TINYINT DEFAULT 1,
    auth_show_back_to_top TINYINT DEFAULT 1,
    updated_by BIGINT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE tag_option (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tag_type VARCHAR(20) NOT NULL,
    name VARCHAR(30) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    home_visible TINYINT NOT NULL DEFAULT 1,
    home_sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_tag_type_name UNIQUE (tag_type, name)
);

CREATE TABLE tag_type_setting (
    tag_type VARCHAR(20) PRIMARY KEY,
    max_select_count INT NOT NULL DEFAULT 8,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE metric_config (
    id TINYINT PRIMARY KEY,
    price_mid_threshold DECIMAL(10,2) NOT NULL DEFAULT 100.00,
    price_high_threshold DECIMAL(10,2) NOT NULL DEFAULT 300.00,
    stock_low_threshold INT NOT NULL DEFAULT 10,
    stock_high_threshold INT NOT NULL DEFAULT 50,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE order_setting (
    id TINYINT PRIMARY KEY,
    payment_timeout_minutes INT NOT NULL DEFAULT 30,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE retention_setting (
    id TINYINT PRIMARY KEY,
    cleanup_cron VARCHAR(64) NOT NULL DEFAULT '0 30 3 * * *',
    auto_cleanup_enabled TINYINT NOT NULL DEFAULT 1,
    auto_tables VARCHAR(255) NOT NULL DEFAULT 'OPERATION_LOG,AI_CALL_LOG,RECOMMENDATION_LOG,CUSTOMER_ACTIVITY_EVENT',
    operation_log_days INT NOT NULL DEFAULT 180,
    staff_menu_operation_log_days INT NOT NULL DEFAULT 180,
    ai_call_log_days INT NOT NULL DEFAULT 180,
    recommendation_log_days INT NOT NULL DEFAULT 90,
    customer_activity_days INT NOT NULL DEFAULT 90,
    customer_online_session_days INT NOT NULL DEFAULT 30,
    coupon_distribution_days INT NOT NULL DEFAULT 180,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE user_theme_preference (
    user_id BIGINT PRIMARY KEY,
    mode VARCHAR(20) NOT NULL DEFAULT 'system',
    palette VARCHAR(40) NOT NULL DEFAULT 'default',
    accent VARCHAR(20) NOT NULL DEFAULT 'sky',
    custom_accent VARCHAR(20) NOT NULL DEFAULT '#38bdf8',
    font_family VARCHAR(20) NOT NULL DEFAULT 'default',
    font_size DOUBLE NOT NULL DEFAULT 14,
    radius VARCHAR(20) NOT NULL DEFAULT 'default',
    density VARCHAR(20) NOT NULL DEFAULT 'comfortable',
    sidebar_style VARCHAR(20) NOT NULL DEFAULT 'follow',
    scale DOUBLE NOT NULL DEFAULT 1,
    reduce_motion TINYINT NOT NULL DEFAULT 0,
    high_contrast TINYINT NOT NULL DEFAULT 0,
    background VARCHAR(20) NOT NULL DEFAULT 'solid',
    background_image VARCHAR(500),
    background_opacity DOUBLE NOT NULL DEFAULT 0.82,
    background_blur INT NOT NULL DEFAULT 0,
    component_opacity DOUBLE NOT NULL DEFAULT 1,
    sidebar_pinned TINYINT NOT NULL DEFAULT 0,
    sidebar_locked TINYINT NOT NULL DEFAULT 0,
    map_snap_to_landmark TINYINT NOT NULL DEFAULT 0,
    map_show_delivery_radius TINYINT NOT NULL DEFAULT 1,
    topbar_visible TINYINT NOT NULL DEFAULT 1,
    nav_layout VARCHAR(20) NOT NULL DEFAULT 'sidebar',
    mascot_model VARCHAR(20) NOT NULL DEFAULT 'Diana',
    mascot_collapsed TINYINT NOT NULL DEFAULT 0,
    coupon_admin_overview_chart TINYINT NOT NULL DEFAULT 1,
    coupon_admin_visual_stats TINYINT NOT NULL DEFAULT 1,
    coupon_staff_overview TINYINT NOT NULL DEFAULT 0,
    coupon_staff_card_chart TINYINT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_theme_pref_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
);

CREATE TABLE ai_call_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    request_id VARCHAR(64) NOT NULL,
    user_id BIGINT,
    user_role VARCHAR(20),
    scene VARCHAR(30) NOT NULL,
    model VARCHAR(80),
    status VARCHAR(20) NOT NULL,
    degraded TINYINT NOT NULL DEFAULT 0,
    degraded_stage VARCHAR(60),
    fallback_reason VARCHAR(255),
    latency_ms INT NOT NULL DEFAULT 0,
    first_token_ms INT,
    prompt_tokens INT NOT NULL DEFAULT 0,
    completion_tokens INT NOT NULL DEFAULT 0,
    total_tokens INT NOT NULL DEFAULT 0,
    llm_calls INT NOT NULL DEFAULT 0,
    embedding_calls INT NOT NULL DEFAULT 0,
    rerank_calls INT NOT NULL DEFAULT 0,
    estimated_cost DECIMAL(12,6) NOT NULL DEFAULT 0,
    request_chars INT NOT NULL DEFAULT 0,
    response_chars INT NOT NULL DEFAULT 0,
    session_id VARCHAR(64),
    error_code INT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ai_chat_conversation (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT,
    session_key VARCHAR(64),
    scene VARCHAR(20) NOT NULL DEFAULT 'FLORIST',
    title VARCHAR(120) NOT NULL DEFAULT '新的对话',
    pinned TINYINT NOT NULL DEFAULT 0,
    pinned_at TIMESTAMP,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_message_at TIMESTAMP
);

CREATE TABLE ai_chat_message (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    conversation_id BIGINT NOT NULL,
    role VARCHAR(16) NOT NULL,
    content CLOB NOT NULL,
    products_json CLOB,
    citations_json CLOB,
    usage_json CLOB,
    suggested_questions CLOB,
    product_draft_json CLOB,
    model VARCHAR(80),
    degraded TINYINT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'COMPLETE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ai_prompt_tag (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    assistant_scope VARCHAR(20) NOT NULL DEFAULT 'MALL',
    category VARCHAR(20) NOT NULL,
    word VARCHAR(40) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_ai_prompt_tag_scope_category_word UNIQUE (assistant_scope, category, word)
);

CREATE TABLE ai_knowledge_document (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(120) NOT NULL,
    category VARCHAR(30) NOT NULL,
    assistant_scopes VARCHAR(80) NOT NULL DEFAULT 'MALL,FULFILLMENT,MANAGEMENT',
    content TEXT NOT NULL,
    source VARCHAR(200),
    enabled TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE customer_service_conversation (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    last_message_preview VARCHAR(140),
    last_message_at TIMESTAMP,
    last_sender_role VARCHAR(16),
    customer_unread INT NOT NULL DEFAULT 0,
    staff_unread INT NOT NULL DEFAULT 0,
    locked_by BIGINT,
    locked_by_name VARCHAR(60),
    locked_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_cs_conv_user UNIQUE (user_id)
);

CREATE TABLE customer_service_message (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    conversation_id BIGINT NOT NULL,
    sender_id BIGINT NOT NULL,
    sender_role VARCHAR(16) NOT NULL,
    sender_name VARCHAR(60) NOT NULL,
    message_type VARCHAR(20) NOT NULL DEFAULT 'TEXT',
    content CLOB NOT NULL,
    image_url VARCHAR(500),
    context_json CLOB,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE staff_user_menu_config (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    menu_key VARCHAR(64) NOT NULL,
    enabled TINYINT NOT NULL DEFAULT 1,
    scope VARCHAR(16) NOT NULL DEFAULT 'MAINTAIN',
    updated_by BIGINT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_staff_user_menu UNIQUE (user_id, menu_key),
    CONSTRAINT fk_staff_user_menu_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
);

CREATE TABLE staff_menu_template (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(30) NOT NULL,
    description VARCHAR(200) NOT NULL DEFAULT '',
    icon VARCHAR(30) NOT NULL DEFAULT 'shield',
    tone VARCHAR(20) NOT NULL DEFAULT 'sage',
    menus_json TEXT NOT NULL,
    created_by BIGINT,
    updated_by BIGINT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_staff_menu_template_name UNIQUE (name),
    CONSTRAINT fk_staff_menu_template_created_by FOREIGN KEY (created_by) REFERENCES sys_user (id),
    CONSTRAINT fk_staff_menu_template_updated_by FOREIGN KEY (updated_by) REFERENCES sys_user (id)
);

CREATE TABLE user_feedback (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    username VARCHAR(50) NOT NULL,
    nickname VARCHAR(60),
    role VARCHAR(20) NOT NULL,
    content VARCHAR(1000) NOT NULL,
    contact VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    handled_by BIGINT,
    handled_by_name VARCHAR(60),
    handled_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_feedback_status_created ON user_feedback (status, created_at);
CREATE INDEX idx_feedback_user_created ON user_feedback (user_id, created_at);
