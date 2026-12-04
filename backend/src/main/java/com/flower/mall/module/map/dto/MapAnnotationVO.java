package com.flower.mall.module.map.dto;

import com.flower.mall.module.map.entity.MapAnnotation;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MapAnnotationVO {

    private Long id;
    private String name;
    private String note;
    private BigDecimal longitude;
    private BigDecimal latitude;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static MapAnnotationVO from(MapAnnotation annotation) {
        return MapAnnotationVO.builder()
                .id(annotation.getId())
                .name(annotation.getName())
                .note(annotation.getNote())
                .longitude(annotation.getLongitude())
                .latitude(annotation.getLatitude())
                .createdAt(annotation.getCreatedAt())
                .updatedAt(annotation.getUpdatedAt())
                .build();
    }
}
