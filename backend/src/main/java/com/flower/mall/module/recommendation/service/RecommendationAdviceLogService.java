package com.flower.mall.module.recommendation.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.module.recommendation.dto.RecommendationAdviceHistoryVO;
import com.flower.mall.module.recommendation.dto.RecommendationAdviceMetricsVO;
import com.flower.mall.module.recommendation.entity.RecommendationAdviceLog;
import com.flower.mall.module.recommendation.mapper.RecommendationAdviceLogMapper;
import com.flower.mall.module.recommendation.model.RecommendationScene;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class RecommendationAdviceLogService {

    private static final TypeReference<LinkedHashMap<String, Double>> WEIGHTS_TYPE =
            new TypeReference<>() {
            };
    private static final TypeReference<List<String>> TEXT_LIST_TYPE = new TypeReference<>() {
    };

    private final RecommendationAdviceLogMapper mapper;
    private final ObjectMapper objectMapper;

    public RecommendationAdviceLog save(String scene, Integer days,
                                        LocalDate windowStart, LocalDate windowEnd,
                                        Map<String, Double> currentWeights,
                                        Map<String, Double> suggestedWeights,
                                        RecommendationAdviceMetricsVO signals,
                                        String reason, double confidence,
                                        List<String> guardrails, List<String> evidence,
                                        String status, boolean degraded, String fallbackReason,
                                        Long createdBy) {
        RecommendationAdviceLog entity = new RecommendationAdviceLog();
        entity.setScene(scene);
        entity.setDays(days);
        entity.setWindowStart(windowStart);
        entity.setWindowEnd(windowEnd);
        entity.setCurrentWeightsJson(toJson(currentWeights));
        entity.setSuggestedWeightsJson(toJson(suggestedWeights));
        entity.setSignalsJson(toJson(signals));
        entity.setReason(reason);
        entity.setConfidence(confidence);
        entity.setGuardrailsJson(toJson(guardrails));
        entity.setEvidenceJson(toJson(evidence));
        entity.setStatus(status);
        entity.setDegraded(degraded);
        entity.setFallbackReason(fallbackReason);
        entity.setCreatedBy(createdBy);
        entity.setCreatedAt(LocalDateTime.now());
        entity.setApplied(false);
        mapper.insert(entity);
        return entity;
    }

    @Transactional
    public boolean markApplied(Long adviceId, Long userId) {
        if (adviceId == null) {
            return false;
        }
        RecommendationAdviceLog target = mapper.selectById(adviceId);
        if (target == null || !StringUtils.hasText(target.getScene())) {
            return false;
        }
        mapper.update(null, Wrappers.<RecommendationAdviceLog>lambdaUpdate()
                .eq(RecommendationAdviceLog::getScene, target.getScene())
                .ne(RecommendationAdviceLog::getId, adviceId)
                .set(RecommendationAdviceLog::getApplied, false)
                .set(RecommendationAdviceLog::getAppliedAt, null)
                .set(RecommendationAdviceLog::getAppliedBy, null));
        return mapper.update(null, Wrappers.<RecommendationAdviceLog>lambdaUpdate()
                .eq(RecommendationAdviceLog::getId, adviceId)
                .set(RecommendationAdviceLog::getApplied, true)
                .set(RecommendationAdviceLog::getAppliedAt, LocalDateTime.now())
                .set(RecommendationAdviceLog::getAppliedBy, userId)) > 0;
    }

    public PageResult<RecommendationAdviceHistoryVO> page(long page, long size, String scene,
                                                          LocalDate start, LocalDate end) {
        if (start != null && end != null && start.isAfter(end)) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "开始日期不能晚于结束日期");
        }
        long pageNo = Math.max(1, page);
        long pageSize = Math.max(1, Math.min(100, size));
        Page<RecommendationAdviceLog> query = new Page<>(pageNo, pageSize);
        var wrapper = Wrappers.<RecommendationAdviceLog>lambdaQuery()
                .orderByDesc(RecommendationAdviceLog::getId);
        if (StringUtils.hasText(scene)) {
            wrapper.eq(RecommendationAdviceLog::getScene, scene.trim().toLowerCase());
        }
        if (start != null) {
            wrapper.ge(RecommendationAdviceLog::getCreatedAt, start.atStartOfDay());
        }
        if (end != null) {
            wrapper.lt(RecommendationAdviceLog::getCreatedAt, end.plusDays(1).atStartOfDay());
        }
        return PageResult.of(mapper.selectPage(query, wrapper), this::toVO);
    }

    public int clear(String scene, LocalDate start, LocalDate end) {
        if (start != null && end != null && start.isAfter(end)) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "开始日期不能晚于结束日期");
        }
        var wrapper = Wrappers.<RecommendationAdviceLog>lambdaQuery()
                .isNotNull(RecommendationAdviceLog::getId);
        if (StringUtils.hasText(scene)) {
            wrapper.eq(RecommendationAdviceLog::getScene, scene.trim().toLowerCase());
        }
        if (start != null) {
            wrapper.ge(RecommendationAdviceLog::getCreatedAt, start.atStartOfDay());
        }
        if (end != null) {
            wrapper.lt(RecommendationAdviceLog::getCreatedAt, end.plusDays(1).atStartOfDay());
        }
        return mapper.delete(wrapper);
    }

    private RecommendationAdviceHistoryVO toVO(RecommendationAdviceLog entity) {
        RecommendationScene scene = RecommendationScene.fromCode(entity.getScene());
        return RecommendationAdviceHistoryVO.builder()
                .id(entity.getId())
                .scene(entity.getScene())
                .sceneLabel(scene == null ? entity.getScene() : scene.label())
                .days(entity.getDays())
                .windowStart(entity.getWindowStart())
                .windowEnd(entity.getWindowEnd())
                .currentWeights(readWeights(entity.getCurrentWeightsJson()))
                .suggestedWeights(readWeights(entity.getSuggestedWeightsJson()))
                .dataQuality(readDataQuality(entity.getSignalsJson()))
                .reason(entity.getReason())
                .confidence(entity.getConfidence() == null ? 0 : entity.getConfidence())
                .guardrails(readTextList(entity.getGuardrailsJson()))
                .evidence(readTextList(entity.getEvidenceJson()))
                .status(entity.getStatus())
                .degraded(Boolean.TRUE.equals(entity.getDegraded()))
                .fallbackReason(entity.getFallbackReason())
                .createdBy(entity.getCreatedBy())
                .createdAt(entity.getCreatedAt())
                .applied(Boolean.TRUE.equals(entity.getApplied()))
                .appliedAt(entity.getAppliedAt())
                .appliedBy(entity.getAppliedBy())
                .build();
    }

    private Map<String, Double> readWeights(String json) {
        if (!StringUtils.hasText(json)) {
            return new LinkedHashMap<>();
        }
        try {
            return objectMapper.readValue(json, WEIGHTS_TYPE);
        } catch (Exception exception) {
            return new LinkedHashMap<>();
        }
    }

    private List<String> readTextList(String json) {
        if (!StringUtils.hasText(json)) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, TEXT_LIST_TYPE);
        } catch (Exception exception) {
            return List.of();
        }
    }

    private String readDataQuality(String json) {
        if (!StringUtils.hasText(json)) {
            return null;
        }
        try {
            JsonNode node = objectMapper.readTree(json);
            return node.path("dataQuality").asText(null);
        } catch (Exception exception) {
            return null;
        }
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception exception) {
            return "null";
        }
    }
}
