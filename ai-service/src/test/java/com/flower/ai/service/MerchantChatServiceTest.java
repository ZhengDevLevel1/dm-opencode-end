package com.flower.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.ai.client.DeepSeekClient;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class MerchantChatServiceTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void businessQuestionIgnoresModelDraftAndUsesBusinessIntent() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        RetrievalService retrieval = mock(RetrievalService.class);
        CareGuideService careGuide = mock(CareGuideService.class);
        when(client.available()).thenReturn(true);
        when(retrieval.retrieveKnowledge(org.mockito.ArgumentMatchers.anyString(),
                anyInt(), org.mockito.ArgumentMatchers.anyString())).thenReturn(List.of());
        when(client.complete(anyList(), anyDouble(), anyInt())).thenReturn(new DeepSeekClient.Completion("""
                {"intent":"PRODUCT_CREATE","reply":"近7天销售趋势稳定。",
                 "missingFields":["price"],"draft":{"name":"旧草稿花束","category":"鲜花","price":0,"stock":5},
                 "suggestedQuestions":["查看热销商品","查看库存","生成补货清单"]}
                """, 30, 20, "deepseek-chat"));
        MerchantChatService service = new MerchantChatService(client, objectMapper, retrieval, careGuide);

        Map<String, Object> previous = new LinkedHashMap<>();
        previous.put("name", "旧草稿花束");
        previous.put("category", "鲜花");
        previous.put("price", 199);
        previous.put("stock", 5);

        Map<String, Object> result = service.chat(new MerchantChatService.MerchantChatRequest(
                "分析一下近7天的销售趋势", List.of(), Map.of(), previous));

        assertThat(result.get("intent")).isEqualTo("BUSINESS_QA");
        assertThat(result.get("draft")).isNull();
        assertThat((List<?>) result.get("missingFields")).isEmpty();
        assertThat(result.get("reply").toString()).contains("销售趋势");
    }

    @Test
    void explicitRevisionMergesPreviousDraft() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        RetrievalService retrieval = mock(RetrievalService.class);
        CareGuideService careGuide = mock(CareGuideService.class);
        when(client.available()).thenReturn(true);
        when(retrieval.retrieveKnowledge(org.mockito.ArgumentMatchers.anyString(),
                anyInt(), org.mockito.ArgumentMatchers.anyString())).thenReturn(List.of());
        when(careGuide.careGuide(org.mockito.ArgumentMatchers.any())).thenReturn(Map.of(
                "degraded", true, "careGuide", ""));
        when(client.complete(anyList(), anyDouble(), anyInt())).thenReturn(new DeepSeekClient.Completion("""
                {"intent":"PRODUCT_CREATE","reply":"已更新价格和库存，请确认。",
                 "missingFields":[],"draft":{"price":219,"stock":18},
                 "suggestedQuestions":["生成规格","补充花语","确认创建"]}
                """, 30, 20, "deepseek-chat"));
        MerchantChatService service = new MerchantChatService(client, objectMapper, retrieval, careGuide);

        Map<String, Object> previous = new LinkedHashMap<>();
        previous.put("name", "旧草稿花束");
        previous.put("category", "鲜花");
        previous.put("price", 199);
        previous.put("stock", 5);

        Map<String, Object> result = service.chat(new MerchantChatService.MerchantChatRequest(
                "把价格改成219，库存调整到18", List.of(), Map.of(), previous));

        assertThat(result.get("intent")).isEqualTo("PRODUCT_CREATE");
        assertThat((List<?>) result.get("missingFields")).isEmpty();
        @SuppressWarnings("unchecked")
        Map<String, Object> draft = (Map<String, Object>) result.get("draft");
        assertThat(draft).isNotNull();
        assertThat(draft.get("name")).isEqualTo("旧草稿花束");
        assertThat(((Number) draft.get("price")).intValue()).isEqualTo(219);
        assertThat(((Number) draft.get("stock")).intValue()).isEqualTo(18);
    }

    @Test
    void unavailableModelFallsBackToBusinessAnswerWhenDraftExists() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        RetrievalService retrieval = mock(RetrievalService.class);
        CareGuideService careGuide = mock(CareGuideService.class);
        when(client.available()).thenReturn(false);
        MerchantChatService service = new MerchantChatService(client, objectMapper, retrieval, careGuide);

        Map<String, Object> previous = new LinkedHashMap<>();
        previous.put("name", "旧草稿花束");
        previous.put("category", "鲜花");
        previous.put("price", 199);
        previous.put("stock", 5);

        Map<String, Object> result = service.chat(new MerchantChatService.MerchantChatRequest(
                "分析一下今天的订单和销售", List.of(), Map.of(), previous));

        assertThat(result.get("intent")).isEqualTo("BUSINESS_QA");
        assertThat(result.get("draft")).isNull();
        assertThat((List<?>) result.get("missingFields")).isEmpty();
    }

    @Test
    void unavailableModelDoesNotHijackGreetingIntoDraft() {
        DeepSeekClient client = mock(DeepSeekClient.class);
        RetrievalService retrieval = mock(RetrievalService.class);
        CareGuideService careGuide = mock(CareGuideService.class);
        when(client.available()).thenReturn(false);
        MerchantChatService service = new MerchantChatService(client, objectMapper, retrieval, careGuide);

        Map<String, Object> previous = new LinkedHashMap<>();
        previous.put("name", "旧草稿花束");
        previous.put("category", "鲜花");
        previous.put("price", 199);
        previous.put("stock", 5);

        Map<String, Object> result = service.chat(new MerchantChatService.MerchantChatRequest(
                "你好，今天经营情况怎么样", List.of(), Map.of(), previous));

        assertThat(result.get("intent")).isEqualTo("BUSINESS_QA");
        assertThat(result.get("draft")).isNull();
        assertThat((List<?>) result.get("missingFields")).isEmpty();
    }
}
