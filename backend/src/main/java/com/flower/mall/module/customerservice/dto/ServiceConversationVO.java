package com.flower.mall.module.customerservice.dto;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class ServiceConversationVO {

    private Long id;
    private Long userId;
    private String userNickname;
    private String userUsername;
    private String userPhone;
    private String userAvatarUrl;
    private String lastMessagePreview;
    private LocalDateTime lastMessageAt;
    private String lastSenderRole;
    private Integer customerUnread;
    private Integer staffUnread;
    private boolean locked;
    private boolean lockedByMe;
    private String lockedByName;
    private LocalDateTime lockedAt;
    private LocalDateTime createdAt;
}
