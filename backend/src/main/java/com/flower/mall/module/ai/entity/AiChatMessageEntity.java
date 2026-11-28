package com.flower.mall.module.ai.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("ai_chat_message")
public class AiChatMessageEntity {

    @TableId(type = IdType.AUTO)
    private Long id;
    private Long conversationId;
    private String role;
    private String content;
    private String productsJson;
    private String citationsJson;
    private String suggestedQuestions;
    private String productDraftJson;
    private String usageJson;
    private String model;
    private Boolean degraded;
    private String status;
    private LocalDateTime createdAt;
}
