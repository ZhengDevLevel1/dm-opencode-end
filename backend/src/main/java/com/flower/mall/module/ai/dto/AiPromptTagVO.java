package com.flower.mall.module.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiPromptTagVO {

    private Long id;
    private String assistantScope;
    private String category;
    private String word;
    private Integer sortOrder;
}
