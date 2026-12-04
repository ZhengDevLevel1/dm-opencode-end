package com.flower.mall.module.map.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.map.dto.MapAnnotationSaveRequest;
import com.flower.mall.module.map.dto.MapAnnotationVO;
import com.flower.mall.module.map.entity.MapAnnotation;
import com.flower.mall.module.map.mapper.MapAnnotationMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

@Service
@RequiredArgsConstructor
public class MapAnnotationService {

    private final MapAnnotationMapper annotationMapper;

    public List<MapAnnotationVO> list() {
        Long userId = SecurityUtils.currentUserId();
        return annotationMapper.selectList(Wrappers.<MapAnnotation>lambdaQuery()
                        .eq(MapAnnotation::getUserId, userId)
                        .orderByDesc(MapAnnotation::getUpdatedAt)
                        .orderByDesc(MapAnnotation::getId))
                .stream()
                .map(MapAnnotationVO::from)
                .toList();
    }

    @Transactional
    public MapAnnotationVO create(MapAnnotationSaveRequest request) {
        MapAnnotation annotation = new MapAnnotation();
        annotation.setUserId(SecurityUtils.currentUserId());
        annotation.setName(request.getName().trim());
        annotation.setNote(trimToNull(request.getNote()));
        annotation.setLongitude(request.getLongitude());
        annotation.setLatitude(request.getLatitude());
        annotationMapper.insert(annotation);
        return MapAnnotationVO.from(annotationMapper.selectById(annotation.getId()));
    }

    @Transactional
    public void delete(Long id) {
        Long userId = SecurityUtils.currentUserId();
        MapAnnotation annotation = annotationMapper.selectOne(Wrappers.<MapAnnotation>lambdaQuery()
                .eq(MapAnnotation::getId, id)
                .eq(MapAnnotation::getUserId, userId));
        if (annotation == null) {
            throw BusinessException.of(ErrorCode.MAP_ANNOTATION_NOT_FOUND);
        }
        annotationMapper.deleteById(id);
    }

    private String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
