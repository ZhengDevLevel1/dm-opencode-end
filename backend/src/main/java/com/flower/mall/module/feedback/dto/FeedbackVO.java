package com.flower.mall.module.feedback.dto;

import com.flower.mall.module.feedback.entity.UserFeedback;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class FeedbackVO {

    private Long id;
    private Long userId;
    private String username;
    private String nickname;
    private String role;
    private String content;
    private String contact;
    private String status;
    private Long handledBy;
    private String handledByName;
    private LocalDateTime handledAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static FeedbackVO from(UserFeedback feedback) {
        return FeedbackVO.builder()
                .id(feedback.getId())
                .userId(feedback.getUserId())
                .username(feedback.getUsername())
                .nickname(feedback.getNickname())
                .role(feedback.getRole())
                .content(feedback.getContent())
                .contact(feedback.getContact())
                .status(feedback.getStatus())
                .handledBy(feedback.getHandledBy())
                .handledByName(feedback.getHandledByName())
                .handledAt(feedback.getHandledAt())
                .createdAt(feedback.getCreatedAt())
                .updatedAt(feedback.getUpdatedAt())
                .build();
    }
}
