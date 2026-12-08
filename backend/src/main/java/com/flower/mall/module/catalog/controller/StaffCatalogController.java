package com.flower.mall.module.catalog.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.module.catalog.dto.FlowerMaterialSaveRequest;
import com.flower.mall.module.catalog.dto.FlowerMaterialVO;
import com.flower.mall.module.catalog.dto.WrapColorSaveRequest;
import com.flower.mall.module.catalog.dto.WrapColorVO;
import com.flower.mall.module.catalog.service.CatalogService;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import com.flower.mall.module.menu.enums.StaffMenuKey;
import com.flower.mall.module.menu.security.RequireStaffMenu;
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

@Tag(name = "店员-花材与包装")
@RestController
@RequestMapping("/api/staff/catalog")
@RequireStaffMenu(StaffMenuKey.CATALOG)
@RequiredArgsConstructor
public class StaffCatalogController {

    private final CatalogService catalogService;

    @Operation(summary = "花材列表（含停用）")
    @GetMapping("/flower-materials")
    public ApiResponse<List<FlowerMaterialVO>> flowerMaterials() {
        return ApiResponse.ok(catalogService.flowerMaterials(true));
    }

    @Operation(summary = "新增花材")
    @PostMapping("/flower-materials")
    @OperationLogRecord(module = "花材与包装", operation = "新增花材")
    public ApiResponse<FlowerMaterialVO> createFlowerMaterial(
            @Valid @RequestBody FlowerMaterialSaveRequest request) {
        return ApiResponse.ok(catalogService.createFlowerMaterial(request));
    }

    @Operation(summary = "编辑花材")
    @PutMapping("/flower-materials/{id}")
    @OperationLogRecord(module = "花材与包装", operation = "编辑花材")
    public ApiResponse<FlowerMaterialVO> updateFlowerMaterial(
            @PathVariable Long id, @Valid @RequestBody FlowerMaterialSaveRequest request) {
        return ApiResponse.ok(catalogService.updateFlowerMaterial(id, request));
    }

    @Operation(summary = "删除花材")
    @DeleteMapping("/flower-materials/{id}")
    @OperationLogRecord(module = "花材与包装", operation = "删除花材")
    public ApiResponse<Void> deleteFlowerMaterial(@PathVariable Long id) {
        catalogService.deleteFlowerMaterial(id);
        return ApiResponse.ok();
    }

    @Operation(summary = "包装色系列表（含停用）")
    @GetMapping("/wrap-colors")
    public ApiResponse<List<WrapColorVO>> wrapColors() {
        return ApiResponse.ok(catalogService.wrapColors(true));
    }

    @Operation(summary = "新增包装色系")
    @PostMapping("/wrap-colors")
    @OperationLogRecord(module = "花材与包装", operation = "新增包装色系")
    public ApiResponse<WrapColorVO> createWrapColor(@Valid @RequestBody WrapColorSaveRequest request) {
        return ApiResponse.ok(catalogService.createWrapColor(request));
    }

    @Operation(summary = "编辑包装色系")
    @PutMapping("/wrap-colors/{id}")
    @OperationLogRecord(module = "花材与包装", operation = "编辑包装色系")
    public ApiResponse<WrapColorVO> updateWrapColor(
            @PathVariable Long id, @Valid @RequestBody WrapColorSaveRequest request) {
        return ApiResponse.ok(catalogService.updateWrapColor(id, request));
    }

    @Operation(summary = "删除包装色系")
    @DeleteMapping("/wrap-colors/{id}")
    @OperationLogRecord(module = "花材与包装", operation = "删除包装色系")
    public ApiResponse<Void> deleteWrapColor(@PathVariable Long id) {
        catalogService.deleteWrapColor(id);
        return ApiResponse.ok();
    }
}
