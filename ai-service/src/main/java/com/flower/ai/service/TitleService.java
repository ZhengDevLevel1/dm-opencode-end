package com.flower.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.ai.client.DeepSeekClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class TitleService {

    private static final Logger log = LoggerFactory.getLogger(TitleService.class);
    private static final int MAX_TITLE_CHARS = 16;

    private final DeepSeekClient deepSeekClient;
    private final ObjectMapper objectMapper;

    public TitleService(DeepSeekClient deepSeekClient, ObjectMapper objectMapper) {
        this.deepSeekClient = deepSeekClient;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> generate(TitleRequest request) {
        String userMessage = trim(request == null ? null : request.userMessage());
        String assistantMessage = trim(request == null ? null : request.assistantMessage());
        if (userMessage.isBlank()) {
            return fallback("新的对话", "没有可用的用户问题");
        }
        if (!deepSeekClient.available()) {
            return fallback(userMessage, "DeepSeek API Key 未配置");
        }
        try {
            String prompt = "请根据下面的对话生成一个简洁的中文对话标题。"
                    + "要求：不超过 " + MAX_TITLE_CHARS + " 个字，不要引号，不要句号，不要解释，"
                    + "标题必须与花店、选花、送花或本次对话内容相关，只输出 JSON：{\"title\":\"\"}。\n"
                    + "用户：" + userMessage + "\n"
                    + "助手：" + (assistantMessage.isBlank() ? "（暂无回答）" : assistantMessage);
            DeepSeekClient.Completion completion = deepSeekClient.complete(List.of(
                    Map.of("role", "system", "content", "你只输出合法 JSON，不要输出 markdown。"),
                    Map.of("role", "user", "content", prompt)), 0.3, 200);
            JsonNode node = parseJson(completion.content());
            String title = node == null ? "" : node.path("title").asText("").trim();
            if (title.isBlank()) {
                Map<String, Object> fallback = fallback(userMessage, "AI 返回标题为空");
                fallback.put("model", completion.model());
                applyUsage(fallback, completion);
                return fallback;
            }
            if (!TextRelevance.isRelevant(title, userMessage, assistantMessage)) {
                Map<String, Object> fallback = fallback(userMessage, "AI 返回标题与对话无关");
                fallback.put("model", completion.model());
                applyUsage(fallback, completion);
                return fallback;
            }
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("title", clipTitle(title));
            result.put("degraded", false);
            result.put("model", completion.model());
            result.put("fallbackReason", null);
            applyUsage(result, completion);
            return result;
        } catch (Exception ex) {
            log.warn("Conversation title generation failed: {}", ex.getMessage());
            return fallback(userMessage, "AI 服务暂不可用，已使用问题摘要");
        }
    }

    private JsonNode parseJson(String content) {
        if (content == null || content.isBlank()) {
            return null;
        }
        String text = content.trim();
        int start = text.indexOf('{');
        int end = text.lastIndexOf('}');
        if (start < 0 || end <= start) {
            return null;
        }
        try {
            return objectMapper.readTree(text.substring(start, end + 1));
        } catch (Exception ex) {
            return null;
        }
    }

    private static void applyUsage(Map<String, Object> result, DeepSeekClient.Completion completion) {
        int promptTokens = completion.promptTokens();
        int completionTokens = completion.completionTokens();
        result.put("promptTokens", promptTokens);
        result.put("completionTokens", completionTokens);
        result.put("totalTokens", promptTokens + completionTokens);
        result.put("estimatedCost", completion.estimatedCost());
    }

    private static Map<String, Object> fallback(String userMessage, String reason) {
        String normalized = userMessage.replace('\n', ' ').replace('\r', ' ').trim();
        String title = clipTitle(normalized);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("title", title.isBlank() ? "新的对话" : title);
        result.put("degraded", true);
        result.put("model", "fallback");
        result.put("fallbackReason", reason);
        result.put("promptTokens", 0);
        result.put("completionTokens", 0);
        result.put("totalTokens", 0);
        result.put("estimatedCost", BigDecimal.ZERO);
        return result;
    }

    private static String clipTitle(String value) {
        String normalized = value == null ? "" : value.trim();
        if (normalized.length() <= MAX_TITLE_CHARS) {
            return normalized;
        }
        return normalized.substring(0, MAX_TITLE_CHARS - 1) + "…";
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }

    public record TitleRequest(String userMessage, String assistantMessage) {
    }
}
