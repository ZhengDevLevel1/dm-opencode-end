package com.flower.mall.module.order.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@TableName("shop_order")
public class Order {

    @TableId(type = IdType.AUTO)
    private Long id;

    private String orderNo;

    private Long userId;

    private BigDecimal totalAmount;

    private BigDecimal discountAmount;

    private BigDecimal payAmount;

    private String couponName;

    private Long userCouponId;

    private String status;

    private String receiverName;

    private String receiverPhone;

    private String receiverAddress;

    private BigDecimal receiverLongitude;

    private BigDecimal receiverLatitude;

    private Long storeId;

    private String storeName;

    private String storeAddress;

    private BigDecimal storeLongitude;

    private BigDecimal storeLatitude;

    private String deliveryType;

    private BigDecimal deliveryDistanceKm;

    private String trackingNo;

    private String remark;

    private String greetingCard;

    private LocalDateTime deliveryAt;

    private String cancelReason;

    private String afterSaleReason;

    private LocalDateTime paymentExpireAt;

    private LocalDateTime paidAt;

    private LocalDateTime completedAt;

    @Version
    private Integer version;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;

    @TableLogic(value = "null", delval = "now()")
    private LocalDateTime deletedAt;
}
