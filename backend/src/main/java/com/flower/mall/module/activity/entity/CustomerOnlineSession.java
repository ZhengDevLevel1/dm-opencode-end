package com.flower.mall.module.activity.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("customer_online_session")
public class CustomerOnlineSession {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;

    private String sessionKey;

    private LocalDateTime startedAt;

    private LocalDateTime lastHeartbeatAt;

    private LocalDateTime endedAt;

    private Long durationSeconds;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;
}
