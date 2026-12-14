package com.flower.mall.module.retention.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import com.flower.mall.module.retention.RetentionTable;
import com.flower.mall.module.retention.dto.RetentionArchiveVO;
import com.flower.mall.module.retention.dto.RetentionOverviewVO;
import com.flower.mall.module.retention.dto.RetentionPreviewVO;
import com.flower.mall.module.retention.dto.RetentionRunRequest;
import com.flower.mall.module.retention.dto.RetentionRunVO;
import com.flower.mall.module.retention.service.RetentionArchiveService;
import com.flower.mall.module.retention.service.RetentionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.List;

@Tag(name = "管理员-数据维护")
@RestController
@RequestMapping("/api/admin/maintenance")
@RequiredArgsConstructor
public class AdminMaintenanceController {

    private final RetentionService retentionService;
    private final RetentionArchiveService archiveService;

    @Operation(summary = "数据保留策略概览")
    @GetMapping("/retention")
    public ApiResponse<RetentionOverviewVO> overview() {
        return ApiResponse.ok(retentionService.overview());
    }

    @Operation(summary = "预览清理条数")
    @GetMapping("/retention/preview")
    public ApiResponse<RetentionPreviewVO> preview(
            @RequestParam String table,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime before) {
        return ApiResponse.ok(retentionService.preview(table, before));
    }

    @Operation(summary = "手动归档并清理数据")
    @OperationLogRecord(module = "数据维护", operation = "手动清理数据")
    @PostMapping("/retention/run")
    public ApiResponse<RetentionRunVO> run(@Valid @RequestBody RetentionRunRequest request) {
        return ApiResponse.ok(retentionService.runManual(request));
    }

    @Operation(summary = "归档文件列表")
    @GetMapping("/archives")
    public ApiResponse<List<RetentionArchiveVO>> archives() {
        return ApiResponse.ok(archiveService.listArchives());
    }

    @Operation(summary = "下载归档 CSV")
    @GetMapping("/archives/{table}/{fileName:.+}")
    public ResponseEntity<Resource> download(@PathVariable String table,
                                             @PathVariable String fileName) {
        RetentionTable retentionTable = RetentionTable.fromValue(table);
        if (retentionTable == null) {
            throw BusinessException.of(ErrorCode.RETENTION_TABLE_INVALID);
        }
        Path path = archiveService.resolveArchive(retentionTable, fileName);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(fileName, StandardCharsets.UTF_8)
                        .build()
                        .toString())
                .body(new FileSystemResource(path));
    }
}
