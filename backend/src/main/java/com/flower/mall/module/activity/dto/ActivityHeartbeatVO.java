package com.flower.mall.module.activity.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class ActivityHeartbeatVO {

    private String sessionKey;
    private LocalDateTime startedAt;
    private long onlineSeconds;
    private boolean online;
}
