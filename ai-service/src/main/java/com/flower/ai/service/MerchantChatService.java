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
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class MerchantChatService {

    private static final Logger log = LoggerFactory.getLogger(MerchantChatService.class);
    private static final String INTENT_PRODUCT = "PRODUCT_CREATE";
    private static final String INTENT_BUSINESS = "BUSINESS_QA";
    private static final List<String> DRAFT_FIELDS = List.of(
            "name", "category", "flowerMeaning", "occasionTags", "festivalTags",
            "price", "originalPrice", "stock", "imageUrl", "flowerMaterialIds",
            "specs", "description", "giftAccessories", "careGuide",
            "seasonSuitability", "productStatus");

    private final DeepSeekClient deepSeekClient;
    private final ObjectMapper objectMapper;
    private final RetrievalService retrievalService;
    private final CareGuideService careGuideService;

    public MerchantChatService(DeepSeekClient deepSeekClient, ObjectMapper objectMapper,
                               RetrievalService retrievalService,
                               CareGuideService careGuideService) {
        this.deepSeekClient = deepSeekClient;
        this.objectMapper = objectMapper;
        this.retrievalService = retrievalService;
        this.careGuideService = careGuideService;
    }

    public Map<String, Object> chat(MerchantChatRequest request) {
        try {
            if (!deepSeekClient.available()) {
                return fallback(request, "DeepSeek API Key 未配置", "ai-service");
            }
            String businessJson = json(request.businessData());
            String draftJson = json(request.draftState());
            List<RetrievalService.KnowledgeHit> knowledge = retrievalService.retrieveKnowledge(
                    request.message(), 4, "MANAGEMENT");
            String prompt = "经营数据（JSON）：" + businessJson
                    + "\n当前未完成商品草稿（仅当本轮明确新建或修改商品时复用；普通经营问题必须忽略且不得返回）："
                    + (draftJson == null ? "无" : draftJson)
                    + "\n管理知识库参考：" + knowledgeBlock(knowledge)
                    + "\n管理员本轮消息：" + safeText(request.message());
            List<Map<String, String>> messages = new ArrayList<>();
            messages.add(Map.of("role", "system", "content", systemPrompt()));
            if (request.history() != null) {
                for (HistoryMessage item : request.history()) {
                    if (item == null || item.content() == null || item.content().isBlank()) {
                        continue;
                    }
                    String role = "assistant".equals(item.role()) ? "assistant" : "user";
                    messages.add(Map.of("role", role, "content", item.content()));
                }
            }
            messages.add(Map.of("role", "user", "content", prompt));
            DeepSeekClient.Completion completion = deepSeekClient.complete(messages, 0.3, 2200);
            JsonNode node = parseJson(completion.content());
            int llmCalls = 1;
            if (node == null) {
                DeepSeekClient.Completion retry = deepSeekClient.complete(messages, 0.1, 2200);
                completion = mergeUsage(completion, retry);
                llmCalls = 2;
                node = parseJson(retry.content());
            }
            if (node == null) {
                Map<String, Object> result = fallback(request, "AI 返回内容无法解析", "ai-service");
                result.put("model", completion.model());
                result.put("llmCalls", llmCalls);
                applyUsage(result, completion);
                return result;
            }
            Map<String, Object> result = readResult(node, request, completion, llmCalls);
            attachStrictCareGuide(result);
            return result;
        } catch (Exception ex) {
            log.warn("Merchant chat generation failed: {}", ex.getMessage());
            return fallback(request, "AI 服务暂不可用，已使用本地经营摘要", "deepseek");
        }
    }

    private Map<String, Object> readResult(JsonNode node, MerchantChatRequest request,
                                           DeepSeekClient.Completion completion, int llmCalls) throws Exception {
        String rawIntent = node.path("intent").asText("").trim().toUpperCase();
        boolean productIntent = shouldTreatAsProduct(request.message(), request.draftState(),
                rawIntent, node.path("draft"));
        String intent = productIntent ? INTENT_PRODUCT : INTENT_BUSINESS;
        List<String> missingFields = List.of();
        Map<String, Object> draft = null;
        if (productIntent) {
            missingFields = readStringList(node.path("missingFields"));
            draft = mergeDraft(request.draftState(), node.path("draft"));
            if (draft != null) {
                List<String> computed = missingFields(draft);
                if (!computed.isEmpty()) {
                    missingFields = mergeMissing(missingFields, computed);
                }
            } else if (missingFields.isEmpty()) {
                missingFields = List.of("name", "category", "price", "stock");
            }
        }
        String reply = node.path("reply").asText("").trim();
        if (reply.isBlank()) {
            reply = fallbackReply(intent, missingFields, request.businessData());
        }
        String factNote = FactGuard.merchantDataNote(reply, request.message(),
                historyContents(request.history()), request.businessData(), draft);
        if (factNote != null && !factNote.isBlank()) {
            reply = reply + "\n\n" + factNote;
        }
        List<String> suggestions = readStringList(node.path("suggestedQuestions"));
        if (suggestions.isEmpty()) {
            suggestions = defaultSuggestions(intent);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("intent", intent);
        result.put("reply", reply);
        result.put("missingFields", missingFields);
        result.put("draft", INTENT_PRODUCT.equals(intent) ? draft : null);
        result.put("suggestedQuestions", suggestions);
        result.put("degraded", false);
        result.put("degradedStage", null);
        result.put("fallbackReason", null);
        result.put("requestId", UUID.randomUUID().toString());
        result.put("llmCalls", llmCalls);
        applyUsage(result, completion);
        return result;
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

    @SuppressWarnings("unchecked")
    private void attachStrictCareGuide(Map<String, Object> result) {
        Object rawDraft = result.get("draft");
        if (!(rawDraft instanceof Map<?, ?>)) {
            return;
        }
        Map<String, Object> draft = (Map<String, Object>) rawDraft;
        String name = text(draft.get("name"), "");
        if (name.isBlank()) {
            return;
        }
        String current = draft.get("careGuide") == null ? null : draft.get("careGuide").toString();
        if (isStrictCareGuide(current)) {
            return;
        }
        Map<String, Object> product = new LinkedHashMap<>();
        product.put("name", name);
        product.put("category", text(draft.get("category"), ""));
        product.put("description", text(draft.get("description"), ""));
        product.put("flowerMeaning", text(draft.get("flowerMeaning"), ""));
        product.put("specs", draft.get("specs"));
        product.put("flowerMaterialIds", draft.get("flowerMaterialIds"));
        Map<String, Object> guide = careGuideService.careGuide(
                new CareGuideService.CareGuideRequest(product, current));
        String careGuide = text(guide.get("careGuide"), "");
        if (!careGuide.isBlank()) {
            draft.put("careGuide", careGuide);
        }
        mergeUsage(result, guide, !Boolean.TRUE.equals(guide.get("degraded")));
    }

    private static boolean isStrictCareGuide(String careGuide) {
        if (careGuide == null || careGuide.isBlank()) {
            return false;
        }
        String text = careGuide.trim();
        return text.startsWith("01 ")
                && text.contains("\n02 ")
                && text.contains("\n03 ")
                && text.contains("\n04 ")
                && text.contains("\n常见小状况");
    }

    private static void mergeUsage(Map<String, Object> result, Map<String, Object> extra,
                                   boolean addLlmCall) {
        int promptTokens = intValue(result.get("promptTokens")) + intValue(extra.get("promptTokens"));
        int completionTokens = intValue(result.get("completionTokens"))
                + intValue(extra.get("completionTokens"));
        result.put("promptTokens", promptTokens);
        result.put("completionTokens", completionTokens);
        result.put("totalTokens", promptTokens + completionTokens);
        BigDecimal cost = decimalOrZero(result.get("estimatedCost"))
                .add(decimalOrZero(extra.get("estimatedCost")));
        result.put("estimatedCost", cost);
        int llmCalls = intValue(result.get("llmCalls")) + (addLlmCall ? 1 : 0);
        result.put("llmCalls", llmCalls);
    }

    private static int intValue(Object value) {
        if (value == null) {
            return 0;
        }
        try {
            return new BigDecimal(value.toString()).intValue();
        } catch (Exception ex) {
            return 0;
        }
    }

    private static BigDecimal decimalOrZero(Object value) {
        if (value == null) {
            return BigDecimal.ZERO;
        }
        try {
            return new BigDecimal(value.toString());
        } catch (Exception ex) {
            return BigDecimal.ZERO;
        }
    }

    private Map<String, Object> fallback(MerchantChatRequest request, String reason, String stage) {
        Map<String, Object> draft = mergeDraft(request.draftState(), null);
        boolean productRequest = shouldTreatAsProduct(request.message(), draft, null, null);
        List<String> missingFields = productRequest && draft != null ? missingFields(draft) : List.of();
        String intent = productRequest ? INTENT_PRODUCT : INTENT_BUSINESS;
        if (productRequest && draft == null) {
            missingFields = List.of("name", "category", "price", "stock");
        }
        String reply = fallbackReply(intent, missingFields, request.businessData());

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("intent", intent);
        result.put("reply", reply);
        result.put("missingFields", missingFields);
        result.put("draft", INTENT_PRODUCT.equals(intent) && missingFields.isEmpty() ? draft : null);
        result.put("suggestedQuestions", defaultSuggestions(intent));
        result.put("degraded", true);
        result.put("degradedStage", stage);
        result.put("fallbackReason", reason);
        result.put("requestId", UUID.randomUUID().toString());
        result.put("promptTokens", 0);
        result.put("completionTokens", 0);
        result.put("totalTokens", 0);
        result.put("estimatedCost", BigDecimal.ZERO);
        result.put("model", "fallback");
        result.put("llmCalls", 0);
        return result;
    }

    private String fallbackReply(String intent, List<String> missingFields, Map<String, Object> businessData) {
        if (INTENT_PRODUCT.equals(intent)) {
            if (missingFields.isEmpty()) {
                return "AI 服务暂不可用，已根据已收集信息生成商品草稿，请检查下方确认卡后提交。";
            }
            String labels = missingFields.stream().map(MerchantChatService::fieldLabel)
                    .reduce((left, right) -> left + "、" + right).orElse("商品信息");
            return "好的，我来帮你创建商品。还需要补充：" + labels
                    + "。信息齐全后我会生成商品确认卡。";
        }
        Map<String, Object> overview = map(businessData == null ? null : businessData.get("overview"));
        if (overview != null) {
            return "当前经营概览：今日销售额 ¥" + value(overview.get("todaySales"))
                    + "，今日订单 " + value(overview.get("todayOrders"))
                    + " 笔，待履约 " + value(overview.get("pendingFulfillment"))
                    + " 单，低库存商品 " + value(overview.get("lowStockProducts"))
                    + " 个。AI 服务暂不可用，以上为本地经营数据摘要。";
        }
        return "AI 服务暂不可用，暂时无法分析经营数据，请稍后再试。";
    }

    private Map<String, Object> mergeDraft(Map<String, Object> previous, JsonNode node) {
        Map<String, Object> merged = new LinkedHashMap<>();
        if (previous != null) {
            for (String field : DRAFT_FIELDS) {
                Object value = previous.get(field);
                if (!isBlankValue(value)) {
                    merged.put(field, value);
                }
            }
        }
        if (node != null && node.isObject()) {
            for (String field : DRAFT_FIELDS) {
                JsonNode value = node.get(field);
                if (value == null || value.isNull()) {
                    continue;
                }
                Object converted = objectMapper.convertValue(value, Object.class);
                if (!isBlankValue(converted)) {
                    merged.put(field, converted);
                }
            }
        }
        if (merged.isEmpty()) {
            return null;
        }
        merged.putIfAbsent("seasonSuitability", "ALL");
        merged.putIfAbsent("productStatus", "ON_SALE");
        return merged;
    }

    private List<String> missingFields(Map<String, Object> draft) {
        List<String> missing = new ArrayList<>();
        if (isBlankValue(draft.get("name"))) {
            missing.add("name");
        }
        if (isBlankValue(draft.get("category"))) {
            missing.add("category");
        }
        BigDecimal price = decimal(draft.get("price"));
        if (price == null || price.compareTo(BigDecimal.ZERO) <= 0) {
            missing.add("price");
        }
        Integer stock = integer(draft.get("stock"));
        if (stock == null || stock < 0) {
            missing.add("stock");
        }
        return missing;
    }

    private List<String> mergeMissing(List<String> first, List<String> second) {
        Set<String> merged = new LinkedHashSet<>();
        if (first != null) {
            merged.addAll(first);
        }
        merged.addAll(second);
        return new ArrayList<>(merged);
    }

    private static String systemPrompt() {
        return "你是花店经营 AI 助手，服务对象是花店管理员。你可以用自然语言创建商品，也可以结合给定经营数据回答经营问题。"
                + "严格只输出合法 JSON，不要 markdown，不要解释。JSON 结构："
                + "{\"intent\":\"PRODUCT_CREATE 或 BUSINESS_QA\",\"reply\":\"中文回复\","
                + "\"missingFields\":[\"name\"],\"draft\":{\"name\":\"\",\"category\":\"\",\"price\":0,"
                + "\"stock\":0,\"flowerMeaning\":\"\",\"occasionTags\":\"\",\"festivalTags\":\"\","
                + "\"originalPrice\":0,\"flowerMaterialIds\":[],"
                + "\"specs\":[{\"name\":\"\",\"description\":\"\",\"price\":0,\"originalPrice\":0,"
                + "\"flowers\":[{\"materialId\":0,\"quantity\":1}]}],"
                + "\"description\":\"\",\"giftAccessories\":\"\",\"careGuide\":\"\","
                + "\"seasonSuitability\":\"ALL\",\"productStatus\":\"ON_SALE\"},\"suggestedQuestions\":[\"\"]}。"
                + "创建商品必须收集 name、category、price、stock；管理员没有提供价格或库存时必须追问，绝不能编造。"
                + "只有管理员本轮明确提出新建商品，或基于当前草稿明确修改商品字段（如改价、改库存、补充花语/规格）时，"
                + "intent 才能是 PRODUCT_CREATE 并复用当前草稿；普通经营分析、销售趋势、订单/库存问答、补货建议或报表请求，"
                + "即使存在未完成草稿，也必须返回 intent=BUSINESS_QA、draft=null、missingFields=[]，不得把旧草稿当作本轮商品创建请求。"
                + "缺失字段用 missingFields 列出，draft 只返回已收集到的字段。信息齐全时 draft 返回完整商品草稿，"
                + "并可补充花语、场景标签、节日标签、描述、随赠配件、规格与养护指南。"
                + "规格必须基于经营数据中的 flowerMaterials（每项含 id/name）：flowerMaterialIds 填本商品使用的花材 id，"
                + "specs 生成 1-3 个有区分度的规格，每个规格包含 name、price、originalPrice、flowers；"
                + "flowers 只能使用 flowerMaterialIds 中的 materialId，且每个规格必须覆盖全部 flowerMaterialIds，quantity 为正整数；"
                + "originalPrice 不得低于 price。管理员未说明价格时不得编造规格价格。"
                + "管理员未说明随赠配件时，giftAccessories 必须填写“手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1”。"
                + "careGuide 必须严格按以下模板输出：以“01 斜剪根”“02 去叶入水”“03 浅水养护”“04 避开风口”四个编号段落开头，"
                + "每段标题后换行写 1-2 句具体做法，最后一段以“常见小状况”开头并逐行列出 2-4 个问题与处理方法；"
                + "不得使用 markdown 或额外编号。"
                + "seasonSuitability 只能是 SPRING/SUMMER/AUTUMN/WINTER/ALL，默认 ALL；productStatus 只能是 ON_SALE/OFF_SHELF，默认 ON_SALE。"
                + "经营问答必须引用经营数据中的具体数字；所有金额、销量、库存和订单数必须能在经营数据 JSON 或管理员本轮消息中找到，"
                + "不要计算或编造数据中没有的金额；数据不足时明确说明，金额与经营数字以管理后台统计页为准。"
                + "管理知识库参考只用于经营、商品、花材和履约规范问答；与问题无关时不要强行引用，"
                + "知识库没有覆盖时明确说明。"
                + "reply 使用简洁中文，可分短段落；suggestedQuestions 固定 3 条，必须结合本轮 reply 中出现的"
                + "具体商品名、数字、规格或经营对象，写成管理员可直接点击执行的下一步问题（如补货、调价、上新、"
                + "查看库存、生成草稿），不要使用“继续优化”“还需要什么”这类空泛问法。";
    }

    private static String knowledgeBlock(List<RetrievalService.KnowledgeHit> knowledge) {
        if (knowledge == null || knowledge.isEmpty()) {
            return "无";
        }
        StringBuilder block = new StringBuilder();
        for (RetrievalService.KnowledgeHit hit : knowledge) {
            block.append("\n- ").append(hit.title()).append("：").append(snippet(hit.content()));
        }
        return block.toString();
    }

    private static String snippet(String content) {
        if (content == null) {
            return "";
        }
        String normalized = content.replace('\n', ' ').trim();
        return normalized.length() <= 160 ? normalized : normalized.substring(0, 160) + "…";
    }

    private static List<String> defaultSuggestions(String intent) {
        if (INTENT_PRODUCT.equals(intent)) {
            return List.of("给这个草稿补上售价和库存", "生成 2 个不同价位的规格", "补充花语和适用场景");
        }
        return List.of("列出近 7 天销量前 5 的商品", "哪些商品库存低于 10 件", "生成本周补货清单");
    }

    private static String fieldLabel(String field) {
        return switch (field) {
            case "name" -> "商品名称";
            case "category" -> "商品分类";
            case "price" -> "售价";
            case "stock" -> "库存";
            default -> field;
        };
    }

    private static List<String> readStringList(JsonNode node) {
        List<String> values = new ArrayList<>();
        if (node == null || node.isNull() || node.isMissingNode()) {
            return values;
        }
        if (node.isArray()) {
            for (JsonNode item : node) {
                String text = item.asText("").trim();
                if (!text.isEmpty()) {
                    values.add(text);
                }
            }
            return values;
        }
        String text = node.asText("").trim();
        if (text.isEmpty()) {
            return values;
        }
        for (String part : text.split("[,，、]")) {
            String value = part.trim();
            if (!value.isEmpty()) {
                values.add(value);
            }
        }
        return values;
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
        result.put("model", completion.model());
    }

    private String json(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception ex) {
            return null;
        }
    }

    private static boolean shouldTreatAsProduct(String message, Map<String, Object> previous,
                                                String rawIntent, JsonNode draftNode) {
        boolean creation = looksLikeProductRequest(message);
        boolean revision = previous != null && looksLikeDraftRevisionRequest(message);
        boolean businessQuestion = looksLikeBusinessQuestion(message);
        if (businessQuestion && !creation && !revision) {
            return false;
        }
        boolean explicitProduct = INTENT_PRODUCT.equals(rawIntent);
        boolean hasDraftPayload = draftNode != null && draftNode.isObject() && !draftNode.isEmpty();
        return explicitProduct || creation || revision || hasDraftPayload;
    }

    private static boolean looksLikeProductRequest(String message) {
        if (message == null) {
            return false;
        }
        String text = message.toLowerCase();
        return text.contains("新建") || text.contains("创建") || text.contains("新增")
                || text.contains("上架") || text.contains("录入")
                || text.contains("添加商品") || text.contains("添加一个商品")
                || text.contains("添加一款") || text.contains("添加一个")
                || (text.contains("添加") && text.contains("商品"));
    }

    private static boolean looksLikeDraftRevisionRequest(String message) {
        if (message == null) {
            return false;
        }
        String text = message.toLowerCase();
        return text.contains("改成") || text.contains("改为") || text.contains("修改")
                || text.contains("调整") || text.contains("换成") || text.contains("设为")
                || text.contains("补充") || text.contains("加上") || text.contains("增加")
                || text.contains("减少") || text.contains("更新") || text.contains("调成")
                || text.contains("调到") || text.contains("调高") || text.contains("调低")
                || text.contains("定价") || text.contains("改名") || text.contains("名称叫")
                || text.contains("名字叫") || text.contains("规格改") || text.contains("价格改")
                || text.contains("库存改");
    }

    private static boolean looksLikeBusinessQuestion(String message) {
        if (message == null || message.isBlank()) {
            return false;
        }
        String text = message.toLowerCase();
        return text.contains("分析") || text.contains("趋势") || text.contains("哪些")
                || text.contains("哪个") || text.contains("多少") || text.contains("统计")
                || text.contains("销量") || text.contains("销售") || text.contains("订单")
                || text.contains("营收") || text.contains("营业") || text.contains("经营")
                || text.contains("概览") || text.contains("报表") || text.contains("报告")
                || text.contains("复盘") || text.contains("推荐") || text.contains("为什么")
                || text.contains("怎么") || text.contains("如何") || text.contains("是否")
                || text.contains("吗") || text.contains("本周") || text.contains("上月")
                || text.contains("近7") || text.contains("近 7")
                || text.contains("近30") || text.contains("近 30");
    }

    private static boolean isBlankValue(Object value) {
        if (value == null) {
            return true;
        }
        if (value instanceof String text) {
            return text.isBlank();
        }
        if (value instanceof List<?> list) {
            return list.isEmpty();
        }
        return false;
    }

    private static BigDecimal decimal(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return new BigDecimal(value.toString());
        } catch (Exception ex) {
            return null;
        }
    }

    private static Integer integer(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return new BigDecimal(value.toString()).intValue();
        } catch (Exception ex) {
            return null;
        }
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> map(Object value) {
        return value instanceof Map<?, ?> ? (Map<String, Object>) value : null;
    }

    private static String value(Object value) {
        return value == null ? "0" : value.toString();
    }

    private static String text(Object value, String fallback) {
        if (value == null) {
            return fallback;
        }
        String text = value.toString();
        return text.isBlank() ? fallback : text;
    }

    private static String safeText(String value) {
        return value == null ? "" : value;
    }

    private static List<String> historyContents(List<HistoryMessage> history) {
        if (history == null || history.isEmpty()) {
            return List.of();
        }
        List<String> lines = new ArrayList<>();
        for (HistoryMessage item : history) {
            if (item != null && item.content() != null && !item.content().isBlank()) {
                lines.add(item.content());
            }
        }
        return lines;
    }

    public record MerchantChatRequest(String message, List<HistoryMessage> history,
                                      Map<String, Object> businessData,
                                      Map<String, Object> draftState) {
    }

    public record HistoryMessage(String role, String content) {
    }
}
