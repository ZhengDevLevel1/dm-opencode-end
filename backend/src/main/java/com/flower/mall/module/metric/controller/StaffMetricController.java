package com.flower.mall.module.metric.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.menu.enums.StaffMenuKey;
import com.flower.mall.module.menu.security.RequireStaffMenu;
import com.flower.mall.module.metric.dto.MetricConfigRequest;
import com.flower.mall.module.metric.dto.MetricConfigVO;
import com.flower.mall.module.metric.dto.MetricDistributionVO;
import com.flower.mall.module.metric.service.MetricConfigService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "店员-指标配置")
@RestController
@RequestMapping("/api/staff/metrics")
@RequireStaffMenu(StaffMenuKey.METRICS)
@RequiredArgsConstructor
public class StaffMetricController {

    private final MetricConfigService metricConfigService;

    @Operation(summary = "获取价格带与库存指标")
    @GetMapping
    public ApiResponse<MetricConfigVO> get() {
        return ApiResponse.ok(metricConfigService.get());
    }

    @Operation(summary = "统计当前指标下的商品数量")
    @GetMapping("/distribution")
    public ApiResponse<MetricDistributionVO> distribution() {
        return ApiResponse.ok(metricConfigService.distribution());
    }

    @Operation(summary = "保存价格带与库存指标")
    @PutMapping
    public ApiResponse<MetricConfigVO> update(@Valid @RequestBody MetricConfigRequest request) {
        return ApiResponse.ok(metricConfigService.update(request));
    }
}
