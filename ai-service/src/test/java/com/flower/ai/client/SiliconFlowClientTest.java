package com.flower.ai.client;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.ai.config.AiServiceProperties;
import com.flower.ai.support.HttpJsonClient;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SiliconFlowClientTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    @SuppressWarnings("unchecked")
    void rerankUsesDedicatedRerankKey() throws Exception {
        AiServiceProperties properties = new AiServiceProperties();
        properties.getSiliconflow().setApiKey("embedding-key");
        properties.getSiliconflow().setRerankApiKey("rerank-key");
        HttpJsonClient http = mock(HttpJsonClient.class);
        when(http.post(anyString(), any(), any(), any())).thenReturn(objectMapper.readTree("""
                {"results":[{"index":0,"relevance_score":0.92}]}
                """));
        SiliconFlowClient client = new SiliconFlowClient(properties, http);

        List<SiliconFlowClient.RerankResult> results = client.rerank("玫瑰", List.of("康乃馨"), 1);

        ArgumentCaptor<Map<String, String>> headers = ArgumentCaptor.forClass(Map.class);
        verify(http).post(eq("https://api.siliconflow.cn/v1/rerank"), headers.capture(), any(), any());
        assertThat(headers.getValue()).containsEntry("Authorization", "Bearer rerank-key");
        assertThat(results).containsExactly(new SiliconFlowClient.RerankResult(0, 0.92));
    }

    @Test
    @SuppressWarnings("unchecked")
    void rerankFallsBackToSharedSiliconFlowKey() throws Exception {
        AiServiceProperties properties = new AiServiceProperties();
        properties.getSiliconflow().setApiKey("shared-key");
        properties.getSiliconflow().setRerankApiKey("");
        HttpJsonClient http = mock(HttpJsonClient.class);
        when(http.post(anyString(), any(), any(), any())).thenReturn(objectMapper.readTree("""
                {"results":[]}
                """));
        SiliconFlowClient client = new SiliconFlowClient(properties, http);

        client.rerank("玫瑰", List.of("康乃馨"), 1);

        ArgumentCaptor<Map<String, String>> headers = ArgumentCaptor.forClass(Map.class);
        verify(http).post(eq("https://api.siliconflow.cn/v1/rerank"), headers.capture(), any(), any());
        assertThat(headers.getValue()).containsEntry("Authorization", "Bearer shared-key");
    }

    @Test
    @SuppressWarnings("unchecked")
    void embedKeepsUsingSharedSiliconFlowKey() throws Exception {
        AiServiceProperties properties = new AiServiceProperties();
        properties.getSiliconflow().setApiKey("embedding-key");
        properties.getSiliconflow().setRerankApiKey("rerank-key");
        HttpJsonClient http = mock(HttpJsonClient.class);
        when(http.post(anyString(), any(), any(), any())).thenReturn(objectMapper.readTree("""
                {"data":[{"embedding":[0.1,0.2]}]}
                """));
        SiliconFlowClient client = new SiliconFlowClient(properties, http);

        List<List<Double>> vectors = client.embed(List.of("玫瑰"));

        ArgumentCaptor<Map<String, String>> headers = ArgumentCaptor.forClass(Map.class);
        verify(http).post(eq("https://api.siliconflow.cn/v1/embeddings"), headers.capture(), any(), any());
        assertThat(headers.getValue()).containsEntry("Authorization", "Bearer embedding-key");
        assertThat(vectors).containsExactly(List.of(0.1, 0.2));
    }
}
