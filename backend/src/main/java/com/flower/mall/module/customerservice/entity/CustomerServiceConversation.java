package com.flower.mall.module.customerservice.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("customer_service_conversation")
public class CustomerServiceConversation {

    @TableId(type = IdType.AUTO)
    private Long id;
    private Long userId;
    private String lastMessagePreview;
    private LocalDateTime lastMessageAt;
    private String lastSenderRole;
    private Integer customerUnread;
    private Integer staffUnread;
    private Long lockedBy;
    private String lockedByName;
    private LocalDateTime lockedAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
