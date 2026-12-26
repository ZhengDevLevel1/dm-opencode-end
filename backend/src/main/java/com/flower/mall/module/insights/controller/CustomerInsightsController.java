package com.flower.mall.module.insights.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.module.insights.dto.CustomerInsightDetailVO;
import com.flower.mall.module.insights.dto.CustomerInsightVO;
import com.flower.mall.module.insights.dto.InsightsOverviewVO;
import com.flower.mall.module.insights.service.CustomerInsightsService;
import com.flower.mall.module.menu.enums.StaffMenuKey;
import com.flower.mall.module.menu.security.RequireStaffMenu;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@Tag(name = "店员-客户洞察")
@RestController
@RequestMapping("/api/staff/insights")
@RequireStaffMenu(StaffMenuKey.INSIGHTS)
@RequiredArgsConstructor
public class CustomerInsightsController {

    private final CustomerInsightsService customerInsightsService;

    @Operation(summary = "查询客户洞察概览")
    @GetMapping
    public ApiResponse<InsightsOverviewVO> overview(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ApiResponse.ok(customerInsightsService.overview(start, end));
    }

    @Operation(summary = "查询客户活跃列表")
    @GetMapping("/customers")
    public ApiResponse<PageResult<CustomerInsightVO>> customers(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "false") boolean onlineOnly,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(customerInsightsService.customers(
                start, end, keyword, onlineOnly, page, size));
    }

    @Operation(summary = "查询客户洞察详情")
    @GetMapping("/customers/{userId}")
    public ApiResponse<CustomerInsightDetailVO> customer(
            @PathVariable Long userId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ApiResponse.ok(customerInsightsService.customer(userId, start, end));
    }
}
