package com.flower.mall.module.order.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import com.flower.mall.module.order.dto.OrderSettingRequest;
import com.flower.mall.module.order.dto.OrderSettingVO;
import com.flower.mall.module.order.service.OrderSettingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "订单设置")
@RestController
@RequestMapping("/api/admin/order-settings")
@RequiredArgsConstructor
public class AdminOrderSettingController {

    private final OrderSettingService orderSettingService;

    @Operation(summary = "获取订单支付限时")
    @GetMapping
    public ApiResponse<OrderSettingVO> get() {
        return ApiResponse.ok(orderSettingService.get());
    }

    @Operation(summary = "保存订单支付限时")
    @PutMapping
    @OperationLogRecord(module = "订单管理", operation = "编辑支付限时")
    public ApiResponse<OrderSettingVO> update(@Valid @RequestBody OrderSettingRequest request) {
        return ApiResponse.ok(orderSettingService.update(request));
    }
}
