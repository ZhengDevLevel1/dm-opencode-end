package com.flower.mall.module.menu.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.export.CsvExportService;
import com.flower.mall.module.log.entity.OperationLog;
import com.flower.mall.module.log.service.OperationLogService;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class StaffMenuActivityService {

    public static final String MODULE = "店员菜单权限";

    private static final List<String> EXPORT_HEADERS = List.of(
            "时间", "操作人", "操作", "目标店员", "变更摘要", "权限统计", "结果", "耗时(ms)", "IP");
    private static final Pattern TARGET_PATH = Pattern.compile("/staff-menus/(\\d+)(?:/|$)");
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private final OperationLogService operationLogService;
    private final CsvExportService csvExportService;
    private final ObjectMapper objectMapper;

    public PageResult<OperationLog> page(long page, long size, Long targetUserId) {
        return query(page, size, targetUserId);
    }

    public void export(HttpServletResponse response, Long targetUserId) {
        csvExportService.export(response, "staff-menu-activity", EXPORT_HEADERS,
                (page, size) -> query(page, size, targetUserId), this::exportRow);
    }

    private PageResult<OperationLog> query(long page, long size, Long targetUserId) {
        String requestUriSuffix = targetUserId == null ? null : "/" + targetUserId;
        return PageResult.of(operationLogService.pageByRequestUriSuffix(
                page, size, MODULE, requestUriSuffix));
    }

    private Object[] exportRow(OperationLog log) {
        JsonNode detail = readDetail(log);
        Long targetId = targetUserId(log, detail);
        String targetName = text(detail, "targetName");
        if (!StringUtils.hasText(targetName)) {
            targetName = targetId == null ? "未知店员" : "店员 #" + targetId;
        }
        boolean success = Integer.valueOf(1).equals(log.getSuccess());
        String summary = success ? text(detail, "summary") : log.getErrorMessage();
        if (!StringUtils.hasText(summary)) {
            summary = success ? "配置已生效" : "保存失败";
        }
        return new Object[]{
                formatTime(log.getCreatedAt()),
                log.getUsername(),
                log.getOperation(),
                targetName,
                summary,
                permissionsText(detail),
                success ? "成功" : "失败",
                log.getDurationMs(),
                log.getIp()
        };
    }

    private JsonNode readDetail(OperationLog log) {
        if (!StringUtils.hasText(log.getRequestParams())) {
            return null;
        }
        try {
            JsonNode node = objectMapper.readTree(log.getRequestParams());
            return node != null && "STAFF_MENU_CONFIG".equals(node.path("kind").asText())
                    ? node : null;
        } catch (Exception ignored) {
            return null;
        }
    }

    private Long targetUserId(OperationLog log, JsonNode detail) {
        if (StringUtils.hasText(log.getRequestUri())) {
            Matcher matcher = TARGET_PATH.matcher(log.getRequestUri());
            if (matcher.find()) {
                return Long.valueOf(matcher.group(1));
            }
        }
        if (detail != null && detail.path("targetUserId").canConvertToLong()) {
            return detail.path("targetUserId").asLong();
        }
        return null;
    }

    private String permissionsText(JsonNode detail) {
        if (detail == null) {
            return "";
        }
        return "启用 " + detail.path("enabled").asInt(0)
                + "/" + detail.path("total").asInt(0)
                + " · 只读 " + detail.path("readOnly").asInt(0)
                + " · 可维护 " + detail.path("maintain").asInt(0)
                + " · 全部 " + detail.path("full").asInt(0);
    }

    private String text(JsonNode detail, String field) {
        if (detail == null) {
            return null;
        }
        JsonNode node = detail.path(field);
        return node.isTextual() ? node.asText() : null;
    }

    private String formatTime(LocalDateTime value) {
        return value == null ? "" : TIME_FORMAT.format(value);
    }
}
