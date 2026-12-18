package com.flower.ai.service;

import com.flower.ai.client.DeepSeekClient;
import com.flower.ai.config.AiServiceProperties;
import com.flower.ai.support.AiServiceException;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.math.BigDecimal;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

@Service
public class ChatService {

    private static final Logger log = LoggerFactory.getLogger(ChatService.class);

    private final RetrievalService retrievalService;
    private final DeepSeekClient deepSeekClient;
    private final SuggestionService suggestionService;
    private final AiServiceProperties properties;
    private final ExecutorService executor = Executors.newFixedThreadPool(8);

    public ChatService(RetrievalService retrievalService,
                       DeepSeekClient deepSeekClient,
                       SuggestionService suggestionService,
                       AiServiceProperties properties) {
        this.retrievalService = retrievalService;
        this.deepSeekClient = deepSeekClient;
        this.suggestionService = suggestionService;
        this.properties = properties;
    }

    @PreDestroy
    public void shutdown() {
        executor.shutdownNow();
    }

    public void stream(ChatRequest request, SseEmitter emitter) {
        executor.submit(() -> streamWorker(request, emitter));
    }

    private void streamWorker(ChatRequest request, SseEmitter emitter) {
        String requestId = "ai-" + UUID.randomUUID();
        try {
            String assistantScope = normalizeScope(request.assistantScope());
            boolean fulfillment = "FULFILLMENT".equals(assistantScope);
            RetrievalService.ProductRetrieval productRetrieval = fulfillment
                    ? new RetrievalService.ProductRetrieval(List.of(), 0, 0)
                    : retrievalService.retrieveProductsWithTrace(request.message(), 5);
            List<RetrievalService.ProductHit> products = productRetrieval.hits();
            RetrievalService.KnowledgeRetrieval knowledgeRetrieval = retrievalService.retrieveKnowledgeWithTrace(
                    request.message(), fulfillment ? 5 : 3, assistantScope);
            List<RetrievalService.KnowledgeHit> knowledge = knowledgeRetrieval.hits();
            int embeddingCalls = productRetrieval.embeddingCalls() + knowledgeRetrieval.embeddingCalls();
            int rerankCalls = productRetrieval.rerankCalls();

            boolean available = deepSeekClient.available();
            send(emitter, "meta", Map.of(
                    "requestId", requestId,
                    "model", available ? properties.getDeepseek().getChatModel() : "fallback",
                    "degraded", !available));

            List<Map<String, String>> messages = buildMessages(request, products, knowledge, fulfillment);
            List<String> productNames = products.stream()
                    .map(RetrievalService.ProductHit::name)
                    .filter(name -> name != null && !name.isBlank())
                    .limit(4)
                    .toList();
            boolean maybeFlower = QuestionAdmission.fallbackCategory(request.message())
                    == QuestionAdmission.Category.FLOWER;
            StringBuilder answerBuffer = new StringBuilder();
            boolean flowerAnswer = maybeFlower;
            int promptTokens = 0;
            int completionTokens = 0;
            int llmCalls = 0;
            BigDecimal estimatedCost = BigDecimal.ZERO;
            String usageModel = "fallback";

            if (available) {
                boolean[] delivered = {false};
                AdmissionStream admissionStream = new AdmissionStream(
                        emitter, products, knowledge, request.message(), !fulfillment);
                DeepSeekClient.Completion completion = null;
                try {
                    completion = deepSeekClient.stream(
                            messages, 0.5, 900,
                            delta -> {
                                delivered[0] = true;
                                answerBuffer.append(delta);
                                admissionStream.onDelta(delta);
                            });
                } catch (AiServiceException ex) {
                    log.warn("DeepSeek chat failed, switching to local answer: {}", ex.getMessage());
                }
                if (delivered[0]) {
                    admissionStream.finish();
                }
                flowerAnswer = !delivered[0] || admissionStream.isFlower();
                int modelCalls = completion != null ? 1 : 0;
                if (completion != null) {
                    promptTokens = completion.promptTokens();
                    completionTokens = completion.completionTokens();
                    estimatedCost = completion.estimatedCost();
                    usageModel = completion.model();
                } else {
                    send(emitter, "meta", Map.of(
                            "requestId", requestId,
                            "model", "fallback",
                            "degraded", true));
                    if (delivered[0]) {
                        String note = "\n\n（AI 服务暂时不可用，以上内容可能不完整。）";
                        send(emitter, "delta", Map.of("content", note));
                        answerBuffer.append(note);
                    } else {
                        flowerAnswer = streamFallback(emitter, request.message(), products, knowledge,
                                fulfillment, answerBuffer);
                    }
                }
                llmCalls = modelCalls;
            } else {
                flowerAnswer = streamFallback(emitter, request.message(), products, knowledge,
                        fulfillment, answerBuffer);
            }

            QuestionAdmission.Parsed parsedAnswer = QuestionAdmission.parseLeading(
                    answerBuffer.toString());
            String answerText = parsedAnswer == null ? answerBuffer.toString() : parsedAnswer.content();
            if (!fulfillment && flowerAnswer) {
                String factNote = FactGuard.mallPriceNote(answerText, request.message(),
                        userHistory(request.history()), products);
                if (factNote != null && !factNote.isBlank()) {
                    String suffix = "\n\n" + factNote;
                    send(emitter, "delta", Map.of("content", suffix));
                    answerBuffer.append(suffix);
                    answerText = answerText + suffix;
                }
            }
            boolean wantsSuggestions = fulfillment || flowerAnswer;
            SuggestionService.SuggestionResult suggestions = wantsSuggestions
                    ? resolveSuggestions(request.message(), dialogLines(request.history()),
                    productNames, answerText, assistantScope)
                    : null;
            if (suggestions != null && !suggestions.questions().isEmpty()) {
                send(emitter, "suggestions", Map.of("items", suggestions.questions()));
            }
            if (suggestions != null) {
                promptTokens += suggestions.promptTokens();
                completionTokens += suggestions.completionTokens();
                estimatedCost = estimatedCost.add(suggestions.estimatedCost());
                if (suggestions.model() != null && !"fallback".equals(suggestions.model())) {
                    llmCalls++;
                }
            }
            sendUsage(emitter, promptTokens, completionTokens, estimatedCost, usageModel,
                    llmCalls, embeddingCalls, rerankCalls);
            send(emitter, "done", Map.of("requestId", requestId));
            emitter.complete();
        } catch (Exception ex) {
            log.warn("AI chat failed: {}", ex.getMessage());
            try {
                send(emitter, "error", Map.of("message", "AI 服务暂时不可用，请稍后再试"));
                send(emitter, "done", Map.of("requestId", requestId, "degraded", true));
            } catch (Exception ignored) {
                // emitter may already be closed
            }
            emitter.complete();
        }
    }

    private SuggestionService.SuggestionResult resolveSuggestions(
            String question,
            List<String> historyLines,
            List<String> productNames,
            String answer,
            String assistantScope) {
        CompletableFuture<SuggestionService.SuggestionResult> future =
                suggestionService.suggest(question, historyLines, productNames, answer, assistantScope);
        try {
            return future.get(4, TimeUnit.SECONDS);
        } catch (Exception ex) {
            log.debug("Follow-up suggestion timed out: {}", ex.getMessage());
            return suggestionService.fallback(question, productNames, assistantScope, "追问生成超时");
        }
    }

    private List<String> userHistory(List<HistoryMessage> history) {
        if (history == null || history.isEmpty()) {
            return List.of();
        }
        List<String> lines = new ArrayList<>();
        for (HistoryMessage message : history) {
            if (message != null && "user".equalsIgnoreCase(message.role())
                    && message.content() != null && !message.content().isBlank()) {
                lines.add(message.content());
            }
        }
        return lines;
    }

    private List<String> dialogLines(List<HistoryMessage> history) {
        if (history == null || history.isEmpty()) {
            return List.of();
        }
        List<String> lines = new ArrayList<>();
        int start = Math.max(0, history.size() - 4);
        for (int i = start; i < history.size(); i++) {
            HistoryMessage message = history.get(i);
            if (message == null || message.content() == null || message.content().isBlank()) {
                continue;
            }
            String role = "assistant".equalsIgnoreCase(message.role()) ? "助手" : "用户";
            String content = message.content().replace('\n', ' ').replace('\r', ' ').trim();
            if (content.length() > 180) {
                content = content.substring(0, 180) + "…";
            }
            lines.add(role + "：" + content);
        }
        return lines;
    }

    private void sendCards(SseEmitter emitter,
                           List<RetrievalService.ProductHit> products,
                           List<RetrievalService.KnowledgeHit> knowledge,
                           boolean includeProducts) {
        if (includeProducts) {
            send(emitter, "products", Map.of("items", products.stream().map(hit -> {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("productId", hit.productId());
                item.put("name", hit.name());
                item.put("category", hit.category());
                item.put("price", hit.price());
                item.put("ratingAvg", hit.ratingAvg());
                item.put("salesCount", hit.salesCount());
                item.put("reason", hit.reason());
                return item;
            }).toList()));
        }
        send(emitter, "citations", Map.of("items", knowledge.stream().map(hit -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("documentId", hit.documentId());
            item.put("title", hit.title());
            item.put("category", hit.category());
            item.put("source", hit.source());
            item.put("snippet", snippet(hit.content()));
            return item;
        }).toList()));
    }

    private List<Map<String, String>> buildMessages(ChatRequest request,
                                                    List<RetrievalService.ProductHit> products,
                                                    List<RetrievalService.KnowledgeHit> knowledge,
                                                    boolean fulfillment) {
        List<Map<String, String>> messages = new ArrayList<>();
        StringBuilder system = new StringBuilder();
        if (fulfillment) {
            system.append("你是花屿花店的 AI 履约助手，服务对象是花店员工。")
                    .append("回答范围包括花材验收与养护、制作打包、配送签收、异常处理和售后履约。")
                    .append("回答前先做问题准入判断，第一行只输出一个标签，标签不会展示给用户，正文从第二行开始：")
                    .append("\n[[FLOWER]]：与花店履约相关，正常回答。")
                    .append("\n[[OFF_TOPIC_SMALL]]：与花店无关，但一两句话就能回答；只简短回答，不展开。")
                    .append("\n[[OFF_TOPIC_LARGE]]：与花店无关且需要较多检索、推理或生成；不要处理原问题，也不要给出答案、步骤、代码、资料或长篇解释。只写一句自然、礼貌、口语化的边界说明，再用一句顺势引导回花材养护、制作、配送、签收或售后履约话题。")
                    .append("\n[[FLOWER]] 回答要求：优先依据知识库，不要推荐商品，不要编造库存、价格、订单或客户信息；知识库没有时明确说明，并给出安全可执行的通用处理建议；控制在 250 字以内，可以分点，但不要输出 JSON。")
                    .append("\n标签必须是输出的第一个字符，前面不要加“好的”“当然”等任何内容。")
                    .append("\n下面的知识库只用于 [[FLOWER]] 问题；无关问题不要引用。");
        } else {
            system.append("你是花屿花店的 AI 挑花顾问，回答要温暖、具体、可执行。")
                    .append("服务范围包括选花、花束搭配、花语、花材养护、绿植、送花场景、配送、订单和售后。")
                    .append("回答前先做问题准入判断，第一行只输出一个标签，标签不会展示给用户，正文从第二行开始：")
                    .append("\n[[FLOWER]]：与花店相关，正常回答。")
                    .append("\n[[OFF_TOPIC_SMALL]]：与花店无关，但一两句话就能回答；只简短回答，不展开，不推荐商品。")
                    .append("\n[[OFF_TOPIC_LARGE]]：与花店无关且需要较多检索、推理或生成；不要处理原问题，也不要给出答案、步骤、代码、资料或长篇解释。只写一句自然、礼貌、口语化的边界说明，再用一句顺势引导回选花、花材养护、花束搭配、花语、订单等花店话题。")
                    .append("\n拒答要求：不要使用“无法回答”“不能回答”等生硬说法；结合用户原话、语气和场景生成，不要千篇一律；可以带一点亲和语气；参考最近对话，避免连续使用相同句式；不要解释判断规则，不要提及标签。")
                    .append("\n[[FLOWER]] 回答要求：优先推荐店内真实在售商品，不要编造花材、价格、库存或销量；如提及价格，只能使用上方可推荐商品中列出的价格或用户明确给出的预算，不要编造折扣价、活动价或包邮价；商品卡片和商品详情页是最终依据；养护、配送、售后先参考知识库；控制在 200 字以内，可以分点，但不要输出 JSON。")
                    .append("\n判断示例：用户说“帮我写一个快速排序算法” -> [[OFF_TOPIC_LARGE]]；用户说“1+1 等于几” -> [[OFF_TOPIC_SMALL]]；用户说“送女朋友生日花” -> [[FLOWER]]。")
                    .append("\n标签必须是输出的第一个字符，前面不要加“好的”“当然”等任何内容；如果问题需要写代码、写论文、做复杂分析、长文翻译、专业咨询、复杂计算或多步骤推理，即使你能回答，也必须标为 [[OFF_TOPIC_LARGE]]。")
                    .append("\n下面的商品和知识库只用于 [[FLOWER]] 问题；无关问题不要引用。");
            if (!products.isEmpty()) {
                system.append("\n可推荐商品：");
                for (RetrievalService.ProductHit product : products) {
                    system.append("\n- ").append(product.name())
                            .append("（").append(product.category()).append("，¥").append(product.price())
                            .append("，销量 ").append(product.salesCount()).append("）");
                }
            }
        }
        if (!knowledge.isEmpty()) {
            system.append("\n知识库参考：");
            for (RetrievalService.KnowledgeHit hit : knowledge) {
                system.append("\n- ").append(hit.title()).append("：").append(snippet(hit.content()));
            }
        }
        messages.add(Map.of("role", "system", "content", system.toString()));
        if (request.history() != null && !request.history().isEmpty()) {
            int maxMessages = Math.max(1, properties.getChatContextMaxMessages());
            int maxChars = Math.max(1000, properties.getChatContextMaxChars());
            int start = Math.max(0, request.history().size() - maxMessages);
            Deque<Map<String, String>> selected = new ArrayDeque<>();
            int chars = 0;
            for (int i = request.history().size() - 1; i >= start; i--) {
                HistoryMessage history = request.history().get(i);
                if (history == null || history.content() == null || history.content().isBlank()) {
                    continue;
                }
                if (!selected.isEmpty() && chars + history.content().length() > maxChars) {
                    break;
                }
                String role = "assistant".equalsIgnoreCase(history.role()) ? "assistant" : "user";
                selected.addFirst(Map.of("role", role, "content", history.content()));
                chars += history.content().length();
            }
            messages.addAll(selected);
        }
        messages.add(Map.of("role", "user", "content", request.message() == null ? "" : request.message()));
        return messages;
    }

    private boolean streamFallback(SseEmitter emitter,
                                   String message,
                                   List<RetrievalService.ProductHit> products,
                                   List<RetrievalService.KnowledgeHit> knowledge,
                                   boolean fulfillment,
                                   StringBuilder answerBuffer) {
        QuestionAdmission.Category category = QuestionAdmission.fallbackCategory(message);
        String answer = switch (category) {
            case FLOWER -> fallbackAnswer(products, knowledge, fulfillment);
            case OFF_TOPIC_SMALL -> "这个问题与花店无关，当前 AI 服务暂时不可用，我先简短回应："
                    + "暂时无法准确回答这个计算或小问题。如果你想了解选花、搭配、养护或配送，我可以继续帮你。";
            case OFF_TOPIC_LARGE -> "这个问题超出了花店服务范围，我没办法帮你处理。"
                    + "如果你想选花、搭配花束，或者了解养护和配送，我很乐意继续帮你。";
        };
        String tagged = "[[" + category.name() + "]]\n" + answer;
        AdmissionStream admission = new AdmissionStream(
                emitter, products, knowledge, message, !fulfillment);
        admission.onDelta(tagged);
        admission.finish();
        answerBuffer.append(tagged);
        return admission.isFlower();
    }

    private String fallbackAnswer(List<RetrievalService.ProductHit> products,
                                  List<RetrievalService.KnowledgeHit> knowledge,
                                  boolean fulfillment) {
        StringBuilder answer = new StringBuilder();
        if (fulfillment) {
            if (!knowledge.isEmpty()) {
                answer.append("我查到这些履约信息：");
                for (int i = 0; i < Math.min(2, knowledge.size()); i++) {
                    RetrievalService.KnowledgeHit hit = knowledge.get(i);
                    answer.append(i == 0 ? "\n- " : "\n- ")
                            .append(hit.title()).append("：").append(snippet(hit.content()));
                }
                answer.append("\n如需更准确的处理方式，请补充花材状态、配送方式或订单节点。");
            } else {
                answer.append("知识库暂未收录这个问题。建议先确认花材状态、订单节点和客户诉求，")
                        .append("再按门店履约流程处理；涉及退款或补发时保留照片和沟通记录。");
            }
            return answer.toString();
        }
        if (!products.isEmpty()) {
            answer.append("我先按店内当季热销为你挑了这几款：");
            for (int i = 0; i < Math.min(3, products.size()); i++) {
                RetrievalService.ProductHit product = products.get(i);
                answer.append(i == 0 ? "" : "、").append(product.name())
                        .append("（¥").append(product.price()).append("）");
            }
            answer.append("。你可以告诉我是送恋人、朋友还是长辈，我再帮你缩小范围。");
        } else {
            answer.append("我可以帮你挑花、搭配花束，也能回答养护和配送问题。告诉我收花人、预算和场合就可以。");
        }
        if (!knowledge.isEmpty()) {
            answer.append("\n\n小贴士：").append(snippet(knowledge.get(0).content()));
        }
        return answer.toString();
    }

    private void sendUsage(SseEmitter emitter, int promptTokens, int completionTokens,
                           BigDecimal estimatedCost, String model, int llmCalls,
                           int embeddingCalls, int rerankCalls) {
        int total = promptTokens + completionTokens;
        send(emitter, "usage", Map.of(
                "promptTokens", promptTokens,
                "completionTokens", completionTokens,
                "totalTokens", total,
                "estimatedCost", estimatedCost,
                "model", model,
                "llmCalls", llmCalls,
                "embeddingCalls", embeddingCalls,
                "rerankCalls", rerankCalls));
    }

    private void send(SseEmitter emitter, String name, Object data) {
        try {
            emitter.send(SseEmitter.event().name(name).data(data));
        } catch (Exception ex) {
            throw new IllegalStateException("SSE 发送失败: " + ex.getMessage(), ex);
        }
    }

    private static String snippet(String content) {
        if (content == null) {
            return "";
        }
        String normalized = content.replace('\n', ' ').trim();
        return normalized.length() <= 160 ? normalized : normalized.substring(0, 160) + "…";
    }

    private final class AdmissionStream {

        private final SseEmitter emitter;
        private final List<RetrievalService.ProductHit> products;
        private final List<RetrievalService.KnowledgeHit> knowledge;
        private final String question;
        private final boolean includeProducts;
        private final StringBuilder pending = new StringBuilder();
        private QuestionAdmission.Category category;

        private AdmissionStream(SseEmitter emitter,
                                List<RetrievalService.ProductHit> products,
                                List<RetrievalService.KnowledgeHit> knowledge,
                                String question,
                                boolean includeProducts) {
            this.emitter = emitter;
            this.products = products;
            this.knowledge = knowledge;
            this.question = question;
            this.includeProducts = includeProducts;
        }

        private void onDelta(String delta) {
            if (delta == null || delta.isEmpty()) {
                return;
            }
            if (category != null) {
                sendDelta(delta);
                return;
            }
            pending.append(delta);
            QuestionAdmission.Parsed parsed = QuestionAdmission.parseLeading(pending.toString());
            if (parsed == null) {
                return;
            }
            QuestionAdmission.Category fallback = QuestionAdmission.fallbackCategory(question);
            category = parsed.category() == QuestionAdmission.Category.FLOWER
                    && fallback != QuestionAdmission.Category.FLOWER
                    ? fallback : parsed.category();
            if (category == QuestionAdmission.Category.FLOWER) {
                sendCards(emitter, products, knowledge, includeProducts);
            }
            if (!parsed.content().isEmpty()) {
                sendDelta(parsed.content());
            }
        }

        private void finish() {
            if (category != null) {
                return;
            }
            String text = pending.toString();
            if (text.isBlank()) {
                return;
            }
            String trimmed = text.stripLeading();
            if (trimmed.startsWith("[[")) {
                int lineEnd = trimmed.indexOf('\n');
                if (lineEnd < 0) {
                    return;
                }
                text = trimmed.substring(lineEnd + 1);
                if (text.isBlank()) {
                    return;
                }
            }
            category = QuestionAdmission.fallbackCategory(question);
            if (category == QuestionAdmission.Category.FLOWER) {
                sendCards(emitter, products, knowledge, includeProducts);
            }
            sendDelta(text);
        }

        private void sendDelta(String content) {
            if (content != null && !content.isEmpty()) {
                ChatService.this.send(emitter, "delta", Map.of("content", content));
            }
        }

        private boolean isFlower() {
            return category == QuestionAdmission.Category.FLOWER;
        }
    }

    private static String normalizeScope(String assistantScope) {
        if (assistantScope == null || assistantScope.isBlank()) {
            return "MALL";
        }
        String scope = assistantScope.trim().toUpperCase();
        return switch (scope) {
            case "MALL", "FULFILLMENT", "MANAGEMENT" -> scope;
            default -> "MALL";
        };
    }

    public record ChatRequest(String message, String scene, String sessionId,
                              List<HistoryMessage> history, Long userId, String userRole,
                              String assistantScope) {
    }

    public record HistoryMessage(String role, String content) {
    }
}
