package com.flower.mall.module.announcement.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class AnnouncementRequest {

    @Size(max = 500, message = "公告内容不能超过500字")
    private String content;

    private Boolean enabled;
}
