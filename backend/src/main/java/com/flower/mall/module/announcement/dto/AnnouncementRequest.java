package com.flower.mall.module.announcement.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class AnnouncementRequest {

    @NotBlank(message = "公告标题不能为空")
    @Size(max = 120, message = "公告标题不能超过120字")
    private String title;

    @Size(max = 255, message = "公告摘要不能超过255字")
    private String summary;

    @NotBlank(message = "公告正文不能为空")
    @Size(max = 2000, message = "公告正文不能超过2000字")
    private String content;

    @NotBlank(message = "公告分类不能为空")
    @Pattern(regexp = "activity|new|delivery|store|holiday", message = "公告分类不合法")
    private String category;

    private Boolean pinned;

    private Boolean hot;

    private Boolean enabled;

    private LocalDateTime publishedAt;
}
