package com.flower.ai.client;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.ai.config.AiServiceProperties;
import com.flower.ai.service.TokenCostCalculator;
import com.flower.ai.support.HttpJsonClient;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class DeepSeekClientTest {

    @Test
    void completeReadsFinishReasonAndUsage() throws Exception {
        ObjectMapper objectMapper = new ObjectMapper();
        AiServiceProperties properties = new AiServiceProperties();
        properties.getDeepseek().setApiKey("test-key");
        properties.getDeepseek().setChatModel("deepseek-chat");
        HttpJsonClient http = mock(HttpJsonClient.class);
        when(http.post(anyString(), any(), any(), any())).thenReturn(objectMapper.readTree("""
                {
                  "model": "deepseek-chat",
                  "choices": [{
                    "message": {"content": "{\\"suggestedWeights\\":{}}"},
                    "finish_reason": "length"
                  }],
                  "usage": {
                    "prompt_tokens": 120,
                    "completion_tokens": 80,
                    "prompt_cache_hit_tokens": 20
                  }
                }
                """));
        DeepSeekClient client = new DeepSeekClient(properties, http,
                new TokenCostCalculator(properties));

        DeepSeekClient.Completion completion = client.complete(
                List.of(Map.of("role", "user", "content", "你好")), 0.1, 1500);

        assertThat(completion.content()).isEqualTo("{\"suggestedWeights\":{}}");
        assertThat(completion.finishReason()).isEqualTo("length");
        assertThat(completion.model()).isEqualTo("deepseek-chat");
        assertThat(completion.promptTokens()).isEqualTo(120);
        assertThat(completion.completionTokens()).isEqualTo(80);
        assertThat(completion.cacheHitTokens()).isEqualTo(20);
        assertThat(completion.cacheMissTokens()).isEqualTo(100);
        assertThat(completion.estimatedCost()).isNotNull();
    }
}
