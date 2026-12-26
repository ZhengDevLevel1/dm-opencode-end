package com.flower.mall.module.map.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.map.dto.MapAnnotationSaveRequest;
import com.flower.mall.module.map.dto.MapAnnotationVO;
import com.flower.mall.module.map.service.MapAnnotationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "通用-地图标注")
@RestController
@RequestMapping("/api/common/map-annotations")
@RequiredArgsConstructor
public class MapAnnotationController {

    private final MapAnnotationService annotationService;

    @Operation(summary = "查询地图标注列表")
    @GetMapping
    public ApiResponse<List<MapAnnotationVO>> list() {
        return ApiResponse.ok(annotationService.list());
    }

    @Operation(summary = "新增地图标注")
    @PostMapping
    public ApiResponse<MapAnnotationVO> create(
            @Valid @RequestBody MapAnnotationSaveRequest request) {
        return ApiResponse.ok(annotationService.create(request));
    }

    @Operation(summary = "删除地图标注")
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        annotationService.delete(id);
        return ApiResponse.ok();
    }
}
