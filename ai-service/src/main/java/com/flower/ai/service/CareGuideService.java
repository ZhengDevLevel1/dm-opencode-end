package com.flower.ai.service;

import com.fasterxml.jackson.core.JsonFactory;
import com.fasterxml.jackson.core.json.JsonReadFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.ai.client.DeepSeekClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class CareGuideService {

    private static final Logger log = LoggerFactory.getLogger(CareGuideService.class);
    private static final ObjectMapper LENIENT_MAPPER = new ObjectMapper(
            JsonFactory.builder().enable(JsonReadFeature.ALLOW_UNESCAPED_CONTROL_CHARS).build());
    private static final int MAX_STEPS = 8;
    private static final int MAX_ISSUES = 6;

    private final DeepSeekClient deepSeekClient;
    private final ObjectMapper objectMapper;
    private final RetrievalService retrievalService;

    public CareGuideService(DeepSeekClient deepSeekClient,
                            ObjectMapper objectMapper,
                            RetrievalService retrievalService) {
        this.deepSeekClient = deepSeekClient;
        this.objectMapper = objectMapper;
        this.retrievalService = retrievalService;
    }

    public Map<String, Object> careGuide(CareGuideRequest request) {
        Map<String, Object> product = request.product() == null ? Map.of() : request.product();
        String name = text(product.get("name"), "这束花");
        String category = text(product.get("category"), "鲜花");
        String current = text(request.currentCareGuide(), "");
        try {
            if (!deepSeekClient.available()) {
                return fallback("DeepSeek API Key 未配置");
            }
            String knowledge = knowledge(name, category);
            String prompt = "你是花店资深花艺养护师。请根据商品信息、知识库和现有指南，生成一份可直接展示给顾客的中文养护指南。"
                    + "严格输出 JSON，且只输出这个 JSON："
                    + "{\"steps\":[{\"title\":\"\",\"text\":\"\"}],\"issues\":[{\"label\":\"\",\"text\":\"\"}]}。"
                    + "要求：steps 为 3-6 个养护步骤，按顺序覆盖斜剪、去叶与换水、水位与保鲜、摆放环境等，可按花材实际情况增减；"
                    + "title 是 2-8 字简短小标题，不要带编号；text 写 1-2 句具体说明。"
                    + "issues 为常见小状况，2-5 条；label 是 2-8 字问题名；text 是处理方法。"
                    + "所有内容必须依据商品信息与知识库，不要编造不存在的花材、产地或功效；"
                    + "不要写售后政策、联系方式、签收说明等与养护无关的内容；不要输出 markdown、编号或其他字段。\n"
                    + "商品信息：" + objectMapper.writeValueAsString(product) + "\n"
                    + "现有指南（可参考其内容，但必须按上述 JSON 结构重新组织）：" + current + "\n"
                    + "知识库：" + knowledge;
            DeepSeekClient.Completion completion = deepSeekClient.complete(List.of(
                    Map.of("role", "system", "content", "你只输出合法 JSON，不要 markdown。"),
                    Map.of("role", "user", "content", prompt)), 0.5, 2400);
            JsonNode node = parseJson(completion.content());
            String generated = node == null ? null : composeCareGuide(node.path("steps"), node.path("issues"));
            if (generated == null || generated.isBlank()) {
                log.warn("Care guide response could not be parsed: {}", completion.content());
                return fallback("AI 返回内容无法解析");
            }
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("careGuide", truncate(generated, 2000));
            result.put("degraded", false);
            result.put("fallbackReason", null);
            applyUsage(result, completion);
            return result;
        } catch (Exception ex) {
            log.warn("Care guide generation failed: {}", ex.getMessage());
            return fallback("AI 服务暂不可用，已使用模板养护指南");
        }
    }

    private String knowledge(String name, String category) {
        List<RetrievalService.KnowledgeHit> hits = retrievalService.retrieveKnowledge(
                name + " " + category + " 鲜花 养护 换水 剪根", 3);
        StringBuilder builder = new StringBuilder();
        for (RetrievalService.KnowledgeHit hit : hits) {
            if (builder.length() > 0) {
                builder.append("\n\n");
            }
            builder.append(hit.title()).append("\n").append(hit.content());
            if (builder.length() >= 1800) {
                break;
            }
        }
        return truncate(builder.toString(), 1800);
    }

    private String composeCareGuide(JsonNode steps, JsonNode issues) {
        if (steps == null || !steps.isArray() || issues == null || !issues.isArray()) {
            return null;
        }
        List<String> blocks = new ArrayList<>();
        int index = 1;
        for (JsonNode step : steps) {
            if (blocks.size() >= MAX_STEPS) {
                break;
            }
            String title = cleanTitle(step.path("title").asText(""));
            String text = cleanText(step.path("text").asText(""));
            if (title.isEmpty() || text.isEmpty()) {
                continue;
            }
            blocks.add(String.format("%02d %s\n%s", index++, title, text));
        }
        List<String> issueLines = new ArrayList<>();
        for (JsonNode issue : issues) {
            if (issueLines.size() >= MAX_ISSUES) {
                break;
            }
            String label = cleanTitle(issue.path("label").asText(""));
            String text = cleanText(issue.path("text").asText(""));
            if (label.isEmpty() || text.isEmpty()) {
                continue;
            }
            issueLines.add(label + "：" + text);
        }
        if (blocks.isEmpty() || issueLines.isEmpty()) {
            return null;
        }
        blocks.add("常见小状况\n" + String.join("\n", issueLines));
        return String.join("\n\n", blocks);
    }

    private static String cleanTitle(String value) {
        if (value == null) {
            return "";
        }
        String title = value.trim()
                .replaceAll("^[#>*\\-\\s]+", "")
                .replaceAll("[*#\\s]+$", "")
                .replaceAll("^\\d{1,2}[.、:：\\s\\-）)]*", "")
                .replaceAll("[。；;，,：:\\s]+$", "")
                .trim();
        return title.length() > 20 ? title.substring(0, 20) : title;
    }

    private static String cleanText(String value) {
        if (value == null) {
            return "";
        }
        String text = value.trim()
                .replaceAll("\\s*\\R\\s*", " ")
                .replaceAll("^[#>*\\-\\s]+", "")
                .trim();
        StringBuilder kept = new StringBuilder();
        for (String sentence : text.split("(?<=[。！？!?；;])")) {
            if (sentence.isBlank() || sentence.matches(".*(售后|客服|退款|退换|赔偿|投诉|质量问题).*")) {
                continue;
            }
            kept.append(sentence);
        }
        text = kept.toString().trim();
        return text.length() > 300 ? text.substring(0, 300) : text;
    }

    private Map<String, Object> fallback(String reason) {
        String careGuide = String.join("\n\n",
                "01 45° 斜剪根\n收到花束后，在根部以上 2cm 处以 45° 斜剪，扩大吸水面积，避免平剪导致吸水面贴住瓶底。",
                "02 去叶入水\n摘除所有会浸入水中的叶片，避免叶片在水中腐烂滋生细菌，每两天清洗花瓶并更换清水。",
                "03 浅水养护\n水位控制在花瓶的 1/3，深水反而会加速茎秆腐烂。加入附赠保鲜剂，可延长 2–3 天花期。",
                "04 避开风口\n远离空调直吹、暖气与成熟水果（乙烯会催谢）。夜间可移至阴凉处，玫瑰会缓慢恢复挺立。",
                "常见小状况\n花头下垂：剪根后深水浸泡 1 小时（水位到花头下），多数可在 2 小时内恢复挺立。\n外层花瓣发软：玫瑰外层为保护瓣，属正常现象，请勿摘除。\n水质发浑：立即洗瓶换水并再次斜剪 1cm，避免细菌堵塞导管。");
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("careGuide", careGuide);
        result.put("degraded", true);
        result.put("fallbackReason", reason);
        applyFallbackUsage(result);
        return result;
    }

    private static void applyUsage(Map<String, Object> result, DeepSeekClient.Completion completion) {
        int promptTokens = completion.promptTokens();
        int completionTokens = completion.completionTokens();
        result.put("promptTokens", promptTokens);
        result.put("completionTokens", completionTokens);
        result.put("totalTokens", promptTokens + completionTokens);
        result.put("estimatedCost", completion.estimatedCost());
        result.put("model", completion.model());
    }

    private static void applyFallbackUsage(Map<String, Object> result) {
        result.put("promptTokens", 0);
        result.put("completionTokens", 0);
        result.put("totalTokens", 0);
        result.put("estimatedCost", BigDecimal.ZERO);
        result.put("model", "fallback");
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
            try {
                return LENIENT_MAPPER.readTree(text.substring(start, end + 1));
            } catch (Exception ignored) {
                return null;
            }
        }
    }

    private static String text(Object value, String fallback) {
        if (value == null) {
            return fallback;
        }
        String text = value.toString().trim();
        return text.isEmpty() ? fallback : text;
    }

    private static String truncate(String value, int maxLength) {
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }

    public record CareGuideRequest(Map<String, Object> product, String currentCareGuide) {
    }
}
