package com.flower.mall.module.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.ai.dto.AiChatRequest;
import com.flower.mall.module.ai.monitor.AiRuntimeMetrics;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;

@ExtendWith(MockitoExtension.class)
class AiChatServiceTest {

    @Mock
    private AiClient aiClient;

    @Mock
    private AiConversationService conversationService;

    @Mock
    private AiCallLogService callLogService;

    @Mock
    private AiRuntimeMetrics runtimeMetrics;

    private AppProperties properties;
    private AiChatService service;

    @BeforeEach
    void setUp() {
        properties = new AppProperties();
        properties.getAi().setEnabled(true);
        properties.getAi().setChatEnabled(true);
        properties.getAi().setChatAllowAnonymous(true);
        properties.getAi().setChatRateLimitPerMinute(100);
        properties.getAi().setChatDailyLimit(100);
        service = new AiChatService(aiClient, conversationService, callLogService,
                runtimeMetrics, properties, new ObjectMapper());
        lenient().when(callLogService.countTodayChat(any(), anyString())).thenReturn(0L);
        lenient().when(callLogService.todayCost()).thenReturn(BigDecimal.ZERO);
        lenient().when(conversationService.resolveForChat(any(), any(), anyString(), anyString()))
                .thenReturn(1L);
    }

    @AfterEach
    void tearDown() {
        service.shutdown();
    }

    @Test
    void anonymousChatRequiresSession() {
        AiChatRequest request = request(null);

        assertThatThrownBy(() -> service.stream(request, null, "ANONYMOUS", "10.0.0.1",
                new SseEmitter()))
                .isInstanceOfSatisfying(BusinessException.class, exception ->
                        assertThat(exception.getCode())
                                .isEqualTo(ErrorCode.AI_SESSION_INVALID.getCode()));
    }

    @Test
    void rotatingSessionsShareClientMinuteLimit() {
        properties.getAi().setChatRateLimitPerMinute(2);
        properties.getAi().setChatDailyLimit(10);

        service.stream(request("session-a"), null, "ANONYMOUS", "10.0.0.1", new SseEmitter());
        service.stream(request("session-b"), null, "ANONYMOUS", "10.0.0.1", new SseEmitter());

        assertThatThrownBy(() -> service.stream(request("session-c"), null, "ANONYMOUS",
                "10.0.0.1", new SseEmitter()))
                .isInstanceOfSatisfying(BusinessException.class, exception ->
                        assertThat(exception.getCode())
                                .isEqualTo(ErrorCode.AI_RATE_LIMITED.getCode()));
    }

    @Test
    void rotatingSessionsCannotBypassAnonymousDailyLimit() {
        properties.getAi().setChatRateLimitPerMinute(100);
        properties.getAi().setChatDailyLimit(2);

        service.stream(request("session-a"), null, "ANONYMOUS", "10.0.0.1", new SseEmitter());
        service.stream(request("session-b"), null, "ANONYMOUS", "10.0.0.1", new SseEmitter());

        assertThatThrownBy(() -> service.stream(request("session-c"), null, "ANONYMOUS",
                "10.0.0.1", new SseEmitter()))
                .isInstanceOfSatisfying(BusinessException.class, exception ->
                        assertThat(exception.getCode())
                                .isEqualTo(ErrorCode.AI_RATE_LIMITED.getCode()));
    }

    private AiChatRequest request(String sessionId) {
        AiChatRequest request = new AiChatRequest();
        request.setMessage("推荐一束花");
        request.setSessionId(sessionId);
        return request;
    }
}
