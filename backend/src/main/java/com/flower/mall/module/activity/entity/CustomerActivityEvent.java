package com.flower.mall.module.activity.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("customer_activity_event")
public class CustomerActivityEvent {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;

    private String sessionKey;

    private String eventType;

    private Long productId;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;
}
