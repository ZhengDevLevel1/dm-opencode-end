package com.flower.mall.module.coupon.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.coupon.dto.CouponSaveRequest;
import com.flower.mall.module.coupon.dto.CouponStatsVO;
import com.flower.mall.module.coupon.dto.CouponVO;
import com.flower.mall.module.coupon.service.CouponService;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "管理员-优惠券管理")
@RestController
@RequestMapping("/api/admin/coupons")
@RequiredArgsConstructor
public class AdminCouponController {

    private final CouponService couponService;

    @Operation(summary = "优惠券列表")
    @GetMapping
    public ApiResponse<List<CouponVO>> list() {
        return ApiResponse.ok(couponService.listAll());
    }

    @Operation(summary = "新增优惠券")
    @PostMapping
    @OperationLogRecord(module = "优惠券管理", operation = "新增优惠券")
    public ApiResponse<CouponVO> create(@Valid @RequestBody CouponSaveRequest request) {
        return ApiResponse.ok(couponService.create(request));
    }

    @Operation(summary = "编辑优惠券")
    @PutMapping("/{id}")
    @OperationLogRecord(module = "优惠券管理", operation = "编辑优惠券")
    public ApiResponse<CouponVO> update(@PathVariable Long id,
                                        @Valid @RequestBody CouponSaveRequest request) {
        return ApiResponse.ok(couponService.update(id, request));
    }

    @Operation(summary = "启用或停用优惠券")
    @PutMapping("/{id}/status")
    @OperationLogRecord(module = "优惠券管理", operation = "调整优惠券状态")
    public ApiResponse<CouponVO> updateStatus(@PathVariable Long id,
                                              @RequestParam String status) {
        return ApiResponse.ok(couponService.updateStatus(id, status));
    }

    @Operation(summary = "优惠券领取与使用统计")
    @GetMapping("/stats")
    public ApiResponse<CouponStatsVO> stats() {
        return ApiResponse.ok(couponService.stats());
    }
}
