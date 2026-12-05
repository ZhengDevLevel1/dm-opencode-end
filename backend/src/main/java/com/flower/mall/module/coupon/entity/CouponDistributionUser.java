package com.flower.mall.module.coupon.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("coupon_distribution_user")
public class CouponDistributionUser {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long distributionId;

    private Long userId;

    private LocalDateTime createdAt;
}
