package com.flower.mall.common.exception;

import lombok.Getter;

@Getter
public enum ErrorCode {

    BAD_REQUEST(400, 400, "请求参数错误"),
    UNAUTHORIZED(401, 401, "未登录或登录已过期"),
    FORBIDDEN(403, 403, "没有访问权限"),
    NOT_FOUND(404, 404, "资源不存在"),
    CONFLICT(409, 409, "请求与当前资源状态冲突"),
    INTERNAL_ERROR(500, 500, "服务器内部错误"),

    USERNAME_EXISTS(1001, 409, "用户名已存在"),
    USER_NOT_FOUND(1002, 404, "用户不存在"),
    LOGIN_FAILED(1003, 401, "用户名或密码错误"),
    USER_DISABLED(1004, 403, "账号已被禁用"),
    PASSWORD_INCORRECT(1005, 400, "原密码不正确"),
    EMAIL_CODE_INVALID(1006, 400, "验证码错误或已过期"),
    EMAIL_CODE_TOO_FREQUENT(1007, 429, "验证码发送过于频繁，请稍后再试"),
    EMAIL_NOT_REGISTERED(1008, 404, "该邮箱尚未注册"),
    EMAIL_ALREADY_REGISTERED(1009, 409, "该邮箱已被注册"),
    MAIL_SEND_FAILED(1010, 500, "验证码邮件发送失败，请稍后重试"),

    PRODUCT_NOT_FOUND(2001, 404, "商品不存在"),
    PRODUCT_OFF_SHELF(2002, 409, "商品已下架"),
    STOCK_INSUFFICIENT(2003, 409, "商品库存不足"),
    PRODUCT_STATUS_INVALID(2004, 400, "商品状态不合法"),

    CART_ITEM_NOT_FOUND(3001, 404, "购物车商品不存在"),
    CART_EMPTY(3002, 400, "购物车为空，无法创建订单"),
    CART_QUANTITY_INVALID(3003, 400, "商品数量必须大于0"),

    ORDER_NOT_FOUND(4001, 404, "订单不存在"),
    ORDER_STATE_INVALID(4002, 409, "订单状态不允许该操作"),
    ORDER_ACCESS_DENIED(4003, 403, "无权操作该订单"),
    ORDER_ITEM_NOT_FOUND(4004, 404, "订单明细不存在"),
    ORDER_PAYMENT_EXPIRED(4005, 409, "订单已超过支付时限，已自动取消"),

    PAYMENT_NOT_FOUND(5001, 404, "支付记录不存在"),
    PAYMENT_STATE_INVALID(5002, 409, "支付状态不允许该操作"),
    PAYMENT_DUPLICATE(5003, 409, "订单已支付，请勿重复支付"),

    FULFILLMENT_STATE_INVALID(5501, 409, "履约状态不允许该操作"),
    FULFILLMENT_NODE_INVALID(5502, 409, "履约节点顺序不正确"),
    TRACKING_NO_REQUIRED(5503, 400, "快递订单需填写快递单号"),

    REVIEW_DUPLICATE(6001, 409, "该订单商品已评价"),
    REVIEW_NOT_ALLOWED(6002, 403, "当前订单状态不允许评价"),
    REVIEW_NOT_FOUND(6003, 404, "评价不存在"),

    WEIGHT_INVALID(7001, 400, "推荐权重不合法，四项权重之和必须为1"),
    RECOMMENDATION_EMPTY(7002, 200, "暂无可推荐商品"),
    RECOMMENDATION_SEED_REQUIRED(7003, 400, "商品详情推荐需要提供商品ID"),

    FILE_UPLOAD_DISABLED(8001, 503, "图片上传服务未启用"),
    FILE_TYPE_INVALID(8002, 400, "仅支持 JPG、PNG、WEBP、GIF 格式的图片"),
    FILE_TOO_LARGE(8003, 400, "图片大小不能超过5MB"),
    FILE_UPLOAD_FAILED(8004, 500, "图片上传失败，请检查 MinIO 配置"),
    FILE_CATEGORY_INVALID(8005, 400, "图片分类不合法"),

    ADDRESS_NOT_FOUND(9001, 404, "地址不存在"),
    ADDRESS_LIMIT_EXCEEDED(9002, 409, "地址簿最多保存10个地址"),

    STORE_NOT_FOUND(9101, 404, "店铺不存在"),
    STORE_DISABLED(9102, 409, "店铺已停用"),
    STORE_UNAVAILABLE(9103, 409, "暂无可用的配送门店"),

    SERVICE_CONVERSATION_NOT_FOUND(9201, 404, "客服会话不存在"),
    SERVICE_CONVERSATION_LOCKED(9202, 409, "该客户正在由其他客服接待"),
    SERVICE_CONVERSATION_LOCK_LOST(9203, 409, "客服接待已失效，请重新进入会话"),

    MAP_ANNOTATION_NOT_FOUND(9301, 404, "地图标注不存在"),

    COUPON_NOT_FOUND(9401, 404, "优惠券不存在"),
    COUPON_DISABLED(9402, 409, "优惠券已停用"),
    USER_COUPON_NOT_FOUND(9403, 404, "用户优惠券不存在"),
    USER_COUPON_UNAVAILABLE(9404, 409, "优惠券不可用或已过期"),
    COUPON_THRESHOLD_NOT_MET(9405, 409, "未达到优惠券使用门槛"),
    COUPON_SCOPE_EMPTY(9406, 400, "优惠券商品范围不能为空"),
    COUPON_ALREADY_ISSUED(9407, 409, "该订单已发放过此优惠券"),
    COUPON_DISTRIBUTION_NOT_FOUND(9408, 404, "优惠券发放记录不存在"),
    COUPON_CLAIM_EXPIRED(9409, 409, "优惠券领取已过期"),
    COUPON_ALREADY_CLAIMED(9410, 409, "优惠券已领取"),
    COUPON_DISTRIBUTION_USER_EMPTY(9411, 400, "请选择发放用户"),
    COUPON_NOT_CLAIMABLE(9412, 409, "优惠券暂不可领取"),
    COUPON_STOCK_EXHAUSTED(9413, 409, "优惠券已领完"),

    ACTIVITY_EVENT_INVALID(9501, 400, "行为事件类型不合法"),

    STAFF_MENU_DISABLED(9601, 403, "该功能已由管理员关闭"),
    STAFF_MENU_ACTION_DENIED(9602, 403, "当前操作范围不允许该操作"),
    STAFF_MENU_TEMPLATE_NOT_FOUND(9603, 404, "角色模板不存在"),
    STAFF_MENU_TEMPLATE_NAME_DUPLICATED(9604, 409, "角色模板名称已存在"),

    AI_UNAVAILABLE(10001, 503, "AI 服务暂不可用"),
    AI_RATE_LIMITED(10002, 429, "AI 请求过于频繁，请稍后再试"),
    AI_BUDGET_EXCEEDED(10003, 429, "AI 今日预算已用完"),
    AI_INVALID_RESPONSE(10004, 502, "AI 服务返回异常"),
    AI_DISABLED(10005, 503, "AI 服务未启用"),
    AI_SESSION_INVALID(10006, 401, "匿名会话无效或已过期，请重新获取"),

    EXPORT_TOO_LARGE(9701, 400, "导出数据超过上限，请缩小筛选范围"),
    RETENTION_RUNNING(9702, 409, "数据维护任务正在执行，请稍后重试"),
    RETENTION_TABLE_INVALID(9703, 400, "不支持清理该数据表"),
    RETENTION_LIMIT_EXCEEDED(9704, 400, "单次清理条数超过上限，请缩小截止时间范围"),
    RETENTION_ARCHIVE_FAILED(9705, 500, "数据归档失败，未删除任何数据"),
    EXPORT_FAILED(9706, 500, "数据导出失败，请稍后重试"),
    RETENTION_CUTOFF_INVALID(9707, 400, "截止时间不能晚于当前时间"),
    RETENTION_SCHEDULE_INVALID(9708, 400, "自动清理周期表达式不合法"),
    RETENTION_DAYS_INVALID(9709, 400, "保留天数需在 1 到 3650 天之间"),
    FEEDBACK_NOT_FOUND(9710, 404, "反馈记录不存在"),
    FEEDBACK_STATUS_INVALID(9711, 400, "反馈状态不合法"),

    ANNOUNCEMENT_LIMIT_EXCEEDED(9801, 409, "最多只能展示 7 条公告，请先停用其他公告");

    private final int code;
    private final int status;
    private final String message;

    ErrorCode(int code, int status, String message) {
        this.code = code;
        this.status = status;
        this.message = message;
    }
}
