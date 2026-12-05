package com.flower.mall.module.announcement.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.announcement.dto.AnnouncementVO;
import com.flower.mall.module.announcement.service.AnnouncementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "首页公告")
@RestController
@RequestMapping("/api/announcements")
@RequiredArgsConstructor
public class AnnouncementController {

    private final AnnouncementService announcementService;

    @Operation(summary = "获取首页公告")
    @GetMapping("/active")
    public ApiResponse<AnnouncementVO> active() {
        return ApiResponse.ok(announcementService.get());
    }
}
