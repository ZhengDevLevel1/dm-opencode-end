package com.flower.mall.module.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flower.mall.module.ai.service.AiConversationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AiKnowledgeScopeIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AiConversationService conversationService;

    @Test
    void knowledgeDocumentScopesAreValidatedAndPersisted() throws Exception {
        String token = login("admin", "admin123");
        String body = """
                {"title":"履约范围测试文档","category":"花材知识",
                 "assistantScopes":["FULFILLMENT","MALL","FULFILLMENT"],
                 "content":"玫瑰到店后斜剪根部并保持水质清洁。","source":"测试","enabled":true}
                """;

        MvcResult created = mockMvc.perform(post("/api/admin/ai/knowledge")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.category").value("花材知识"))
                .andExpect(jsonPath("$.data.assistantScopes.length()").value(2))
                .andExpect(jsonPath("$.data.assistantScopes[0]").value("FULFILLMENT"))
                .andExpect(jsonPath("$.data.assistantScopes[1]").value("MALL"))
                .andReturn();
        long id = idFrom(created);

        mockMvc.perform(get("/api/admin/ai/knowledge")
                        .header("Authorization", "Bearer " + token)
                        .param("keyword", "履约范围测试文档"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(id))
                .andExpect(jsonPath("$.data[0].assistantScopes[0]").value("FULFILLMENT"));

        mockMvc.perform(post("/api/admin/ai/knowledge")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"旧分类已移除","category":"花语","assistantScopes":["MALL"],
                                 "content":"内容","enabled":true}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/admin/ai/knowledge")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"空范围","category":"花材知识","assistantScopes":[],
                                 "content":"内容","enabled":true}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/admin/ai/knowledge")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"非法范围","category":"花材知识","assistantScopes":["UNKNOWN"],
                                 "content":"内容","enabled":true}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void allKnowledgeCategoriesAreAccepted() throws Exception {
        String token = login("admin", "admin123");
        List<String> categories = List.of(
                "选花搭配", "订单服务", "配送签收", "花材验收", "制作打包",
                "异常处理", "商品运营", "花材知识", "经营分析", "合规话术");
        for (String category : categories) {
            mockMvc.perform(post("/api/admin/ai/knowledge")
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"title":"分类校验-%s","category":"%s","assistantScopes":["MALL"],
                                     "content":"内容","enabled":true}
                                    """.formatted(category, category)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.category").value(category));
        }
    }

    @Test
    void staffConversationsAreSeparatedAndShowCitationsWithoutUsage() throws Exception {
        String staffToken = login("staff", "staff123");
        String customerToken = login("customer", "customer123");

        long staffConversationId = createConversation("/api/staff/ai/conversations", staffToken);
        long floristConversationId = createConversation("/api/public/ai/conversations", staffToken);

        mockMvc.perform(get("/api/staff/ai/conversations")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(staffConversationId));

        mockMvc.perform(get("/api/public/ai/conversations")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(floristConversationId));

        mockMvc.perform(get("/api/staff/ai/conversations/" + staffConversationId)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/public/ai/conversations/" + staffConversationId)
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isNotFound());

        conversationService.saveUserMessage(staffConversationId, "玫瑰到店后怎么养护？");
        conversationService.saveAssistantMessage(staffConversationId, "斜剪根部并每天换水。",
                null,
                """
                        {"items":[{"documentId":2,"title":"玫瑰养护","category":"花材知识","snippet":"每天换水"}]}
                        """,
                """
                        {"items":["需要加保鲜剂吗？","叶子要一起剪吗？","配送前怎么保湿？"]}
                        """,
                """
                        {"promptTokens":10,"completionTokens":6,"totalTokens":16,
                         "estimatedCost":0.0009,"model":"deepseek-chat"}
                        """,
                "deepseek-chat", false, "COMPLETE");

        mockMvc.perform(get("/api/staff/ai/conversations/" + staffConversationId)
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages[1].citations[0].title").value("玫瑰养护"))
                .andExpect(jsonPath("$.data.messages[1].suggestedQuestions[0]").value("需要加保鲜剂吗？"))
                .andExpect(jsonPath("$.data.messages[1].usage").doesNotExist())
                .andExpect(jsonPath("$.data.messages[1].model").doesNotExist());
    }

    @Test
    void adminCanSeeUsageInOwnStaffConversation() throws Exception {
        String adminToken = login("admin", "admin123");
        long conversationId = createConversation("/api/staff/ai/conversations", adminToken);

        conversationService.saveUserMessage(conversationId, "配送超时怎么处理？");
        conversationService.saveAssistantMessage(conversationId, "先联系客户说明情况并给出新的送达时间。",
                null,
                """
                        {"items":[{"documentId":8,"title":"配送售后","category":"订单服务","snippet":"提前沟通"}]}
                        """,
                null,
                """
                        {"promptTokens":1200,"completionTokens":331,"totalTokens":1531,
                         "estimatedCost":0.002676,"model":"deepseek-flash"}
                        """,
                "deepseek-flash", false, "COMPLETE");

        mockMvc.perform(get("/api/staff/ai/conversations/" + conversationId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages[1].citations[0].title").value("配送售后"))
                .andExpect(jsonPath("$.data.messages[1].usage.totalTokens").value(1531))
                .andExpect(jsonPath("$.data.messages[1].usage.estimatedCost").value(0.002676))
                .andExpect(jsonPath("$.data.messages[1].model").value("deepseek-flash"));
    }

    private long createConversation(String path, String token) throws Exception {
        MvcResult result = mockMvc.perform(post(path)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("新的对话"))
                .andReturn();
        return idFrom(result);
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
