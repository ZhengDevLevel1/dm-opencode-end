package com.flower.mall.module.insights.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class CustomerInsightVO {

    private Long userId;
    private String username;
    private String nickname;
    private String phone;
    private String avatarUrl;
    private String status;
    private boolean online;
    private long onlineMinutes;
    private LocalDateTime lastActiveAt;
    private long viewCount;
    private long clickCount;
    private long favoriteCount;
    private long cartCount;
    private long reviewCount;
}
