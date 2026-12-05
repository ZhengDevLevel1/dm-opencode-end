package com.flower.mall.module.customerservice.dto;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class ServiceMessageVO {

    private Long id;
    private Long conversationId;
    private String senderRole;
    private String senderName;
    private String messageType;
    private String content;
    private String imageUrl;
    private JsonNode context;
    private LocalDateTime createdAt;
}
