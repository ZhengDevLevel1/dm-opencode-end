package com.flower.mall.module.ai.dto;

import com.flower.mall.common.enums.AiKnowledgeScope;
import com.flower.mall.module.ai.entity.AiKnowledgeDocument;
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
public class AiKnowledgeDocumentVO {

    private Long id;
    private String title;
    private String category;
    private List<String> assistantScopes;
    private String content;
    private String source;
    private Boolean enabled;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static AiKnowledgeDocumentVO from(AiKnowledgeDocument document) {
        return AiKnowledgeDocumentVO.builder()
                .id(document.getId())
                .title(document.getTitle())
                .category(document.getCategory())
                .assistantScopes(AiKnowledgeScope.parseCsv(document.getAssistantScopes()))
                .content(document.getContent())
                .source(document.getSource())
                .enabled(document.getEnabled())
                .createdAt(document.getCreatedAt())
                .updatedAt(document.getUpdatedAt())
                .build();
    }
}
