package com.flower.mall.module.preference.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.preference.dto.MapPreferenceRequest;
import com.flower.mall.module.preference.dto.MapPreferenceVO;
import com.flower.mall.module.preference.dto.ThemePreferenceRequest;
import com.flower.mall.module.preference.dto.ThemePreferenceVO;
import com.flower.mall.module.preference.service.ThemePreferenceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "通用-主题偏好")
@RestController
@RequestMapping("/api/common/preferences")
@RequiredArgsConstructor
public class ThemePreferenceController {

    private final ThemePreferenceService themePreferenceService;

    @Operation(summary = "查询外观偏好")
    @GetMapping
    public ApiResponse<ThemePreferenceVO> get() {
        return ApiResponse.ok(themePreferenceService.get());
    }

    @Operation(summary = "更新外观偏好")
    @PutMapping
    public ApiResponse<ThemePreferenceVO> update(@Valid @RequestBody ThemePreferenceRequest request) {
        return ApiResponse.ok(themePreferenceService.update(request));
    }

    @Operation(summary = "查询地图选点偏好")
    @GetMapping("/map")
    public ApiResponse<MapPreferenceVO> getMap() {
        return ApiResponse.ok(themePreferenceService.getMap());
    }

    @Operation(summary = "更新地图选点偏好")
    @PutMapping("/map")
    public ApiResponse<MapPreferenceVO> updateMap(@Valid @RequestBody MapPreferenceRequest request) {
        return ApiResponse.ok(themePreferenceService.updateMap(request));
    }
}
