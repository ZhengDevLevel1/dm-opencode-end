package com.flower.mall.module.coupon.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.coupon.dto.CouponIssueRequest;
import com.flower.mall.module.coupon.dto.CouponVO;
import com.flower.mall.module.coupon.dto.CustomerCouponVO;
import com.flower.mall.module.coupon.service.StaffCouponService;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "店员-优惠券发放")
@RestController
@RequestMapping("/api/staff")
@RequiredArgsConstructor
public class StaffCouponController {

    private final StaffCouponService staffCouponService;

    @Operation(summary = "可发放优惠券")
    @GetMapping("/coupons/options")
    public ApiResponse<List<CouponVO>> options() {
        return ApiResponse.ok(staffCouponService.options());
    }

    @Operation(summary = "查询订单已发放优惠券")
    @GetMapping("/orders/{id}/coupons")
    public ApiResponse<List<CustomerCouponVO>> issued(@PathVariable Long id) {
        return ApiResponse.ok(staffCouponService.issuedForOrder(id));
    }

    @Operation(summary = "向订单客户发放优惠券")
    @PostMapping("/orders/{id}/coupons")
    @OperationLogRecord(module = "履约", operation = "发放优惠券")
    public ApiResponse<CustomerCouponVO> issue(@PathVariable Long id,
                                               @Valid @RequestBody CouponIssueRequest request) {
        return ApiResponse.ok(staffCouponService.issue(id, request));
    }
}
