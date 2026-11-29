package com.flower.mall.module.store.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.store.dto.StoreVO;
import com.flower.mall.module.store.service.StoreService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "店铺-公开数据")
@RestController
@RequestMapping("/api/stores")
@RequiredArgsConstructor
public class StoreController {

    private final StoreService storeService;

    @Operation(summary = "启用的店铺列表")
    @GetMapping
    public ApiResponse<List<StoreVO>> list() {
        return ApiResponse.ok(storeService.listEnabled());
    }
}
