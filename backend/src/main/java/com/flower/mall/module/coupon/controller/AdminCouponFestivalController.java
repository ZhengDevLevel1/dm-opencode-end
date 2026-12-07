package com.flower.mall.module.coupon.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.coupon.dto.CouponFestivalSaveRequest;
import com.flower.mall.module.coupon.dto.CouponFestivalVO;
import com.flower.mall.module.coupon.service.CouponFestivalService;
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

@RestController
@RequestMapping("/api/admin/coupon-festivals")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminCouponFestivalController {

    private final CouponFestivalService couponFestivalService;

    @GetMapping
    public ApiResponse<List<CouponFestivalVO>> list() {
        return ApiResponse.ok(couponFestivalService.list());
    }

    @PostMapping
    public ApiResponse<CouponFestivalVO> create(
            @Valid @RequestBody CouponFestivalSaveRequest request) {
        return ApiResponse.ok(couponFestivalService.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<CouponFestivalVO> update(
            @PathVariable Long id,
            @Valid @RequestBody CouponFestivalSaveRequest request) {
        return ApiResponse.ok(couponFestivalService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        couponFestivalService.delete(id);
        return ApiResponse.ok(null);
    }
}
