package com.flower.mall.module.recommendation.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecommendationEvaluationVO {

    private LocalDateTime generatedAt;
    private int totalProducts;
    private List<SceneResult> scenes;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SceneResult {
        private String scene;
        private String sceneLabel;
        private int maxPerCategory;
        private boolean seedRequired;
        private int cases;
        private double hitRate;
        private double precisionAt10;
        private double recallAt10;
        private double coverage;
        private RecommendationWeightsVO weights;
        private List<PersonaResult> personas;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PersonaResult {
        private String name;
        private String description;
        private boolean coldStart;
        private int cases;
        private int itemCount;
        private int relevantCount;
        private double hitRate;
        private double precisionAt10;
        private double recallAt10;
        private Long seedProductId;
        private String sampleReason;
        private List<RecommendedProduct> recommendedProducts;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecommendedProduct {
        private Long id;
        private String name;
        private boolean relevant;
    }
}
