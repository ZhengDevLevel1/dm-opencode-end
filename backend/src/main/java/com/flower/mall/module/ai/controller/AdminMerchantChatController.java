package com.flower.mall.module.ai.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.ai.dto.AiConversationBatchRequest;
import com.flower.mall.module.ai.dto.AiConversationDetailVO;
import com.flower.mall.module.ai.dto.AiConversationRenameRequest;
import com.flower.mall.module.ai.dto.AiConversationVO;
import com.flower.mall.module.ai.dto.AiMerchantChatRequest;
import com.flower.mall.module.ai.service.AiConversationService;
import com.flower.mall.module.ai.service.AiMerchantChatService;
import com.flower.mall.module.log.annotation.OperationLogRecord;
import com.flower.mall.module.product.dto.ProductSaveRequest;
import com.flower.mall.module.product.dto.ProductVO;
import com.flower.mall.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.Map;

@Tag(name = "管理员-商家 AI 助手")
@RestController
@RequestMapping("/api/admin/ai/merchant")
@RequiredArgsConstructor
public class AdminMerchantChatController {

    private final AiMerchantChatService merchantChatService;
    private final AiConversationService conversationService;
    private final AppProperties properties;

    @Operation(summary = "商家 AI 助手流式问答")
    @PostMapping(value = "/chat", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter chat(@Valid @RequestBody AiMerchantChatRequest request) {
        AuthUser user = SecurityUtils.currentUser();
        SseEmitter emitter = new SseEmitter((long) properties.getAi().getChatTimeoutMs() + 5_000);
        merchantChatService.stream(request, user.getId(), user.getRole().name(), emitter);
        return emitter;
    }

    @Operation(summary = "查询商家 AI 对话列表")
    @GetMapping("/conversations")
    public ApiResponse<List<AiConversationVO>> conversations() {
        AuthUser user = SecurityUtils.currentUser();
        return ApiResponse.ok(conversationService.list(user.getId(), null,
                AiConversationService.SCENE_MERCHANT));
    }

    @Operation(summary = "新增商家 AI 对话")
    @PostMapping("/conversations")
    public ApiResponse<AiConversationVO> createConversation() {
        AuthUser user = SecurityUtils.currentUser();
        return ApiResponse.ok(conversationService.create(user.getId(), null,
                AiConversationService.SCENE_MERCHANT));
    }

    @Operation(summary = "查询商家 AI 对话详情")
    @GetMapping("/conversations/{id}")
    public ApiResponse<AiConversationDetailVO> conversation(@PathVariable Long id) {
        AuthUser user = SecurityUtils.currentUser();
        return ApiResponse.ok(conversationService.detail(id, user.getId(), null, true,
                AiConversationService.SCENE_MERCHANT));
    }

    @Operation(summary = "重命名商家 AI 对话")
    @PutMapping("/conversations/{id}")
    public ApiResponse<AiConversationVO> renameConversation(
            @PathVariable Long id,
            @Valid @RequestBody AiConversationRenameRequest body) {
        AuthUser user = SecurityUtils.currentUser();
        return ApiResponse.ok(conversationService.rename(id, user.getId(), null, body.getTitle(),
                AiConversationService.SCENE_MERCHANT));
    }

    @Operation(summary = "删除商家 AI 对话")
    @DeleteMapping("/conversations/{id}")
    public ApiResponse<Void> deleteConversation(@PathVariable Long id) {
        AuthUser user = SecurityUtils.currentUser();
        conversationService.delete(id, user.getId(), null, AiConversationService.SCENE_MERCHANT);
        return ApiResponse.ok();
    }

    @Operation(summary = "批量删除商家 AI 对话")
    @PostMapping("/conversations/batch-delete")
    public ApiResponse<Map<String, Integer>> batchDeleteConversations(
            @Valid @RequestBody AiConversationBatchRequest body) {
        AuthUser user = SecurityUtils.currentUser();
        int count = conversationService.batchDelete(body.getIds(), user.getId(), null,
                AiConversationService.SCENE_MERCHANT);
        return ApiResponse.ok(Map.of("count", count));
    }

    @Operation(summary = "批量置顶商家 AI 对话")
    @PostMapping("/conversations/batch-pin")
    public ApiResponse<Map<String, Integer>> batchPinConversations(
            @Valid @RequestBody AiConversationBatchRequest body) {
        AuthUser user = SecurityUtils.currentUser();
        boolean pinned = body.getPinned() == null || body.getPinned();
        int count = conversationService.batchPin(body.getIds(), user.getId(), null, pinned,
                AiConversationService.SCENE_MERCHANT);
        return ApiResponse.ok(Map.of("count", count));
    }

    @Operation(summary = "放弃商品草稿")
    @OperationLogRecord(module = "商家 AI 助手", operation = "放弃商品草稿")
    @PostMapping("/messages/{messageId}/discard-draft")
    public ApiResponse<Void> discardDraft(@PathVariable Long messageId) {
        AuthUser user = SecurityUtils.currentUser();
        merchantChatService.discardDraft(messageId, user.getId());
        return ApiResponse.ok();
    }

    @Operation(summary = "确认商品草稿并创建商品")
    @OperationLogRecord(module = "商家 AI 助手", operation = "确认创建商品")
    @PostMapping("/messages/{messageId}/confirm-product")
    public ApiResponse<ProductVO> confirmProduct(@PathVariable Long messageId,
                                                 @Valid @RequestBody ProductSaveRequest request) {
        AuthUser user = SecurityUtils.currentUser();
        return ApiResponse.ok(merchantChatService.confirmProduct(messageId, request, user.getId()));
    }
}
