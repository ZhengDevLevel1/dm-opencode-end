package com.flower.mall.module.stats.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.stats.dto.CategorySalesVO;
import com.flower.mall.module.stats.dto.OrderStatusVO;
import com.flower.mall.module.stats.dto.OverviewStatsVO;
import com.flower.mall.module.stats.dto.SalesTrendVO;
import com.flower.mall.module.stats.dto.StaffCompletionVO;
import com.flower.mall.module.stats.dto.TopProductVO;
import com.flower.mall.module.stats.service.StatsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@Tag(name = "管理员-经营分析")
@RestController
@RequestMapping("/api/admin/stats")
@RequiredArgsConstructor
public class StatsController {

    private final StatsService statsService;

    @Operation(summary = "查询经营总览")
    @GetMapping("/overview")
    public ApiResponse<OverviewStatsVO> overview(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ApiResponse.ok(statsService.overview(start, end));
    }

    @Operation(summary = "查询销售趋势")
    @GetMapping("/sales-trend")
    public ApiResponse<List<SalesTrendVO>> salesTrend(
            @RequestParam(defaultValue = "30") int days,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ApiResponse.ok(statsService.salesTrend(days, start, end));
    }

    @Operation(summary = "查询品类销售分布")
    @GetMapping("/category-sales")
    public ApiResponse<List<CategorySalesVO>> categorySales(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ApiResponse.ok(statsService.categorySales(start, end));
    }

    @Operation(summary = "查询订单状态分布")
    @GetMapping("/order-status")
    public ApiResponse<List<OrderStatusVO>> orderStatus(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ApiResponse.ok(statsService.orderStatusDistribution(start, end));
    }

    @Operation(summary = "查询热销商品排行")
    @GetMapping("/top-products")
    public ApiResponse<List<TopProductVO>> topProducts(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ApiResponse.ok(statsService.topProducts(start, end));
    }

    @Operation(summary = "查询员工完成订单统计")
    @GetMapping("/staff-completions")
    public ApiResponse<List<StaffCompletionVO>> staffCompletions(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ApiResponse.ok(statsService.staffCompletions(start, end));
    }
}
