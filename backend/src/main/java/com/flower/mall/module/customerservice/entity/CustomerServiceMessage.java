package com.flower.mall.module.customerservice.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("customer_service_message")
public class CustomerServiceMessage {

    @TableId(type = IdType.AUTO)
    private Long id;
    private Long conversationId;
    private Long senderId;
    private String senderRole;
    private String senderName;
    private String messageType;
    private String content;
    private String imageUrl;
    private String contextJson;
    private LocalDateTime createdAt;
}
