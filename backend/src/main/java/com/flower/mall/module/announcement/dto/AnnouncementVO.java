package com.flower.mall.module.announcement.dto;

import com.flower.mall.module.announcement.entity.Announcement;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class AnnouncementVO {

    private String content;
    private boolean enabled;
    private LocalDateTime updatedAt;

    public static AnnouncementVO from(Announcement announcement) {
        return AnnouncementVO.builder()
                .content(announcement.getContent())
                .enabled(Boolean.TRUE.equals(announcement.getEnabled()))
                .updatedAt(announcement.getUpdatedAt())
                .build();
    }
}
