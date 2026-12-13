package com.flower.ai.service;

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
import java.util.regex.Pattern;

@Service
public class MerchantService {

    private static final Logger log = LoggerFactory.getLogger(MerchantService.class);

    private static final Pattern[] ADVICE_PATTERNS = {
            Pattern.compile("推荐曝光日志"),
            Pattern.compile("推荐曝光"),
            Pattern.compile("曝光商品"),
            Pattern.compile("曝光数据"),
            Pattern.compile("曝光与覆盖"),
            Pattern.compile("高频曝光"),
            Pattern.compile("曝光来源"),
            Pattern.compile("\\bGMV\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bCTR\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bP95\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("Precision@10", Pattern.CASE_INSENSITIVE),
            Pattern.compile("Recall@10", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bHitRate\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bROAS\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bSKU\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bUV\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bPV\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bTop\\s*5\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("曝光", Pattern.CASE_INSENSITIVE),
    };

    private static final String[] ADVICE_REPLACEMENTS = {
            "推荐日志", "推荐日志", "推荐日志商品", "推荐日志数据", "推荐日志与覆盖",
            "高频推荐商品", "日志来源", "成交额", "点击率", "95 分位",
            "前 10 推荐准确率", "前 10 召回率", "命中率", "投入产出比",
            "商品规格", "访客数", "浏览量", "前 5", "推荐日志",
    };

    private static final int PROMPT_SIGNALS_LIMIT = 6000;
    private static final int ADVICE_MAX_TOKENS = 3000;

    private final DeepSeekClient deepSeekClient;
    private final ObjectMapper objectMapper;

    public MerchantService(DeepSeekClient deepSeekClient, ObjectMapper objectMapper) {
        this.deepSeekClient = deepSeekClient;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> recommendationAdvice(AdviceRequest request) {
        Map<String, Double> current = normalize(request.weights(), defaultWeights());
        Map<String, Object> signals = request.signals() == null ? Map.of() : request.signals();
        try {
            if (!deepSeekClient.available()) {
                return fallbackAdvice(current, "DeepSeek API Key 未配置", signals);
            }
            String signalsJson = compactSignalsJson(signals);
            String prompt = "你是推荐系统运营专家。当前推荐场景：" + text(request.scene(), "home")
                    + "（" + text(request.sceneLabel(), "首页") + "），观察窗口 " + (request.days() == null ? 30 : request.days())
                    + " 天。当前四因子权重：" + objectMapper.writeValueAsString(current)
                    + "。数据质量：" + text(signals.get("dataQuality"), "UNKNOWN")
                    + "。以下是窗口内真实经营、行为与推荐日志数据（JSON）：" + signalsJson
                    + "。请结合数据给出保守的小幅调参建议，严格输出 JSON："
                    + "{\"suggestedWeights\":{\"content\":0.4,\"popularity\":0.2,\"festival\":0.2,\"rating\":0.2},"
                    + "\"reason\":\"\",\"confidence\":0.6,\"guardrails\":[\"\"],\"evidence\":[\"\"]}。"
                    + "所有面向管理员的说明必须使用简体中文，语气直接、口语化，不要堆砌指标；"
                    + "不要直接使用 GMV、CTR、P95、Precision@10、Recall@10、ROAS、SKU、UV、PV、Top5 等英文缩写；"
                    + "请分别写成交额、点击率、95 分位延迟、前 10 推荐准确率、前 10 召回率、"
                    + "投入产出比、商品规格、访客数、浏览量、前 5。"
                    + "禁止输出英文字段名、camelCase、下划线、点号键名或 key=value 形式的技术参数；"
                    + "四项权重之和必须为 1，每项保留 3 位小数；单因子调整幅度不超过 0.05，"
                    + "数据质量 LOW 或样本不足时不超过 0.03；reason 不超过 100 字，只说明最关键的"
                    + " 1-2 个原因和下一步动作；guardrails 2-3 条；evidence 2-3 条，"
                    + "每条写成管理员能直接读懂的中文句子，必要时带数字，不要重复 reason 的内容。";
            List<Map<String, String>> messages = List.of(
                    Map.of("role", "system", "content", "你只输出合法 JSON，不要 markdown，所有说明使用简体中文。"),
                    Map.of("role", "user", "content", prompt));
            DeepSeekClient.Completion completion = deepSeekClient.complete(messages, 0.4, ADVICE_MAX_TOKENS);
            JsonNode node = parseJson(completion.content());
            int llmCalls = 1;
            if (node == null) {
                log.warn("Recommendation advice parse failed, retrying: finishReason={}, contentLength={}, content={}",
                        completion.finishReason(), length(completion.content()), preview(completion.content()));
                DeepSeekClient.Completion retry = deepSeekClient.complete(messages, 0.1, ADVICE_MAX_TOKENS);
                completion = mergeUsage(completion, retry);
                llmCalls = 2;
                node = parseJson(retry.content());
            }
            if (node == null) {
                String reason = isTruncated(completion.finishReason())
                        ? "AI 输出被截断" : "AI 返回内容无法解析";
                log.warn("Recommendation advice fallback: reason={}, finishReason={}, contentLength={}, content={}",
                        reason, completion.finishReason(), length(completion.content()),
                        preview(completion.content()));
                Map<String, Object> fallback = fallbackAdvice(current, reason, signals);
                applyUsage(fallback, completion);
                fallback.put("llmCalls", llmCalls);
                return fallback;
            }
            Map<String, Double> suggested = normalize(readWeights(node.path("suggestedWeights")), current);
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("suggestedWeights", suggested);
            result.put("reason", localizeAdviceText(node.path("reason").asText(
                    "建议小幅提高内容匹配权重，观察点击率与加购率变化。")));
            result.put("confidence", Math.max(0, Math.min(1, node.path("confidence").asDouble(0.5))));
            result.put("guardrails", localizeAdviceTexts(textList(node.path("guardrails"))));
            result.put("evidence", localizeAdviceTexts(textList(node.path("evidence"))));
            result.put("degraded", false);
            result.put("fallbackReason", null);
            result.put("llmCalls", llmCalls);
            applyUsage(result, completion);
            return result;
        } catch (Exception ex) {
            log.warn("Recommendation advice failed: {}", ex.getMessage());
            return fallbackAdvice(current, "AI 建议生成暂时失败，已使用数据启发式建议", signals);
        }
    }

    String compactSignalsJson(Map<String, Object> signals) throws Exception {
        String json = objectMapper.writeValueAsString(signals);
        int originalLength = json.length();
        if (json.length() <= PROMPT_SIGNALS_LIMIT) {
            return json;
        }
        Map<String, Object> compact = new LinkedHashMap<>(signals);
        compact.remove("dataNotes");
        compact.remove("evaluation");
        compact.remove("catalog");
        Map<String, Object> business = nestedMap(compact.get("business"));
        if (!business.isEmpty()) {
            business.remove("salesTrend");
            business.remove("categorySales");
            business.remove("orderStatus");
            business.remove("topProducts");
            compact.put("business", business);
        }
        Map<String, Object> engagement = nestedMap(compact.get("engagement"));
        if (!engagement.isEmpty()) {
            engagement.remove("topViewedProducts");
            engagement.remove("topClickedProducts");
            compact.put("engagement", engagement);
        }
        Map<String, Object> exposure = nestedMap(compact.get("exposure"));
        if (!exposure.isEmpty()) {
            exposure.remove("seasonMix");
            exposure.remove("festivalMix");
            exposure.remove("topProducts");
            compact.put("exposure", exposure);
        }
        json = objectMapper.writeValueAsString(compact);
        if (json.length() <= PROMPT_SIGNALS_LIMIT) {
            return json;
        }
        Map<String, Object> minimal = new LinkedHashMap<>();
        for (String key : List.of("scene", "sceneLabel", "days", "dataQuality",
                "currentWeights", "business", "engagement", "exposure")) {
            if (compact.containsKey(key)) {
                minimal.put(key, compact.get(key));
            }
        }
        String minimalJson = objectMapper.writeValueAsString(minimal);
        log.warn("Recommendation advice signals exceeded prompt budget, using minimal payload: "
                + "originalLength={}, minimalLength={}", originalLength, minimalJson.length());
        return minimalJson;
    }

    private Map<String, Object> fallbackAdvice(Map<String, Double> current, String reason,
                                               Map<String, Object> signals) {
        Map<String, Double> candidate = new LinkedHashMap<>(current);
        Map<String, Object> business = nestedMap(signals.get("business"));
        Map<String, Object> engagement = nestedMap(signals.get("engagement"));
        Map<String, Object> exposure = nestedMap(signals.get("exposure"));

        double contentDelta = 0;
        double popularityDelta = 0;
        double festivalDelta = 0;
        double ratingDelta = 0;
        long views = longValue(engagement.get("views"));
        if (views > 0) {
            contentDelta += doubleValue(engagement.get("clickViewRate")) >= 0.25 ? 0.02 : -0.02;
            long reviews = longValue(engagement.get("reviewsCreated"));
            if (reviews == 0) {
                ratingDelta -= 0.02;
            } else if (doubleValue(engagement.get("averageRating")) >= 4.5) {
                ratingDelta += 0.02;
            }
        }
        double gmv = doubleValue(business.get("gmv"));
        List<?> topProducts = nestedList(business.get("topProducts"));
        if (gmv > 0 && !topProducts.isEmpty()) {
            Map<String, Object> top = nestedMap(topProducts.get(0));
            if (doubleValue(top.get("amount")) / gmv >= 0.5) {
                popularityDelta -= 0.02;
            }
        }
        long requests = longValue(exposure.get("requests"));
        if (requests >= 10 && doubleValue(exposure.get("coverage")) < 0.4) {
            contentDelta += 0.01;
        }
        Map<String, Object> festivalMix = nestedMap(exposure.get("festivalMix"));
        long maxFestival = festivalMix.values().stream()
                .mapToLong(MerchantService::longValue).max().orElse(0);
        if (requests >= 10 && maxFestival * 1.0 / requests >= 0.4) {
            festivalDelta += 0.02;
        }
        if (contentDelta == 0 && popularityDelta == 0
                && festivalDelta == 0 && ratingDelta == 0) {
            contentDelta = 0.03;
            popularityDelta = -0.02;
            festivalDelta = -0.01;
        }
        candidate.put("content", current.getOrDefault("content", 0.4) + contentDelta);
        candidate.put("popularity", current.getOrDefault("popularity", 0.2) + popularityDelta);
        candidate.put("festival", current.getOrDefault("festival", 0.25) + festivalDelta);
        candidate.put("rating", current.getOrDefault("rating", 0.15) + ratingDelta);

        Map<String, Double> suggested = normalize(candidate, current);
        List<String> evidence = fallbackEvidence(signals);
        List<String> guardrails = new ArrayList<>(List.of(
                "建议先小流量观察 3-7 天", "四项权重之和必须为 1", "关注降级率与 95 分位延迟"));
        if ("LOW".equals(text(signals.get("dataQuality"), ""))) {
            guardrails.add("样本量偏少，单因子调整不超过 0.03");
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("suggestedWeights", suggested);
        result.put("reason", localizeAdviceText(
                "AI 建议暂未生成，已基于窗口内订单、行为和推荐日志数据生成保守草稿，先观察 3-7 天点击率与加购率。"));
        result.put("confidence", 0.35);
        result.put("guardrails", localizeAdviceTexts(guardrails));
        result.put("evidence", localizeAdviceTexts(evidence));
        result.put("degraded", true);
        result.put("fallbackReason", reason);
        applyFallbackUsage(result);
        return result;
    }

    private List<String> fallbackEvidence(Map<String, Object> signals) {
        List<String> evidence = new ArrayList<>();
        Map<String, Object> business = nestedMap(signals.get("business"));
        if (!business.isEmpty()) {
            evidence.add("近 " + longValue(signals.get("days")) + " 天订单 "
                    + longValue(business.get("orderCount")) + " 笔（已支付 "
                    + longValue(business.get("paidOrderCount")) + " 笔），成交额 ¥"
                    + String.format(java.util.Locale.ROOT, "%.2f", doubleValue(business.get("gmv"))));
        }
        Map<String, Object> engagement = nestedMap(signals.get("engagement"));
        if (longValue(engagement.get("views")) + longValue(engagement.get("clicks")) > 0) {
            evidence.add("商品浏览 " + longValue(engagement.get("views")) + " 次 / 点击 "
                    + longValue(engagement.get("clicks")) + " 次，点击率 "
                    + String.format(java.util.Locale.ROOT, "%.1f%%",
                    doubleValue(engagement.get("clickViewRate")) * 100));
        }
        Map<String, Object> exposure = nestedMap(signals.get("exposure"));
        if (!exposure.isEmpty()) {
            evidence.add("推荐日志 " + longValue(exposure.get("requests")) + " 次，覆盖 "
                    + longValue(exposure.get("distinctProducts")) + " 件商品（覆盖率 "
                    + String.format(java.util.Locale.ROOT, "%.1f%%",
                    doubleValue(exposure.get("coverage")) * 100) + "）");
        }
        if (evidence.isEmpty()) {
            evidence.add("未获取到窗口内业务数据，仅基于当前权重生成保守建议");
        }
        return evidence.size() > 5 ? new ArrayList<>(evidence.subList(0, 5)) : evidence;
    }

    private static Map<String, Object> nestedMap(Object value) {
        if (value instanceof Map<?, ?> map) {
            Map<String, Object> result = new LinkedHashMap<>();
            map.forEach((key, item) -> {
                if (key != null) {
                    result.put(key.toString(), item);
                }
            });
            return result;
        }
        return Map.of();
    }

    private static List<?> nestedList(Object value) {
        return value instanceof List<?> list ? list : List.of();
    }

    private static long longValue(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        try {
            return value == null ? 0 : Long.parseLong(value.toString());
        } catch (NumberFormatException exception) {
            return 0;
        }
    }

    private static double doubleValue(Object value) {
        if (value instanceof Number number) {
            return number.doubleValue();
        }
        try {
            return value == null ? 0 : Double.parseDouble(value.toString());
        } catch (NumberFormatException exception) {
            return 0;
        }
    }

    private static DeepSeekClient.Completion mergeUsage(DeepSeekClient.Completion first,
                                                        DeepSeekClient.Completion second) {
        return new DeepSeekClient.Completion(
                second.content(),
                first.promptTokens() + second.promptTokens(),
                first.completionTokens() + second.completionTokens(),
                second.model(),
                first.cacheHitTokens() + second.cacheHitTokens(),
                first.cacheMissTokens() + second.cacheMissTokens(),
                first.estimatedCost().add(second.estimatedCost()),
                second.finishReason());
    }

    private static boolean isTruncated(String finishReason) {
        return "length".equalsIgnoreCase(finishReason);
    }

    private static int length(String content) {
        return content == null ? 0 : content.length();
    }

    private static String preview(String content) {
        if (content == null) {
            return "";
        }
        String value = content.replace('\n', ' ').replace('\r', ' ').trim();
        return value.length() <= 200 ? value : value.substring(0, 200) + "...";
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

    private Map<String, Double> readWeights(JsonNode node) {
        Map<String, Double> weights = new LinkedHashMap<>();
        for (String key : List.of("content", "popularity", "festival", "rating")) {
            weights.put(key, node.path(key).asDouble(0));
        }
        return weights;
    }

    private Map<String, Double> normalize(Map<String, Double> candidate, Map<String, Double> fallback) {
        List<String> keys = List.of("content", "popularity", "festival", "rating");
        Map<String, Double> values = sanitize(candidate, fallback, keys);
        double sum = values.values().stream().mapToDouble(Double::doubleValue).sum();
        if (sum <= 0) {
            Map<String, Double> fallbackValues = sanitize(fallback, defaultWeights(), keys);
            double fallbackSum = fallbackValues.values().stream()
                    .mapToDouble(Double::doubleValue).sum();
            if (fallbackSum > 0) {
                values = fallbackValues;
                sum = fallbackSum;
            } else {
                values = defaultWeights();
                sum = 1.0;
            }
        }

        int totalUnits = 1000;
        int[] units = new int[keys.size()];
        double[] remainders = new double[keys.size()];
        int assigned = 0;
        for (int i = 0; i < keys.size(); i++) {
            double exact = values.get(keys.get(i)) / sum * totalUnits;
            units[i] = (int) Math.floor(exact);
            remainders[i] = exact - units[i];
            assigned += units[i];
        }
        int remaining = totalUnits - assigned;
        List<Integer> order = new ArrayList<>();
        for (int i = 0; i < keys.size(); i++) {
            order.add(i);
        }
        order.sort((left, right) -> {
            int comparison = Double.compare(remainders[right], remainders[left]);
            return comparison != 0 ? comparison : Integer.compare(left, right);
        });
        for (int i = 0; i < remaining; i++) {
            units[order.get(i % order.size())]++;
        }

        Map<String, Double> normalized = new LinkedHashMap<>();
        for (int i = 0; i < keys.size(); i++) {
            normalized.put(keys.get(i), BigDecimal.valueOf(units[i]).movePointLeft(3).doubleValue());
        }
        return normalized;
    }

    private static Map<String, Double> sanitize(Map<String, Double> candidate,
                                                Map<String, Double> fallback,
                                                List<String> keys) {
        Map<String, Double> values = new LinkedHashMap<>();
        for (String key : keys) {
            Double raw = candidate == null ? null : candidate.get(key);
            if (raw == null) {
                raw = fallback == null ? null : fallback.get(key);
            }
            double value = raw == null ? 0.25 : raw;
            if (!Double.isFinite(value)) {
                value = 0.25;
            }
            values.put(key, Math.max(0, Math.min(1, value)));
        }
        return values;
    }

    private JsonNode parseJson(String content) {
        if (content == null || content.isBlank()) {
            return null;
        }
        String text = content.trim();
        if (text.startsWith("```")) {
            int firstLine = text.indexOf('\n');
            text = firstLine >= 0 ? text.substring(firstLine + 1) : text.substring(3);
            if (text.endsWith("```")) {
                text = text.substring(0, text.length() - 3);
            }
            text = text.trim();
        }
        int start = text.indexOf('{');
        if (start < 0) {
            return null;
        }
        String candidate = balancedObject(text, start);
        if (candidate == null) {
            return null;
        }
        try {
            return objectMapper.readTree(candidate);
        } catch (Exception ex) {
            return null;
        }
    }

    private static String balancedObject(String text, int start) {
        int depth = 0;
        boolean inString = false;
        boolean escaped = false;
        for (int i = start; i < text.length(); i++) {
            char current = text.charAt(i);
            if (inString) {
                if (escaped) {
                    escaped = false;
                } else if (current == '\\') {
                    escaped = true;
                } else if (current == '"') {
                    inString = false;
                }
                continue;
            }
            if (current == '"') {
                inString = true;
            } else if (current == '{') {
                depth++;
            } else if (current == '}') {
                depth--;
                if (depth == 0) {
                    return text.substring(start, i + 1);
                }
            }
        }
        return null;
    }

    private static String localizeAdviceText(String text) {
        if (text == null || text.isEmpty()) {
            return text;
        }
        String localized = text;
        for (int i = 0; i < ADVICE_PATTERNS.length; i++) {
            localized = ADVICE_PATTERNS[i].matcher(localized).replaceAll(ADVICE_REPLACEMENTS[i]);
        }
        return localized;
    }

    private static List<String> localizeAdviceTexts(List<String> values) {
        if (values == null || values.isEmpty()) {
            return values;
        }
        return values.stream().map(MerchantService::localizeAdviceText).toList();
    }

    private static List<String> textList(JsonNode node) {
        List<String> values = new ArrayList<>();
        if (node != null && node.isArray()) {
            node.forEach(item -> {
                String text = item.asText("");
                if (!text.isBlank()) {
                    values.add(text);
                }
            });
        }
        return values;
    }

    private static String text(Object value, String fallback) {
        if (value == null) {
            return fallback;
        }
        String text = value.toString().trim();
        return text.isEmpty() ? fallback : text;
    }

    private static Map<String, Double> defaultWeights() {
        Map<String, Double> weights = new LinkedHashMap<>();
        weights.put("content", 0.4);
        weights.put("popularity", 0.3);
        weights.put("festival", 0.2);
        weights.put("rating", 0.1);
        return weights;
    }

    public record AdviceRequest(String scene, String sceneLabel, Map<String, Double> weights,
                                Integer days, Map<String, Object> signals) {
    }
}
