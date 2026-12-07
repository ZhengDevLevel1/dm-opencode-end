package com.flower.mall.module.announcement.dto;

import com.flower.mall.module.announcement.entity.Announcement;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class AnnouncementVO {

    private Long id;
    private String title;
    private String summary;
    private String content;
    private String category;
    private boolean pinned;
    private boolean hot;
    private boolean enabled;
    private int views;
    private LocalDateTime publishedAt;
    private LocalDateTime updatedAt;

    public static AnnouncementVO from(Announcement announcement) {
        return AnnouncementVO.builder()
                .id(announcement.getId())
                .title(announcement.getTitle())
                .summary(announcement.getSummary())
                .content(announcement.getContent())
                .category(announcement.getCategory())
                .pinned(Boolean.TRUE.equals(announcement.getPinned()))
                .hot(Boolean.TRUE.equals(announcement.getHot()))
                .enabled(Boolean.TRUE.equals(announcement.getEnabled()))
                .views(announcement.getViewCount() == null ? 0 : announcement.getViewCount())
                .publishedAt(announcement.getPublishedAt())
                .updatedAt(announcement.getUpdatedAt())
                .build();
    }
}
