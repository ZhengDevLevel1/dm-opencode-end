package com.flower.mall.module.coupon.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("user_coupon_product")
public class UserCouponProduct {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userCouponId;

    private Long productId;
}
