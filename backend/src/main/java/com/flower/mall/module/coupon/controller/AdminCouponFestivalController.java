package com.flower.mall.module.coupon.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.coupon.dto.CouponFestivalSaveRequest;
import com.flower.mall.module.coupon.dto.CouponFestivalVO;
import com.flower.mall.module.coupon.service.CouponFestivalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "管理员-节日配置")
@RestController
@RequestMapping("/api/admin/coupons/festivals")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminCouponFestivalController {

    private final CouponFestivalService couponFestivalService;

    @Operation(summary = "查询节日列表")
    @GetMapping
    public ApiResponse<List<CouponFestivalVO>> list() {
        return ApiResponse.ok(couponFestivalService.list());
    }

    @Operation(summary = "新增节日")
    @PostMapping
    public ApiResponse<CouponFestivalVO> create(
            @Valid @RequestBody CouponFestivalSaveRequest request) {
        return ApiResponse.ok(couponFestivalService.create(request));
    }

    @Operation(summary = "更新节日")
    @PutMapping("/{id}")
    public ApiResponse<CouponFestivalVO> update(
            @PathVariable Long id,
            @Valid @RequestBody CouponFestivalSaveRequest request) {
        return ApiResponse.ok(couponFestivalService.update(id, request));
    }

    @Operation(summary = "删除节日")
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        couponFestivalService.delete(id);
        return ApiResponse.ok(null);
    }
}
