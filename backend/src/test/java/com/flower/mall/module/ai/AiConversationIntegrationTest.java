package com.flower.mall.module.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.module.ai.service.AiConversationService;
import com.flower.mall.module.ai.service.AiMerchantChatService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.AopTestUtils;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AiConversationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AiConversationService conversationService;

    @Autowired
    private AiMerchantChatService merchantChatService;

    @Test
    void customerConversationLifecycleFiltersAdminOnlyData() throws Exception {
        String token = login("customer", "customer123");
        long id = createConversation(token);

        mockMvc.perform(get("/api/public/ai/conversations")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(id))
                .andExpect(jsonPath("$.data[0].title").value("新的对话"))
                .andExpect(jsonPath("$.data[0].pinned").value(false));

        mockMvc.perform(put("/api/public/ai/conversations/" + id)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"母亲生日花束"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("母亲生日花束"));

        conversationService.saveUserMessage(id, "妈妈生日送什么花？");
        conversationService.saveAssistantMessage(id, "可以看看康乃馨花束。",
                """
                        {"items":[{"productId":8,"name":"温柔康乃馨","category":"鲜花","price":128}]}
                        """,
                """
                        {"items":[{"documentId":1,"title":"康乃馨花语","category":"花语","snippet":"感恩与祝福"}]}
                        """,
                """
                        {"items":["需要搭配贺卡吗？","预算大概多少？","需要当天送达吗？"]}
                        """,
                """
                        {"promptTokens":12,"completionTokens":8,"totalTokens":20,
                         "estimatedCost":0.0012,"model":"deepseek-chat"}
                        """,
                "deepseek-chat", false, "COMPLETE");

        mockMvc.perform(get("/api/public/ai/conversations/" + id)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.title").value("母亲生日花束"))
                .andExpect(jsonPath("$.data.messages[0].role").value("user"))
                .andExpect(jsonPath("$.data.messages[1].content").value("可以看看康乃馨花束。"))
                .andExpect(jsonPath("$.data.messages[1].products[0].productId").value(8))
                .andExpect(jsonPath("$.data.messages[1].suggestedQuestions[0]").value("需要搭配贺卡吗？"))
                .andExpect(jsonPath("$.data.messages[1].citations").doesNotExist())
                .andExpect(jsonPath("$.data.messages[1].usage").doesNotExist())
                .andExpect(jsonPath("$.data.messages[1].model").doesNotExist());

        mockMvc.perform(post("/api/public/ai/conversations/batch-pin")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"ids":[%d],"pinned":true}
                                """.formatted(id)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.count").value(1));

        mockMvc.perform(get("/api/public/ai/conversations")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].pinned").value(true));

        mockMvc.perform(delete("/api/public/ai/conversations/" + id)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/public/ai/conversations/" + id)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound());
    }

    @Test
    void merchantConversationsAreSeparatedFromFloristConversations() throws Exception {
        String token = login("admin", "admin123");
        long floristId = createConversation(token);
        long merchantId = createMerchantConversation(token);

        mockMvc.perform(get("/api/public/ai/conversations")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(floristId))
                .andExpect(jsonPath("$.data.length()").value(1));

        mockMvc.perform(get("/api/admin/ai/merchant/conversations")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(merchantId))
                .andExpect(jsonPath("$.data.length()").value(1));

        mockMvc.perform(get("/api/public/ai/conversations/" + merchantId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/admin/ai/merchant/conversations/" + floristId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound());
    }

    @Test
    void merchantDraftCanOnlyBeConfirmedOnce() throws Exception {
        String token = login("admin", "admin123");
        long conversationId = createMerchantConversation(token);
        String draftJson = """
                {"draftStatus":"DRAFT","name":"AI 测试花束","category":"鲜花","price":199.00,
                 "stock":10,"seasonSuitability":"ALL","productStatus":"ON_SALE"}
                """;
        Long messageId = conversationService.saveAssistantMessage(conversationId,
                "商品信息已整理好，请在下方确认卡中检查并提交。",
                null, null, null, null, "deepseek-chat", draftJson, false, "COMPLETE");
        assertThat(messageId).isNotNull();

        String body = """
                {"name":"AI 测试花束","category":"鲜花","price":199.00,"stock":10,
                 "seasonSuitability":"ALL","status":"ON_SALE","occasionTags":"生日"}
                """;

        mockMvc.perform(post("/api/admin/ai/merchant/messages/" + messageId + "/confirm-product")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("AI 测试花束"))
                .andExpect(jsonPath("$.data.id").isNumber());

        mockMvc.perform(post("/api/admin/ai/merchant/messages/" + messageId + "/confirm-product")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/admin/ai/merchant/conversations/" + conversationId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages[0].productDraft.draftStatus").value("CREATED"))
                .andExpect(jsonPath("$.data.messages[0].productDraft.productId").isNumber());
    }

    @Test
    void discardedMerchantDraftCannotBeConfirmedOrReused() throws Exception {
        String token = login("admin", "admin123");
        long conversationId = createMerchantConversation(token);
        String draftJson = """
                {"draftStatus":"DRAFT","name":"待放弃花束","category":"鲜花","price":99.00,
                 "stock":4,"seasonSuitability":"ALL","productStatus":"ON_SALE"}
                """;
        Long messageId = conversationService.saveAssistantMessage(conversationId,
                "商品信息已整理好，请确认。",
                null, null, null, null, "deepseek-chat", draftJson, false, "COMPLETE");
        assertThat(messageId).isNotNull();

        mockMvc.perform(post("/api/admin/ai/merchant/messages/" + messageId + "/discard-draft")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/admin/ai/merchant/messages/" + messageId + "/discard-draft")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/ai/merchant/conversations/" + conversationId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages[0].productDraft.draftStatus").value("DISCARDED"));

        String body = """
                {"name":"待放弃花束","category":"鲜花","price":99.00,"stock":4,
                 "seasonSuitability":"ALL","status":"ON_SALE"}
                """;
        mockMvc.perform(post("/api/admin/ai/merchant/messages/" + messageId + "/confirm-product")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict());

        Object targetService = AopTestUtils.getTargetObject(merchantChatService);
        Object previous = ReflectionTestUtils.invokeMethod(
                targetService, "previousDraft", conversationId);
        assertThat(previous).isNull();

        Long createdId = conversationService.saveAssistantMessage(conversationId,
                "已创建商品。",
                null, null, null, null, "deepseek-chat",
                """
                        {"draftStatus":"CREATED","productId":999,"name":"已完成花束"}
                        """, false, "COMPLETE");
        mockMvc.perform(post("/api/admin/ai/merchant/messages/" + createdId + "/discard-draft")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict());
    }

    @Test
    void anonymousConversationsAreScopedBySignedSessionKey() throws Exception {
        String sessionA = issueAnonymousSession();
        String sessionB = issueAnonymousSession();
        long id = createAnonymousConversation(sessionA);

        mockMvc.perform(get("/api/public/ai/conversations")
                        .header("X-Session-Id", sessionA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(id));

        mockMvc.perform(get("/api/public/ai/conversations/" + id)
                        .header("X-Session-Id", sessionA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.id").value(id));

        mockMvc.perform(get("/api/public/ai/conversations/" + id)
                        .header("X-Session-Id", sessionB))
                .andExpect(status().isForbidden());
    }

    @Test
    void anonymousSessionMustBeIssuedByServer() throws Exception {
        String session = issueAnonymousSession();
        assertThat(session).hasSizeLessThanOrEqualTo(64);
        assertThat(session).startsWith("as1.");

        mockMvc.perform(get("/api/public/ai/conversations"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(10006));

        mockMvc.perform(get("/api/public/ai/conversations")
                        .header("X-Session-Id", "client-chosen-session"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(10006));

        int signatureStart = session.lastIndexOf('.') + 1;
        String tampered = session.substring(0, signatureStart)
                + (session.charAt(signatureStart) == 'A' ? "B" : "A")
                + session.substring(signatureStart + 1);
        mockMvc.perform(get("/api/public/ai/conversations")
                        .header("X-Session-Id", tampered))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(10006));

        mockMvc.perform(post("/api/public/ai/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"推荐一束生日花","sessionId":"client-chosen-session"}
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(10006));

        mockMvc.perform(post("/api/public/ai/chat")
                        .header("X-Session-Id", session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"推荐一束生日花","sessionId":"client-chosen-session"}
                                """))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value(10005));
    }

    @Test
    void adminCanReadCitationsUsageAndModel() throws Exception {
        String token = login("admin", "admin123");
        long id = createConversation(token);
        conversationService.saveUserMessage(id, "玫瑰怎么养护？");
        conversationService.saveAssistantMessage(id, "斜剪根部并保持水质清洁。",
                null,
                """
                        {"items":[{"documentId":2,"title":"玫瑰养护","category":"养护","snippet":"每天换水"}]}
                        """,
                """
                        {"items":["需要每天换水吗？","可以加保鲜剂吗？","叶子要一起剪吗？"]}
                        """,
                """
                        {"promptTokens":10,"completionTokens":6,"totalTokens":16,
                         "estimatedCost":0.0009,"model":"deepseek-chat"}
                        """,
                "deepseek-chat", true, "COMPLETE");

        mockMvc.perform(get("/api/public/ai/conversations/" + id)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages[1].citations[0].title").value("玫瑰养护"))
                .andExpect(jsonPath("$.data.messages[1].suggestedQuestions[1]").value("可以加保鲜剂吗？"))
                .andExpect(jsonPath("$.data.messages[1].usage.totalTokens").value(16))
                .andExpect(jsonPath("$.data.messages[1].model").value("deepseek-chat"))
                .andExpect(jsonPath("$.data.messages[1].degraded").value(true));
    }

    private long createConversation(String token) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/public/ai/conversations")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("新的对话"))
                .andReturn();
        return idFrom(result);
    }

    private long createMerchantConversation(String token) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/admin/ai/merchant/conversations")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("新的对话"))
                .andReturn();
        return idFrom(result);
    }

    private long createAnonymousConversation(String sessionKey) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/public/ai/conversations")
                        .header("X-Session-Id", sessionKey))
                .andExpect(status().isOk())
                .andReturn();
        return idFrom(result);
    }

    private String issueAnonymousSession() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/public/ai/session"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sessionId").isString())
                .andExpect(jsonPath("$.data.expiresAt").exists())
                .andReturn();
        JsonNode root = objectMapper.readTree(
                result.getResponse().getContentAsString(StandardCharsets.UTF_8));
        return root.path("data").path("sessionId").asText();
    }

    private long idFrom(MvcResult result) throws Exception {
        JsonNode root = objectMapper.readTree(
                result.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertThat(root.path("data").path("id").asLong()).isPositive();
        return root.path("data").path("id").asLong();
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/common/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","password":"%s"}
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(
                result.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertThat(root.path("data").path("token").asText()).isNotBlank();
        return root.path("data").path("token").asText();
    }
}
