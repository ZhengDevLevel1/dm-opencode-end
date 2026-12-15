package com.flower.mall.module.coupon.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.coupon.dto.CouponDistributionSaveRequest;
import com.flower.mall.module.export.DataExportService;
import com.flower.mall.module.coupon.dto.CouponDistributionVO;
import com.flower.mall.module.coupon.dto.CouponIssueRequest;
import com.flower.mall.module.coupon.dto.CouponQuantityLimitVO;
import com.flower.mall.module.coupon.dto.CouponVO;
import com.flower.mall.module.coupon.dto.CustomerCouponVO;
import com.flower.mall.module.coupon.service.CouponDistributionService;
import com.flower.mall.module.coupon.service.StaffCouponService;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import com.flower.mall.module.menu.enums.StaffMenuKey;
import com.flower.mall.module.menu.security.RequireStaffMenu;
import com.flower.mall.module.user.dto.UserVO;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "店员-优惠券发放")
@RestController
@RequestMapping("/api/staff")
@RequireStaffMenu(StaffMenuKey.COUPONS)
@RequiredArgsConstructor
public class StaffCouponController {

    private final StaffCouponService staffCouponService;
    private final CouponDistributionService couponDistributionService;
    private final DataExportService dataExportService;

    @Operation(summary = "可发放优惠券")
    @GetMapping("/coupons/options")
    public ApiResponse<List<CouponVO>> options() {
        return ApiResponse.ok(staffCouponService.options());
    }

    @Operation(summary = "优惠券发放数量上限（1亿）")
    @GetMapping("/coupons/quantity-limit")
    public ApiResponse<CouponQuantityLimitVO> quantityLimit() {
        CouponQuantityLimitVO limit = new CouponQuantityLimitVO();
        limit.setMaxQuantity(staffCouponService.maxDistributionQuantity());
        limit.setMaxOrderIssueQuantity(staffCouponService.maxOrderIssueQuantity());
        return ApiResponse.ok(limit);
    }

    @Operation(summary = "查询订单已发放优惠券")
    @GetMapping("/orders/{id}/coupons")
    public ApiResponse<List<CustomerCouponVO>> issued(@PathVariable Long id) {
        return ApiResponse.ok(staffCouponService.issuedForOrder(id));
    }

    @Operation(summary = "向订单客户发放优惠券")
    @PostMapping("/orders/{id}/coupons")
    @OperationLogRecord(module = "履约", operation = "发放优惠券")
    public ApiResponse<List<CustomerCouponVO>> issue(
            @PathVariable Long id,
            @Valid @RequestBody CouponIssueRequest request) {
        return ApiResponse.ok(staffCouponService.issue(id, request));
    }

    @Operation(summary = "优惠券发放记录")
    @GetMapping("/coupon-distributions")
    public ApiResponse<List<CouponDistributionVO>> distributions() {
        return ApiResponse.ok(couponDistributionService.list());
    }

    @Operation(summary = "导出优惠券发放记录 CSV")
    @GetMapping("/coupon-distributions/export")
    public void exportDistributions(HttpServletResponse response) {
        dataExportService.exportCouponDistributions(response);
    }

    @Operation(summary = "创建优惠券发放")
    @PostMapping("/coupon-distributions")
    @OperationLogRecord(module = "优惠券发放", operation = "创建优惠券发放")
    public ApiResponse<CouponDistributionVO> createDistribution(
            @Valid @RequestBody CouponDistributionSaveRequest request) {
        return ApiResponse.ok(couponDistributionService.create(request));
    }

    @Operation(summary = "删除优惠券发放")
    @DeleteMapping("/coupon-distributions/{id}")
    @OperationLogRecord(module = "优惠券发放", operation = "删除优惠券发放")
    public ApiResponse<Void> deleteDistribution(@PathVariable Long id) {
        couponDistributionService.delete(id);
        return ApiResponse.ok();
    }

    @Operation(summary = "搜索可发放优惠券的顾客")
    @GetMapping("/coupons/customers")
    public ApiResponse<List<UserVO>> customers(@RequestParam(required = false) String keyword) {
        return ApiResponse.ok(couponDistributionService.searchCustomers(keyword));
    }
}
