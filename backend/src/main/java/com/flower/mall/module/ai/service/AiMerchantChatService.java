package com.flower.mall.module.ai.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.common.api.PageResult;
import com.flower.mall.common.enums.ProductStatus;
import com.flower.mall.common.enums.SeasonSuitability;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.ai.dto.AiChatMessage;
import com.flower.mall.module.ai.dto.AiChatUsageVO;
import com.flower.mall.module.ai.dto.AiMerchantChatRequest;
import com.flower.mall.module.ai.dto.AiProductDraftVO;
import com.flower.mall.module.ai.entity.AiCallLog;
import com.flower.mall.module.ai.entity.AiChatConversation;
import com.flower.mall.module.ai.entity.AiChatMessageEntity;
import com.flower.mall.module.ai.monitor.AiRuntimeMetrics;
import com.flower.mall.module.catalog.service.CatalogService;
import com.flower.mall.module.product.dto.ProductQuery;
import com.flower.mall.module.product.dto.ProductSaveRequest;
import com.flower.mall.module.product.dto.ProductSpecFlowerSaveRequest;
import com.flower.mall.module.product.dto.ProductSpecSaveRequest;
import com.flower.mall.module.product.dto.ProductVO;
import com.flower.mall.module.product.service.ProductService;
import com.flower.mall.module.recommendation.service.RecommendationService;
import com.flower.mall.module.stats.dto.OverviewStatsVO;
import com.flower.mall.module.stats.service.StatsService;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiMerchantChatService {

    private static final String SCENE = "MERCHANT_CHAT";
    private static final String INTENT_PRODUCT = "PRODUCT_CREATE";
    private static final String INTENT_BUSINESS = "BUSINESS_QA";
    private static final String DRAFT = "DRAFT";
    private static final String CREATED = "CREATED";
    private static final String DISCARDED = "DISCARDED";
    private static final String DEFAULT_GIFT_ACCESSORIES = "手写贺卡 ×1 · 保鲜剂 ×2 · 养护卡 ×1";

    private final AiClient aiClient;
    private final AiConversationService conversationService;
    private final AiCallLogService callLogService;
    private final AiRuntimeMetrics runtimeMetrics;
    private final AppProperties properties;
    private final ObjectMapper objectMapper;
    private final StatsService statsService;
    private final RecommendationService recommendationService;
    private final ProductService productService;
    private final CatalogService catalogService;
    private final ExecutorService executor = Executors.newFixedThreadPool(4);

    @PreDestroy
    public void shutdown() {
        executor.shutdownNow();
    }

    public void stream(AiMerchantChatRequest request, Long userId, String userRole, SseEmitter emitter) {
        AppProperties.Ai ai = properties.getAi();
        if (!ai.isEnabled() || !ai.isMerchantEnabled()) {
            throw BusinessException.of(ErrorCode.AI_DISABLED);
        }
        if (request.getMessage() != null && request.getMessage().length() > ai.getChatMaxQuestionChars()) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST,
                    "问题不能超过" + ai.getChatMaxQuestionChars() + "字");
        }
        Long conversationId = conversationService.resolveForChat(
                request.getConversationId(), userId, null, AiConversationService.SCENE_MERCHANT);

        AtomicBoolean closed = new AtomicBoolean(false);
        emitter.onCompletion(() -> closed.set(true));
        emitter.onTimeout(() -> {
            closed.set(true);
            emitter.complete();
        });
        emitter.onError(error -> closed.set(true));

        executor.submit(() -> streamWorker(request, userId, userRole, conversationId, emitter, closed));
    }

    private void streamWorker(AiMerchantChatRequest request, Long userId, String userRole,
                              Long conversationId, SseEmitter emitter, AtomicBoolean closed) {
        long startedAt = System.currentTimeMillis();
        AiCallLog callLog = new AiCallLog();
        callLog.setRequestId(UUID.randomUUID().toString());
        callLog.setUserId(userId);
        callLog.setUserRole(userRole);
        callLog.setScene(SCENE);
        callLog.setModel(properties.getAi().getChatModel());
        callLog.setStatus("SUCCESS");
        callLog.setDegraded(false);
        callLog.setLlmCalls(1);
        callLog.setRequestChars(request.getMessage() == null ? 0 : request.getMessage().length());
        callLog.setCreatedAt(LocalDateTime.now());

        MerchantResult result;
        String messageStatus = "COMPLETE";
        AiProductDraftVO previousDraft = null;
        Map<String, Object> businessData = Map.of();
        try {
            List<AiChatMessage> history = conversationService.history(conversationId);
            conversationService.saveUserMessage(conversationId, request.getMessage());
            previousDraft = previousDraft(conversationId);
            businessData = buildBusinessData();
            result = callAi(request.getMessage(), history, previousDraft, businessData);
        } catch (Exception ex) {
            log.warn("Merchant AI chat failed: {}", ex.getMessage());
            result = fallbackResult(request.getMessage(), businessData, previousDraft);
            result = result.withFallback("gateway", trim(ex.getMessage(), 250));
        }

        Long messageId = null;
        try {
            String usageJson = result.usage() == null ? null : objectMapper.writeValueAsString(result.usage());
            String suggestionsJson = result.suggestions() == null || result.suggestions().isEmpty()
                    ? null : objectMapper.writeValueAsString(Map.of("items", result.suggestions()));
            String draftJson = result.draft() == null ? null : objectMapper.writeValueAsString(result.draft());
            messageId = conversationService.saveAssistantMessage(conversationId, result.reply(),
                    null, null, suggestionsJson, usageJson, result.model(), draftJson,
                    result.degraded(), messageStatus);
        } catch (Exception ex) {
            log.warn("Failed to persist merchant AI message: {}", ex.getMessage());
        }

        boolean completed = false;
        if (!closed.get()) {
            Map<String, Object> meta = new LinkedHashMap<>();
            meta.put("requestId", result.requestId());
            meta.put("conversationId", conversationId);
            meta.put("messageId", messageId);
            meta.put("intent", result.intent());
            meta.put("model", result.model());
            meta.put("degraded", result.degraded());
            meta.put("missingFields", result.missingFields());
            send(emitter, closed, "meta", meta);
            streamDeltas(emitter, closed, result.reply());
            if (messageId != null && result.draft() != null) {
                Map<String, Object> draftEvent = new LinkedHashMap<>();
                draftEvent.put("messageId", messageId);
                draftEvent.put("draft", result.draft());
                send(emitter, closed, "draft", draftEvent);
            }
            if (result.suggestions() != null && !result.suggestions().isEmpty()) {
                send(emitter, closed, "suggestions", Map.of("items", result.suggestions()));
            }
            if (result.usage() != null) {
                send(emitter, closed, "usage", result.usage());
            }
            if (!closed.get()) {
                Map<String, Object> done = new LinkedHashMap<>();
                done.put("messageId", messageId);
                done.put("conversationId", conversationId);
                send(emitter, closed, "done", done);
            }
            if (!closed.get()) {
                try {
                    emitter.complete();
                    completed = true;
                } catch (Exception ex) {
                    log.debug("Merchant AI emitter completion failed: {}", ex.getMessage());
                }
            }
        }
        if (!completed) {
            messageStatus = "ABORTED";
            if (messageId != null) {
                try {
                    conversationService.updateMessageStatus(messageId, messageStatus);
                } catch (Exception ex) {
                    log.warn("Failed to mark merchant AI message aborted: {}", ex.getMessage());
                }
            }
        } else if (messageId != null) {
            conversationService.scheduleTitle(conversationId);
        }

        int latencyMs = (int) (System.currentTimeMillis() - startedAt);
        callLog.setRequestId(result.requestId());
        callLog.setModel(result.model());
        callLog.setStatus(result.degraded() ? "FALLBACK" : "SUCCESS");
        callLog.setDegraded(result.degraded());
        callLog.setDegradedStage(result.degradedStage());
        callLog.setFallbackReason(result.fallbackReason());
        callLog.setLlmCalls(result.llmCalls());
        callLog.setLatencyMs(latencyMs);
        callLog.setResponseChars(result.reply() == null ? 0 : result.reply().length());
        if (result.usage() != null) {
            callLog.setPromptTokens(result.usage().getPromptTokens());
            callLog.setCompletionTokens(result.usage().getCompletionTokens());
            callLog.setTotalTokens(result.usage().getTotalTokens());
            callLog.setEstimatedCost(result.usage().getEstimatedCost());
        }
        callLog.setTotalTokens(defaultInt(callLog.getPromptTokens()) + defaultInt(callLog.getCompletionTokens()));
        if (callLog.getEstimatedCost() == null || callLog.getEstimatedCost().compareTo(BigDecimal.ZERO) == 0) {
            callLog.setEstimatedCost(estimateCost(callLog.getPromptTokens(), callLog.getCompletionTokens()));
        }
        runtimeMetrics.record("/internal/ai/merchant-chat", latencyMs, !"FAILED".equals(callLog.getStatus()));
        callLogService.save(callLog);
    }

    @Transactional
    public void discardDraft(Long messageId, Long userId) {
        AiChatMessageEntity message = conversationService.lockMessage(messageId);
        if (message == null) {
            throw BusinessException.of(ErrorCode.NOT_FOUND, "商品草稿不存在");
        }
        conversationService.requireOwned(
                message.getConversationId(), userId, null, AiConversationService.SCENE_MERCHANT);
        AiProductDraftVO draft = conversationService.parseProductDraft(message.getProductDraftJson());
        if (draft == null) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "该消息没有可放弃的商品草稿");
        }
        if (CREATED.equals(draft.getDraftStatus())) {
            throw BusinessException.of(ErrorCode.CONFLICT, "该商品草稿已创建，不能放弃");
        }
        if (DISCARDED.equals(draft.getDraftStatus())) {
            return;
        }
        draft.setDraftStatus(DISCARDED);
        try {
            conversationService.updateProductDraft(messageId, objectMapper.writeValueAsString(draft));
        } catch (Exception ex) {
            throw BusinessException.of(ErrorCode.INTERNAL_ERROR, "草稿状态保存失败");
        }
    }

    @Transactional
    public ProductVO confirmProduct(Long messageId, ProductSaveRequest request, Long userId) {
        AiChatMessageEntity message = conversationService.lockMessage(messageId);
        if (message == null) {
            throw BusinessException.of(ErrorCode.NOT_FOUND, "商品草稿不存在");
        }
        AiChatConversation conversation = conversationService.requireOwned(
                message.getConversationId(), userId, null, AiConversationService.SCENE_MERCHANT);
        AiProductDraftVO draft = conversationService.parseProductDraft(message.getProductDraftJson());
        if (draft == null) {
            throw BusinessException.of(ErrorCode.BAD_REQUEST, "该消息没有可确认的商品草稿");
        }
        if (CREATED.equals(draft.getDraftStatus())) {
            throw BusinessException.of(ErrorCode.CONFLICT, "该商品草稿已创建，请勿重复提交");
        }
        if (DISCARDED.equals(draft.getDraftStatus())) {
            throw BusinessException.of(ErrorCode.CONFLICT, "该商品草稿已放弃，不能再创建商品");
        }
        ProductVO product = productService.create(request);
        draft.setDraftStatus(CREATED);
        draft.setProductId(product.getId());
        try {
            conversationService.updateProductDraft(messageId, objectMapper.writeValueAsString(draft));
        } catch (Exception ex) {
            throw BusinessException.of(ErrorCode.INTERNAL_ERROR, "商品已创建，但草稿状态保存失败");
        }
        return product;
    }

    private MerchantResult callAi(String message, List<AiChatMessage> history,
                                  AiProductDraftVO previous, Map<String, Object> businessData) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", message);
        body.put("history", history);
        body.put("businessData", businessData);
        body.put("draftState", previous);
        JsonNode response = aiClient.post("/internal/ai/merchant-chat", body,
                Math.max(15_000, properties.getAi().getChatTimeoutMs()));

        String reply = response.path("reply").asText("").trim();
        String rawIntent = response.path("intent").asText(INTENT_BUSINESS).trim().toUpperCase();
        boolean productIntent = shouldTreatAsProduct(message, previous, rawIntent,
                response.path("draft"));
        String intent = productIntent ? INTENT_PRODUCT : INTENT_BUSINESS;
        List<String> missingFields = List.of();
        AiProductDraftVO draft = null;
        if (productIntent) {
            missingFields = readStringList(response.path("missingFields"));
            draft = normalizeDraft(response.path("draft"), previous);
            if (draft != null) {
                List<String> computedMissing = missingFields(draft);
                if (!computedMissing.isEmpty()) {
                    draft = null;
                    missingFields = mergeMissing(missingFields, computedMissing);
                }
            } else if (missingFields.isEmpty()) {
                missingFields = List.of("name", "category", "price", "stock");
            }
        }
        if (reply.isBlank()) {
            reply = fallbackReply(intent, missingFields, businessData);
        }
        if (!missingFields.isEmpty()) {
            reply = appendMissingHint(reply, missingFields);
        } else if (draft != null) {
            reply = appendConfirmHint(reply);
        }

        String model = response.path("model").asText("");
        if (model.isBlank()) {
            model = properties.getAi().getChatModel();
        }
        boolean degraded = response.path("degraded").asBoolean(false);
        String degradedStage = response.path("degradedStage").asText(null);
        String fallbackReason = response.path("fallbackReason").asText(null);
        String requestId = response.path("requestId").asText("");
        if (requestId.isBlank()) {
            requestId = UUID.randomUUID().toString();
        }
        JsonNode usageNode = response.path("usage");
        if (!usageNode.isObject()) {
            usageNode = response;
        }
        AiChatUsageVO usage = readUsage(usageNode, model);
        List<String> suggestions = readStringList(response.path("suggestedQuestions"));
        int llmCalls = response.path("llmCalls").asInt(1);
        return new MerchantResult(reply, intent, draft, missingFields, suggestions, usage,
                model, degraded, degradedStage, fallbackReason, requestId, llmCalls);
    }

    private MerchantResult fallbackResult(String message, Map<String, Object> businessData,
                                          AiProductDraftVO previous) {
        String intent = shouldTreatAsProduct(message, previous, null, null)
                ? INTENT_PRODUCT : INTENT_BUSINESS;
        List<String> missingFields = INTENT_PRODUCT.equals(intent)
                ? List.of("name", "category", "price", "stock") : List.of();
        String reply = fallbackReply(intent, missingFields, businessData);
        return new MerchantResult(reply, intent, null, missingFields, List.of(), null,
                properties.getAi().getChatModel(), true, "gateway", "AI 服务暂不可用", UUID.randomUUID().toString(), 0);
    }

    private String fallbackReply(String intent, List<String> missingFields, Map<String, Object> businessData) {
        if (INTENT_PRODUCT.equals(intent)) {
            return "好的，我来帮你创建商品。请告诉我商品名称、分类、售价和库存，信息齐全后我会生成商品确认卡。";
        }
        Object overview = businessData.get("overview");
        if (overview instanceof OverviewStatsVO stats) {
            return "当前经营概览：今日销售额 ¥" + stats.getTodaySales()
                    + "，今日订单 " + stats.getTodayOrders() + " 笔，待履约 " + stats.getPendingFulfillment()
                    + " 单，低库存商品 " + stats.getLowStockProducts() + " 个。AI 服务暂不可用，以上为本地经营数据摘要。";
        }
        return "AI 服务暂不可用，暂时无法分析经营数据，请稍后再试。";
    }

    private Map<String, Object> buildBusinessData() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("date", LocalDateTime.now().toLocalDate().toString());
        try {
            data.put("overview", statsService.overview(null, null));
        } catch (Exception ex) {
            log.debug("Merchant business overview unavailable: {}", ex.getMessage());
        }
        try {
            data.put("salesTrend14d", statsService.salesTrend(14, null, null));
        } catch (Exception ex) {
            log.debug("Merchant sales trend unavailable: {}", ex.getMessage());
        }
        try {
            List<?> categories = statsService.categorySales(null, null);
            data.put("categorySales", categories.stream().limit(8).toList());
        } catch (Exception ex) {
            log.debug("Merchant category sales unavailable: {}", ex.getMessage());
        }
        try {
            data.put("orderStatus", statsService.orderStatusDistribution(null, null));
        } catch (Exception ex) {
            log.debug("Merchant order status unavailable: {}", ex.getMessage());
        }
        try {
            data.put("topProducts", statsService.topProducts(null, null));
        } catch (Exception ex) {
            log.debug("Merchant top products unavailable: {}", ex.getMessage());
        }
        try {
            data.put("recommendationSceneWeights", recommendationService.getSceneWeights());
        } catch (Exception ex) {
            log.debug("Merchant scene weights unavailable: {}", ex.getMessage());
        }
        try {
            data.put("flowerMaterials", catalogService.flowerMaterials(false).stream()
                    .map(material -> Map.of(
                            "id", material.getId(),
                            "name", material.getName(),
                            "latinName", material.getLatinName() == null ? "" : material.getLatinName()))
                    .toList());
        } catch (Exception ex) {
            log.debug("Merchant flower materials unavailable: {}", ex.getMessage());
        }
        try {
            ProductQuery query = new ProductQuery();
            query.setPage(1);
            query.setSize(5);
            query.setLowStock(true);
            query.setSort("stock_asc");
            PageResult<ProductVO> lowStock = productService.pageVO(query, true);
            data.put("lowStockProducts", lowStock.getRecords().stream()
                    .map(product -> Map.of("name", product.getName(), "stock", product.getStock()))
                    .toList());
        } catch (Exception ex) {
            log.debug("Merchant low stock products unavailable: {}", ex.getMessage());
        }
        return data;
    }

    private AiProductDraftVO previousDraft(Long conversationId) {
        AiChatMessageEntity row = conversationService.latestDraft(conversationId);
        if (row == null) {
            return null;
        }
        AiProductDraftVO draft = conversationService.parseProductDraft(row.getProductDraftJson());
        if (draft == null || CREATED.equals(draft.getDraftStatus())
                || DISCARDED.equals(draft.getDraftStatus())) {
            return null;
        }
        return draft;
    }

    private AiProductDraftVO normalizeDraft(JsonNode node, AiProductDraftVO previous) {
        if (node == null || !node.isObject()) {
            return null;
        }
        List<Long> materialIds = firstLongList(node.get("flowerMaterialIds"),
                previous == null ? null : previous.getFlowerMaterialIds());
        List<ProductSpecSaveRequest> specs = firstSpecs(node.get("specs"),
                previous == null ? null : previous.getSpecs());
        if (specs != null) {
            if (materialIds == null || materialIds.isEmpty()) {
                materialIds = materialIdsOf(specs);
            }
            specs = normalizeSpecs(specs, materialIds);
        }
        AiProductDraftVO draft = AiProductDraftVO.builder()
                .draftStatus(DRAFT)
                .name(firstText(node, "name", previous == null ? null : previous.getName()))
                .category(firstText(node, "category", previous == null ? null : previous.getCategory()))
                .flowerMeaning(firstText(node, "flowerMeaning", previous == null ? null : previous.getFlowerMeaning()))
                .occasionTags(firstText(node, "occasionTags", previous == null ? null : previous.getOccasionTags()))
                .festivalTags(firstText(node, "festivalTags", previous == null ? null : previous.getFestivalTags()))
                .price(firstDecimal(node.get("price"), previous == null ? null : previous.getPrice()))
                .originalPrice(firstDecimal(node.get("originalPrice"),
                        previous == null ? null : previous.getOriginalPrice()))
                .stock(firstInt(node.get("stock"), previous == null ? null : previous.getStock()))
                .imageUrl(firstText(node, "imageUrl", previous == null ? null : previous.getImageUrl()))
                .flowerMaterialIds(materialIds)
                .specs(specs)
                .description(firstText(node, "description", previous == null ? null : previous.getDescription()))
                .giftAccessories(firstText(node, "giftAccessories",
                        previous == null ? null : previous.getGiftAccessories()))
                .careGuide(firstText(node, "careGuide", previous == null ? null : previous.getCareGuide()))
                .seasonSuitability(normalizeSeason(firstText(node, "seasonSuitability",
                        previous == null ? null : previous.getSeasonSuitability())))
                .productStatus(normalizeProductStatus(firstText(node, "productStatus",
                        previous == null ? null : previous.getProductStatus())))
                .build();
        if (isBlank(draft.getGiftAccessories())) {
            draft.setGiftAccessories(DEFAULT_GIFT_ACCESSORIES);
        }
        if (!missingFields(draft).isEmpty()) {
            return null;
        }
        return draft;
    }

    private List<Long> firstLongList(JsonNode node, List<Long> fallback) {
        if (node == null || node.isNull()) {
            return fallback;
        }
        if (!node.isArray()) {
            return fallback;
        }
        List<Long> values = new ArrayList<>();
        for (JsonNode item : node) {
            if (item.isNumber()) {
                values.add(item.asLong());
            }
        }
        return values;
    }

    private List<ProductSpecSaveRequest> firstSpecs(JsonNode node, List<ProductSpecSaveRequest> fallback) {
        if (node == null || node.isNull() || !node.isArray()) {
            return fallback;
        }
        try {
            return objectMapper.convertValue(node,
                    new TypeReference<List<ProductSpecSaveRequest>>() {
                    });
        } catch (Exception ex) {
            log.debug("Ignoring invalid AI product specs: {}", ex.getMessage());
            return fallback;
        }
    }

    private List<Long> materialIdsOf(List<ProductSpecSaveRequest> specs) {
        Set<Long> ids = new LinkedHashSet<>();
        for (ProductSpecSaveRequest spec : specs) {
            if (spec.getFlowers() == null) {
                continue;
            }
            for (ProductSpecFlowerSaveRequest flower : spec.getFlowers()) {
                if (flower != null && flower.getMaterialId() != null) {
                    ids.add(flower.getMaterialId());
                }
                if (ids.size() >= 20) {
                    return new ArrayList<>(ids);
                }
            }
        }
        return new ArrayList<>(ids);
    }

    private List<ProductSpecSaveRequest> normalizeSpecs(List<ProductSpecSaveRequest> specs,
                                                        List<Long> materialIds) {
        if (specs == null || specs.isEmpty()) {
            return List.of();
        }
        List<ProductSpecSaveRequest> normalized = new ArrayList<>();
        Set<String> names = new LinkedHashSet<>();
        for (ProductSpecSaveRequest spec : specs) {
            if (spec == null || normalized.size() >= 10) {
                continue;
            }
            String name = spec.getName() == null ? "" : spec.getName().trim();
            if (name.isEmpty() || name.length() > 60 || !names.add(name)) {
                continue;
            }
            BigDecimal price = spec.getPrice();
            if (price == null || price.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }
            BigDecimal originalPrice = spec.getOriginalPrice();
            if (originalPrice == null || originalPrice.compareTo(price) < 0) {
                originalPrice = price;
            }
            Set<Long> used = new LinkedHashSet<>();
            List<ProductSpecFlowerSaveRequest> flowers = new ArrayList<>();
            if (spec.getFlowers() != null) {
                for (ProductSpecFlowerSaveRequest flower : spec.getFlowers()) {
                    if (flower == null || flower.getMaterialId() == null
                            || flower.getQuantity() == null || flower.getQuantity() < 1
                            || !materialIds.contains(flower.getMaterialId())
                            || !used.add(flower.getMaterialId())) {
                        continue;
                    }
                    ProductSpecFlowerSaveRequest item = new ProductSpecFlowerSaveRequest();
                    item.setMaterialId(flower.getMaterialId());
                    item.setQuantity(flower.getQuantity());
                    flowers.add(item);
                }
            }
            for (Long materialId : materialIds) {
                if (used.add(materialId)) {
                    ProductSpecFlowerSaveRequest item = new ProductSpecFlowerSaveRequest();
                    item.setMaterialId(materialId);
                    item.setQuantity(1);
                    flowers.add(item);
                }
            }
            if (flowers.isEmpty()) {
                continue;
            }
            ProductSpecSaveRequest item = new ProductSpecSaveRequest();
            item.setName(name);
            item.setDescription(spec.getDescription());
            item.setPrice(price.setScale(2, RoundingMode.HALF_UP));
            item.setOriginalPrice(originalPrice.setScale(2, RoundingMode.HALF_UP));
            item.setFlowers(flowers);
            normalized.add(item);
        }
        return normalized;
    }

    private List<String> missingFields(AiProductDraftVO draft) {
        List<String> missing = new ArrayList<>();
        if (isBlank(draft.getName())) {
            missing.add("name");
        }
        if (isBlank(draft.getCategory())) {
            missing.add("category");
        }
        if (draft.getPrice() == null || draft.getPrice().compareTo(BigDecimal.ZERO) <= 0) {
            missing.add("price");
        }
        if (draft.getStock() == null || draft.getStock() < 0) {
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

    private String appendMissingHint(String reply, List<String> missingFields) {
        if (reply.contains("补充") || reply.contains("还需要") || reply.contains("缺少")) {
            return reply;
        }
        String labels = missingFields.stream().map(AiMerchantChatService::fieldLabel)
                .reduce((left, right) -> left + "、" + right).orElse("");
        return reply + "\n\n还需要补充：" + labels + "。";
    }

    private String appendConfirmHint(String reply) {
        if (reply.contains("确认")) {
            return reply;
        }
        return reply + "\n\n商品信息已整理好，请在下方确认卡中检查并提交。";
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

    private void streamDeltas(SseEmitter emitter, AtomicBoolean closed, String reply) {
        if (reply == null || reply.isEmpty()) {
            return;
        }
        int size = 6;
        int chunks = (reply.length() + size - 1) / size;
        long delay = Math.max(12L, Math.min(55L, 1600L / Math.max(1, chunks)));
        int index = 0;
        while (index < reply.length() && !closed.get()) {
            int end = Math.min(reply.length(), index + size);
            if (end < reply.length() && Character.isHighSurrogate(reply.charAt(end - 1))) {
                end++;
            }
            String chunk = reply.substring(index, end);
            send(emitter, closed, "delta", Map.of("content", chunk));
            index = end;
            if (index < reply.length() && !closed.get()) {
                try {
                    Thread.sleep(delay);
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                    break;
                }
            }
        }
    }

    private void send(SseEmitter emitter, AtomicBoolean closed, String event, Object data) {
        if (closed.get()) {
            return;
        }
        try {
            emitter.send(SseEmitter.event().name(event).data(data));
        } catch (Exception ex) {
            closed.set(true);
        }
    }

    private AiChatUsageVO readUsage(JsonNode usage, String model) {
        if (usage == null || !usage.isObject()) {
            return null;
        }
        Integer prompt = usage.hasNonNull("promptTokens") ? usage.path("promptTokens").asInt() : null;
        Integer completion = usage.hasNonNull("completionTokens") ? usage.path("completionTokens").asInt() : null;
        Integer total = usage.hasNonNull("totalTokens") ? usage.path("totalTokens").asInt() : null;
        BigDecimal cost = usage.hasNonNull("estimatedCost") ? usage.path("estimatedCost").decimalValue() : null;
        String usageModel = usage.path("model").asText(model);
        return AiChatUsageVO.builder()
                .promptTokens(prompt)
                .completionTokens(completion)
                .totalTokens(total)
                .estimatedCost(cost)
                .model(usageModel)
                .build();
    }

    private static List<String> readStringList(JsonNode node) {
        if (node == null || node.isNull() || node.isMissingNode()) {
            return List.of();
        }
        if (node.isArray()) {
            List<String> values = new ArrayList<>();
            for (JsonNode item : node) {
                String value = item.asText("").trim();
                if (!value.isEmpty()) {
                    values.add(value);
                }
            }
            return values;
        }
        String text = node.asText("").trim();
        if (text.isEmpty()) {
            return List.of();
        }
        List<String> values = new ArrayList<>();
        for (String part : text.split("[,，、]")) {
            String value = part.trim();
            if (!value.isEmpty()) {
                values.add(value);
            }
        }
        return values;
    }

    private static String firstText(JsonNode node, String field, String fallback) {
        JsonNode value = node.get(field);
        if (value == null || value.isNull()) {
            return fallback;
        }
        if (value.isArray()) {
            List<String> parts = new ArrayList<>();
            for (JsonNode item : value) {
                String text = item.asText("").trim();
                if (!text.isEmpty()) {
                    parts.add(text);
                }
            }
            return parts.isEmpty() ? fallback : String.join(",", parts);
        }
        String text = value.asText("").trim();
        return text.isEmpty() ? fallback : text;
    }

    private static BigDecimal firstDecimal(JsonNode node, BigDecimal fallback) {
        if (node == null || node.isNull()) {
            return fallback;
        }
        try {
            return new BigDecimal(node.asText()).setScale(2, RoundingMode.HALF_UP);
        } catch (Exception ex) {
            return fallback;
        }
    }

    private static Integer firstInt(JsonNode node, Integer fallback) {
        if (node == null || node.isNull()) {
            return fallback;
        }
        try {
            return Integer.valueOf(node.asText());
        } catch (Exception ex) {
            return fallback;
        }
    }

    private static String normalizeSeason(String value) {
        if (value == null || value.isBlank()) {
            return SeasonSuitability.ALL.name();
        }
        try {
            return SeasonSuitability.valueOf(value.trim().toUpperCase()).name();
        } catch (IllegalArgumentException ex) {
            return SeasonSuitability.ALL.name();
        }
    }

    private static String normalizeProductStatus(String value) {
        if (value == null || value.isBlank()) {
            return ProductStatus.ON_SALE.name();
        }
        try {
            return ProductStatus.valueOf(value.trim().toUpperCase()).name();
        } catch (IllegalArgumentException ex) {
            return ProductStatus.ON_SALE.name();
        }
    }

    private static boolean shouldTreatAsProduct(String message, AiProductDraftVO previous,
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

    private BigDecimal estimateCost(Integer prompt, Integer completion) {
        AppProperties.Pricing pricing = properties.getAi().getPricing();
        double cost = defaultInt(prompt) / 1000.0 * pricing.getInputPer1k()
                + defaultInt(completion) / 1000.0 * pricing.getOutputPer1k();
        return BigDecimal.valueOf(cost).setScale(6, RoundingMode.HALF_UP);
    }

    private static int defaultInt(Integer value) {
        return value == null ? 0 : value;
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String trim(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }

    private record MerchantResult(String reply, String intent, AiProductDraftVO draft,
                                  List<String> missingFields, List<String> suggestions,
                                  AiChatUsageVO usage, String model, boolean degraded,
                                  String degradedStage, String fallbackReason, String requestId,
                                  int llmCalls) {

        private MerchantResult withFallback(String stage, String reason) {
            return new MerchantResult(reply, intent, draft, missingFields, suggestions, usage,
                    model, true, stage, reason, requestId, llmCalls);
        }
    }
}
