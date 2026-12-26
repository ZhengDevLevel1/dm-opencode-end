package com.flower.mall.module.announcement.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.announcement.dto.AnnouncementVO;
import com.flower.mall.module.announcement.service.AnnouncementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "公开-首页公告")
@RestController
@RequestMapping("/api/public/announcements")
@RequiredArgsConstructor
public class AnnouncementController {

    private final AnnouncementService announcementService;

    @Operation(summary = "查询首页公告列表")
    @GetMapping
    public ApiResponse<List<AnnouncementVO>> list() {
        return ApiResponse.ok(announcementService.listActive());
    }

    @Operation(summary = "记录公告浏览")
    @PostMapping("/{id}/view")
    public ApiResponse<Integer> view(@PathVariable Long id) {
        return ApiResponse.ok(announcementService.incrementView(id));
    }
}
