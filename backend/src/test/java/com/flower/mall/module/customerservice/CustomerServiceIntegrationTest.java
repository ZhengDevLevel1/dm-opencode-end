package com.flower.mall.module.customerservice;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CustomerServiceIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void customerCanSendProductAndOrderContext() throws Exception {
        String token = login("customer", "customer123");

        MvcResult initial = mockMvc.perform(get("/api/customer/service/conversation")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages.length()").value(0))
                .andExpect(jsonPath("$.data.conversation.userNickname").value("小玫"))
                .andReturn();
        long conversationId = dataId(initial, "conversation");

        mockMvc.perform(post("/api/customer/service/context")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"type":"PRODUCT","productId":1,"specName":"心动款 · 11枝",
                                 "wrapName":"雾面米白","quantity":2}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.id").value(conversationId))
                .andExpect(jsonPath("$.data.messages.length()").value(1))
                .andExpect(jsonPath("$.data.messages[0].messageType").value("PRODUCT"))
                .andExpect(jsonPath("$.data.messages[0].context.type").value("PRODUCT"))
                .andExpect(jsonPath("$.data.messages[0].context.productId").value(1))
                .andExpect(jsonPath("$.data.messages[0].context.name").value("经典红玫瑰礼盒·11朵"))
                .andExpect(jsonPath("$.data.messages[0].context.specName").value("心动款 · 11枝"))
                .andExpect(jsonPath("$.data.messages[0].context.wrapName").value("雾面米白"))
                .andExpect(jsonPath("$.data.messages[0].context.quantity").value(2));

        mockMvc.perform(post("/api/customer/service/context")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"type":"ORDER","orderId":1}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages.length()").value(2))
                .andExpect(jsonPath("$.data.messages[1].messageType").value("ORDER"))
                .andExpect(jsonPath("$.data.messages[1].context.orderNo").value("FL202605010001"))
                .andExpect(jsonPath("$.data.messages[1].context.statusLabel").value("已完成"))
                .andExpect(jsonPath("$.data.messages[1].context.items.length()").value(2));

        mockMvc.perform(post("/api/customer/service/messages")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"这款花可以明天上午送达吗？"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages.length()").value(3))
                .andExpect(jsonPath("$.data.messages[2].senderRole").value("CUSTOMER"))
                .andExpect(jsonPath("$.data.messages[2].content").value("这款花可以明天上午送达吗？"));

        String aliceToken = login("alice", "alice123");
        mockMvc.perform(post("/api/customer/service/context")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"type":"ORDER","orderId":1}
                                """))
                .andExpect(status().isNotFound());
    }

    @Test
    void staffLockIsExclusiveAndRepliesReachCustomer() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");
        String adminToken = login("admin", "admin123");

        mockMvc.perform(post("/api/customer/service/messages")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"请问我的花什么时候发货？"}
                                """))
                .andExpect(status().isOk());
        long conversationId = customerConversationId(customerToken);

        mockMvc.perform(get("/api/staff/service/conversations")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(conversationId))
                .andExpect(jsonPath("$.data[0].staffUnread").value(1))
                .andExpect(jsonPath("$.data[0].locked").value(false));

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/lock")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.locked").value(true))
                .andExpect(jsonPath("$.data.conversation.lockedByMe").value(true))
                .andExpect(jsonPath("$.data.conversation.lockedByName").value("花艺店员"))
                .andExpect(jsonPath("$.data.conversation.staffUnread").value(0));

        mockMvc.perform(get("/api/staff/service/conversations")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].locked").value(true))
                .andExpect(jsonPath("$.data[0].lockedByMe").value(false))
                .andExpect(jsonPath("$.data[0].lockedByName").value("花艺店员"));

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/lock")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9202));

        mockMvc.perform(get("/api/staff/service/conversations/" + conversationId + "/view")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.locked").value(true))
                .andExpect(jsonPath("$.data.conversation.lockedByMe").value(false))
                .andExpect(jsonPath("$.data.conversation.lockedByName").value("花艺店员"))
                .andExpect(jsonPath("$.data.messages.length()").value(1));

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/heartbeat")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.lockedByMe").value(true));

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/messages")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"今天下午会安排配送，请留意电话。"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages[1].senderRole").value("STAFF"))
                .andExpect(jsonPath("$.data.messages[1].senderName").value("花艺店员"));

        mockMvc.perform(get("/api/customer/service/unread")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(1));

        mockMvc.perform(get("/api/customer/service/conversation")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.customerUnread").value(0))
                .andExpect(jsonPath("$.data.messages[1].content")
                        .value("今天下午会安排配送，请留意电话。"));

        mockMvc.perform(get("/api/customer/service/unread")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(0));

        mockMvc.perform(delete("/api/staff/service/conversations/" + conversationId + "/lock")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/staff/service/conversations/" + conversationId)
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9203));

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/lock")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.lockedByMe").value(true));
    }

    @Test
    void adminCanViewAndTakeOverLockedConversation() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");
        String adminToken = login("admin", "admin123");

        mockMvc.perform(post("/api/customer/service/messages")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"请问可以改配送时间吗？"}
                                """))
                .andExpect(status().isOk());
        long conversationId = customerConversationId(customerToken);

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/lock")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.lockedByMe").value(true));

        mockMvc.perform(get("/api/staff/service/conversations/" + conversationId + "/view")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.lockedByMe").value(false))
                .andExpect(jsonPath("$.data.messages[0].content").value("请问可以改配送时间吗？"));

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/takeover")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/takeover")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.lockedByMe").value(true));

        mockMvc.perform(get("/api/staff/service/conversations/" + conversationId)
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9203));

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/messages")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"可以，请告诉我新的时间。"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages[1].senderRole").value("STAFF"));

        mockMvc.perform(get("/api/staff/service/conversations/" + conversationId + "/view")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.lockedByMe").value(false))
                .andExpect(jsonPath("$.data.messages[1].content").value("可以，请告诉我新的时间。"));
    }

    @Test
    void customerCanClearHistoryAndReleaseStaffLock() throws Exception {
        String customerToken = login("customer", "customer123");
        String staffToken = login("staff", "staff123");

        mockMvc.perform(post("/api/customer/service/messages")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"please clear me"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages.length()").value(1));
        long conversationId = customerConversationId(customerToken);

        mockMvc.perform(post("/api/staff/service/conversations/" + conversationId + "/lock")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.lockedByMe").value(true));

        mockMvc.perform(delete("/api/customer/service/conversation")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.id").value(conversationId))
                .andExpect(jsonPath("$.data.conversation.customerUnread").value(0))
                .andExpect(jsonPath("$.data.conversation.staffUnread").value(0))
                .andExpect(jsonPath("$.data.conversation.locked").value(false))
                .andExpect(jsonPath("$.data.messages.length()").value(0));

        mockMvc.perform(get("/api/staff/service/conversations")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        mockMvc.perform(get("/api/staff/service/conversations/" + conversationId)
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(9203));

        mockMvc.perform(post("/api/customer/service/messages")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"new question"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.conversation.id").value(conversationId))
                .andExpect(jsonPath("$.data.messages.length()").value(1))
                .andExpect(jsonPath("$.data.messages[0].content").value("new question"));
    }

    @Test
    void conversationsAreSeparatedByCustomerAndStaffCanSearch() throws Exception {
        String customerToken = login("customer", "customer123");
        String aliceToken = login("alice", "alice123");
        String staffToken = login("staff", "staff123");

        mockMvc.perform(post("/api/customer/service/messages")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"我想咨询玫瑰的养护。"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/customer/service/messages")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"请问百合什么时候到货？"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/staff/service/conversations")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));

        mockMvc.perform(get("/api/staff/service/conversations")
                        .header("Authorization", "Bearer " + staffToken)
                        .param("keyword", "爱丽丝"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].userNickname").value("爱丽丝"))
                .andExpect(jsonPath("$.data[0].lastMessagePreview").value("请问百合什么时候到货？"));
    }

    private long customerConversationId(String token) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/customer/service/conversation")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return dataId(result, "conversation");
    }

    private long dataId(MvcResult result, String field) throws Exception {
        JsonNode root = objectMapper.readTree(
                result.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertThat(root.path("data").path(field).path("id").asLong()).isPositive();
        return root.path("data").path(field).path("id").asLong();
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
