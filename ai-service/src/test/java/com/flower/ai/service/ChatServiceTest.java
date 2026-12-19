package com.flower.ai.service;

import com.flower.ai.client.DeepSeekClient;
import com.flower.ai.config.AiServiceProperties;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyEmitter;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ChatServiceTest {

    @Test
    void degradedFallbackDoesNotExposeProductsForLargeOffTopicQuestion() {
        RetrievalService retrieval = mock(RetrievalService.class);
        DeepSeekClient deepSeek = mock(DeepSeekClient.class);
        SuggestionService suggestionService = mock(SuggestionService.class);
        when(deepSeek.available()).thenReturn(false);
        when(retrieval.retrieveProductsWithTrace(anyString(), anyInt())).thenReturn(
                new RetrievalService.ProductRetrieval(List.of(new RetrievalService.ProductHit(
                        1L, "测试花束", "鲜花", new BigDecimal("99"), 10,
                        new BigDecimal("4.8"), 0.9, "热销")), 1, 1));
        when(retrieval.retrieveKnowledgeWithTrace(anyString(), anyInt(), anyString())).thenReturn(
                new RetrievalService.KnowledgeRetrieval(List.of(), 1));
        ChatService service = new ChatService(retrieval, deepSeek, suggestionService, new AiServiceProperties());
        CapturingEmitter emitter = new CapturingEmitter();

        ReflectionTestUtils.invokeMethod(service, "streamWorker",
                new ChatService.ChatRequest("请帮我写一个快速排序算法", "home", null,
                        List.of(), null, "CUSTOMER", "MALL"), emitter);

        String output = emitter.text();
        assertThat(output).doesNotContain("event:products");
        assertThat(output).doesNotContain("event:citations");
        assertThat(output).contains("event:delta");
        assertThat(output).contains("超出了花店服务范围");
        assertThat(output).contains("event:usage");
        assertThat(output).contains("llmCalls=0");
        assertThat(output).contains("rerankCalls=1");
        assertThat(output).contains("embeddingCalls=2");
    }

    @Test
    void degradedFallbackKeepsCardsForFlowerQuestion() {
        RetrievalService retrieval = mock(RetrievalService.class);
        DeepSeekClient deepSeek = mock(DeepSeekClient.class);
        SuggestionService suggestionService = mock(SuggestionService.class);
        when(deepSeek.available()).thenReturn(false);
        when(retrieval.retrieveProductsWithTrace(anyString(), anyInt())).thenReturn(
                new RetrievalService.ProductRetrieval(List.of(new RetrievalService.ProductHit(
                        1L, "测试花束", "鲜花", new BigDecimal("99"), 10,
                        new BigDecimal("4.8"), 0.9, "热销")), 0, 0));
        when(retrieval.retrieveKnowledgeWithTrace(anyString(), anyInt(), anyString())).thenReturn(
                new RetrievalService.KnowledgeRetrieval(List.of(), 0));
        when(suggestionService.suggest(any(), anyList(), anyList(), any(), anyString()))
                .thenReturn(CompletableFuture.completedFuture(new SuggestionService.SuggestionResult(
                        List.of("这款花束怎么养护？"), 0, 0, "fallback", true)));
        ChatService service = new ChatService(retrieval, deepSeek, suggestionService, new AiServiceProperties());
        CapturingEmitter emitter = new CapturingEmitter();

        ReflectionTestUtils.invokeMethod(service, "streamWorker",
                new ChatService.ChatRequest("送女朋友生日送什么花？", "home", null,
                        List.of(), null, "CUSTOMER", "MALL"), emitter);

        String output = emitter.text();
        assertThat(output).contains("event:products");
        assertThat(output).contains("测试花束");
        assertThat(output).contains("event:usage");
        assertThat(output).contains("llmCalls=0");
    }

    @Test
    void streamedPartialTagKeepsOffTopicReplyFromExposingCards() {
        RetrievalService retrieval = mock(RetrievalService.class);
        DeepSeekClient deepSeek = mock(DeepSeekClient.class);
        SuggestionService suggestionService = mock(SuggestionService.class);
        when(deepSeek.available()).thenReturn(true);
        when(retrieval.retrieveProductsWithTrace(anyString(), anyInt())).thenReturn(
                new RetrievalService.ProductRetrieval(List.of(new RetrievalService.ProductHit(
                        1L, "测试花束", "鲜花", new BigDecimal("99"), 10,
                        new BigDecimal("4.8"), 0.9, "热销")), 0, 0));
        when(retrieval.retrieveKnowledgeWithTrace(anyString(), anyInt(), anyString())).thenReturn(
                new RetrievalService.KnowledgeRetrieval(List.of(), 0));
        List<String> chunks = List.of("[", "[OFF_TOPIC_LARGE]]\n", "这个问题", "超出了花店服务范围。");
        when(deepSeek.stream(anyList(), anyDouble(), anyInt(), any())).thenAnswer(invocation -> {
            Consumer<String> onDelta = invocation.getArgument(3);
            chunks.forEach(onDelta);
            return new DeepSeekClient.Completion(String.join("", chunks), 10, 5, "deepseek-chat");
        });
        ChatService service = new ChatService(retrieval, deepSeek, suggestionService, new AiServiceProperties());
        CapturingEmitter emitter = new CapturingEmitter();

        ReflectionTestUtils.invokeMethod(service, "streamWorker",
                new ChatService.ChatRequest("请帮我写一个排序算法", "home", null,
                        List.of(), null, "CUSTOMER", "MALL"), emitter);

        String output = emitter.text();
        assertThat(output).doesNotContain("event:products");
        assertThat(output).doesNotContain("event:citations");
        assertThat(output).doesNotContain("[[OFF_TOPIC_LARGE]]");
        assertThat(output).contains("这个问题");
        assertThat(output).contains("超出了花店服务范围。");
        assertThat(output).contains("event:usage");
    }

    private static class CapturingEmitter extends SseEmitter {
        private final List<Object> parts = Collections.synchronizedList(new ArrayList<>());

        @Override
        public void send(SseEventBuilder builder) {
            for (ResponseBodyEmitter.DataWithMediaType part : builder.build()) {
                parts.add(part.getData());
            }
        }

        @Override
        public void complete() {
        }

        @Override
        public void completeWithError(Throwable ex) {
        }

        String text() {
            return parts.toString();
        }
    }
}
