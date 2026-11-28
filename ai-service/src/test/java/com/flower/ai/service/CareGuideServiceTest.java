package com.flower.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.ai.client.DeepSeekClient;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class CareGuideServiceTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void unavailableModelReturnsTemplateGuide() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        when(client.available()).thenReturn(false);
        RetrievalService retrieval = mock(RetrievalService.class);
        CareGuideService service = new CareGuideService(client, objectMapper, retrieval);

        Map<String, Object> result = service.careGuide(new CareGuideService.CareGuideRequest(
                Map.of("name", "测试花束", "category", "玫瑰"), ""));

        assertThat(result.get("degraded")).isEqualTo(true);
        assertThat(String.valueOf(result.get("careGuide")))
                .contains("45°", "常见小状况", "花头下垂：");
        assertThat(result.get("model")).isEqualTo("fallback");
    }

    @Test
    void parsesGeneratedGuideAndUsage() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        when(client.available()).thenReturn(true);
        when(client.complete(anyList(), anyDouble(), anyInt()))
                .thenReturn(new DeepSeekClient.Completion(
                        "{\"steps\":["
                                + "{\"title\":\"01 斜剪\",\"text\":\"收到后斜剪。\"},"
                                + "{\"title\":\"换水\",\"text\":\"每两天换水。\"},"
                                + "{\"title\":\"摆放\",\"text\":\"避开风口。\"}],"
                                + "\"issues\":[{\"label\":\"花头下垂\",\"text\":\"深水浸泡。\"}]}",
                        80, 40, "deepseek-chat"));
        RetrievalService retrieval = mock(RetrievalService.class);
        when(retrieval.retrieveKnowledge(anyString(), anyInt())).thenReturn(List.of());
        CareGuideService service = new CareGuideService(client, objectMapper, retrieval);

        Map<String, Object> result = service.careGuide(new CareGuideService.CareGuideRequest(
                Map.of("name", "测试花束", "category", "玫瑰"), ""));

        assertThat(result.get("degraded")).isEqualTo(false);
        String guide = String.valueOf(result.get("careGuide"));
        assertThat(guide).contains(
                "01 斜剪\n收到后斜剪。",
                "02 换水\n每两天换水。",
                "03 摆放\n避开风口。",
                "常见小状况\n花头下垂：深水浸泡。");
        assertThat(guide).doesNotContain("04 ");
        assertThat(result.get("promptTokens")).isEqualTo(80);
        assertThat(result.get("completionTokens")).isEqualTo(40);
    }

    @Test
    void ignoresExtraSectionsAndAfterSalesContent() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        when(client.available()).thenReturn(true);
        when(client.complete(anyList(), anyDouble(), anyInt()))
                .thenReturn(new DeepSeekClient.Completion(
                        "{\"careGuide\":\"05 多余段落\\n不应出现\","
                                + "\"steps\":["
                                + "{\"title\":\"斜剪\",\"text\":\"斜剪根部。若签收后发现明显质量问题，请在24小时内联系客服并提供照片。\"},"
                                + "{\"title\":\"换水\",\"text\":\"每两天换水。\"}],"
                                + "\"issues\":[{\"label\":\"花头下垂\",\"text\":\"深水浸泡。\"}],"
                                + "\"extra\":\"额外内容\"}",
                        10, 10, "deepseek-chat"));
        RetrievalService retrieval = mock(RetrievalService.class);
        when(retrieval.retrieveKnowledge(anyString(), anyInt())).thenReturn(List.of());
        CareGuideService service = new CareGuideService(client, objectMapper, retrieval);

        Map<String, Object> result = service.careGuide(new CareGuideService.CareGuideRequest(
                Map.of("name", "测试花束", "category", "玫瑰"), ""));

        String guide = String.valueOf(result.get("careGuide"));
        assertThat(guide).contains(
                "01 斜剪\n斜剪根部。",
                "02 换水\n每两天换水。",
                "常见小状况\n花头下垂：深水浸泡。");
        assertThat(guide).doesNotContain("售后", "客服", "质量问题", "额外内容", "05 多余段落");
    }
}
