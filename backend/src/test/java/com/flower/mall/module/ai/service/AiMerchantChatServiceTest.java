package com.flower.mall.module.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.ai.dto.AiMerchantChatRequest;
import com.flower.mall.module.ai.monitor.AiRuntimeMetrics;
import com.flower.mall.module.catalog.service.CatalogService;
import com.flower.mall.module.product.service.ProductService;
import com.flower.mall.module.recommendation.service.RecommendationService;
import com.flower.mall.module.stats.service.StatsService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AiMerchantChatServiceTest {

    @Mock
    private AiClient aiClient;

    @Mock
    private AiConversationService conversationService;

    @Mock
    private AiCallLogService callLogService;

    @Mock
    private AiRuntimeMetrics runtimeMetrics;

    @Mock
    private StatsService statsService;

    @Mock
    private RecommendationService recommendationService;

    @Mock
    private ProductService productService;

    @Mock
    private CatalogService catalogService;

    private AppProperties properties;
    private ObjectMapper objectMapper;
    private AiMerchantChatService service;

    @BeforeEach
    void setUp() {
        properties = new AppProperties();
        properties.getAi().setEnabled(true);
        properties.getAi().setMerchantEnabled(true);
        objectMapper = new ObjectMapper();
        service = new AiMerchantChatService(aiClient, conversationService, callLogService,
                runtimeMetrics, properties, objectMapper, statsService, recommendationService,
                productService, catalogService);
        lenient().when(conversationService.resolveForChat(any(), anyLong(), isNull(),
                        eq(AiConversationService.SCENE_MERCHANT)))
                .thenReturn(1L);
        lenient().when(conversationService.history(1L)).thenReturn(List.of());
        lenient().when(conversationService.saveAssistantMessage(anyLong(), anyString(),
                        any(), any(), any(), any(), anyString(), any(), anyBoolean(), anyString()))
                .thenReturn(99L);
    }

    @AfterEach
    void tearDown() {
        service.shutdown();
    }

    @Test
    void merchantChatIsRejectedWhenMerchantFeatureIsDisabled() {
        properties.getAi().setMerchantEnabled(false);

        assertThatThrownBy(() -> service.stream(request(), 1L, "ADMIN", new SseEmitter()))
                .isInstanceOfSatisfying(BusinessException.class, exception ->
                        assertThat(exception.getCode())
                                .isEqualTo(ErrorCode.AI_DISABLED.getCode()));
        verify(conversationService, never()).resolveForChat(any(), any(), any(), anyString());
    }

    @Test
    void abortedStreamMarksSavedMessageAsAborted() throws Exception {
        when(aiClient.post(eq("/internal/ai/merchant-chat"), any(), anyInt()))
                .thenReturn(objectMapper.readTree("""
                        {"reply":"可以这样调整经营策略。","intent":"BUSINESS_QA",
                         "requestId":"req-1","model":"deepseek-chat","llmCalls":1,
                         "usage":{"promptTokens":5,"completionTokens":8,"totalTokens":13,
                                  "estimatedCost":0.001}}
                        """));

        service.stream(request(), 1L, "ADMIN", new FailingEmitter());

        verify(conversationService, timeout(3000)).updateMessageStatus(99L, "ABORTED");
        verify(conversationService, never()).scheduleTitle(1L);
    }

    @Test
    void completedStreamKeepsMessageCompleteAndSchedulesTitle() throws Exception {
        when(aiClient.post(eq("/internal/ai/merchant-chat"), any(), anyInt()))
                .thenReturn(objectMapper.readTree("""
                        {"reply":"好的","intent":"BUSINESS_QA",
                         "requestId":"req-2","model":"deepseek-chat","llmCalls":1,
                         "usage":{"promptTokens":2,"completionTokens":2,"totalTokens":4,
                                  "estimatedCost":0.0005}}
                        """));

        service.stream(request(), 1L, "ADMIN", new SseEmitter());

        verify(conversationService, timeout(3000)).scheduleTitle(1L);
        verify(conversationService, never()).updateMessageStatus(anyLong(), anyString());
    }

    private AiMerchantChatRequest request() {
        AiMerchantChatRequest request = new AiMerchantChatRequest();
        request.setMessage("最近经营情况怎么样？");
        return request;
    }

    private static final class FailingEmitter extends SseEmitter {
        @Override
        public void send(SseEventBuilder builder) throws IOException {
            throw new IOException("client disconnected");
        }

        @Override
        public void send(Object object) throws IOException {
            throw new IOException("client disconnected");
        }

        @Override
        public void send(Object object, org.springframework.http.MediaType mediaType) throws IOException {
            throw new IOException("client disconnected");
        }
    }
}
