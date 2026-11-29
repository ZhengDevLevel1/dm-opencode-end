package com.flower.mall.module.store.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import com.flower.mall.module.store.dto.StoreSaveRequest;
import com.flower.mall.module.store.dto.StoreVO;
import com.flower.mall.module.store.service.StoreService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "管理员-店铺管理")
@RestController
@RequestMapping("/api/admin/stores")
@RequiredArgsConstructor
public class AdminStoreController {

    private final StoreService storeService;

    @Operation(summary = "店铺列表（含停用）")
    @GetMapping
    public ApiResponse<List<StoreVO>> list() {
        return ApiResponse.ok(storeService.listAll());
    }

    @Operation(summary = "店铺详情")
    @GetMapping("/{id}")
    public ApiResponse<StoreVO> detail(@PathVariable Long id) {
        return ApiResponse.ok(storeService.detail(id));
    }

    @Operation(summary = "新增店铺")
    @PostMapping
    @OperationLogRecord(module = "店铺管理", operation = "新增店铺")
    public ApiResponse<StoreVO> create(@Valid @RequestBody StoreSaveRequest request) {
        return ApiResponse.ok(storeService.create(request));
    }

    @Operation(summary = "编辑店铺")
    @PutMapping("/{id}")
    @OperationLogRecord(module = "店铺管理", operation = "编辑店铺")
    public ApiResponse<StoreVO> update(@PathVariable Long id,
                                       @Valid @RequestBody StoreSaveRequest request) {
        return ApiResponse.ok(storeService.update(id, request));
    }

    @Operation(summary = "删除店铺")
    @DeleteMapping("/{id}")
    @OperationLogRecord(module = "店铺管理", operation = "删除店铺")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        storeService.delete(id);
        return ApiResponse.ok();
    }
}
