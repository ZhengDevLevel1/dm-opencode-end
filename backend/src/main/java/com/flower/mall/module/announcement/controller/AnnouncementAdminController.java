package com.flower.mall.module.announcement.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.announcement.dto.AnnouncementRequest;
import com.flower.mall.module.announcement.dto.AnnouncementVO;
import com.flower.mall.module.announcement.service.AnnouncementService;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "管理端-首页公告")
@RestController
@RequestMapping("/api/admin/announcement")
@RequiredArgsConstructor
public class AnnouncementAdminController {

    private final AnnouncementService announcementService;

    @Operation(summary = "获取首页公告设置")
    @GetMapping
    public ApiResponse<AnnouncementVO> get() {
        return ApiResponse.ok(announcementService.get());
    }

    @Operation(summary = "更新首页公告设置")
    @PutMapping
    @OperationLogRecord(module = "首页公告", operation = "更新首页公告")
    public ApiResponse<AnnouncementVO> update(@Valid @RequestBody AnnouncementRequest request) {
        return ApiResponse.ok(announcementService.update(request));
    }
}
