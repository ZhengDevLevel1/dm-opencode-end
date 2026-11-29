package com.flower.ai.service;

import com.flower.ai.client.SiliconFlowClient;
import com.flower.ai.db.CatalogRepository;
import com.flower.ai.qdrant.QdrantService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RetrievalServiceTest {

    @Mock
    private CatalogRepository catalogRepository;

    @Mock
    private SiliconFlowClient siliconFlowClient;

    @Mock
    private QdrantService qdrantService;

    @Test
    void passesFulfillmentScopeToKnowledgeSearch() {
        when(siliconFlowClient.available()).thenReturn(false);
        when(catalogRepository.searchKnowledge("玫瑰", 5, "FULFILLMENT")).thenReturn(List.of(
                new CatalogRepository.KnowledgeRow(2L, "玫瑰养护", "养护",
                        "斜剪根部并每天换水。", "花艺师手册", "MALL,FULFILLMENT")));
        RetrievalService service = new RetrievalService(
                catalogRepository, siliconFlowClient, qdrantService);

        List<RetrievalService.KnowledgeHit> hits = service.retrieveKnowledge(
                "玫瑰", 5, "FULFILLMENT");

        verify(catalogRepository).searchKnowledge("玫瑰", 5, "FULFILLMENT");
        assertThat(hits).hasSize(1);
        assertThat(hits.get(0).title()).isEqualTo("玫瑰养护");
    }

    @Test
    void defaultsKnowledgeScopeToMall() {
        when(siliconFlowClient.available()).thenReturn(false);
        when(catalogRepository.searchKnowledge("花语", 3, "MALL")).thenReturn(List.of());
        when(catalogRepository.knowledgeDocuments("MALL")).thenReturn(List.of(
                new CatalogRepository.KnowledgeRow(1L, "康乃馨花语", "花语",
                        "感恩与祝福。", "花艺师手册", "MALL,MANAGEMENT")));
        RetrievalService service = new RetrievalService(
                catalogRepository, siliconFlowClient, qdrantService);

        List<RetrievalService.KnowledgeHit> hits = service.retrieveKnowledge("花语", 3, null);

        verify(catalogRepository).searchKnowledge("花语", 3, "MALL");
        verify(catalogRepository).knowledgeDocuments("MALL");
        assertThat(hits).hasSize(1);
        assertThat(hits.get(0).documentId()).isEqualTo(1L);
    }
}
