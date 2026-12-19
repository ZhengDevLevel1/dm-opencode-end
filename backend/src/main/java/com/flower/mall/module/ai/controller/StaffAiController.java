package com.flower.mall.module.ai.controller;

import com.flower.mall.common.api.ApiResponse;
import com.flower.mall.common.enums.AiKnowledgeScope;
import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.config.AppProperties;
import com.flower.mall.module.ai.dto.AiChatRequest;
import com.flower.mall.module.ai.dto.AiConversationBatchRequest;
import com.flower.mall.module.ai.dto.AiConversationDetailVO;
import com.flower.mall.module.ai.dto.AiConversationRenameRequest;
import com.flower.mall.module.ai.dto.AiConversationVO;
import com.flower.mall.module.ai.dto.AiPromptTagBundleVO;
import com.flower.mall.module.ai.service.AiChatService;
import com.flower.mall.module.ai.service.AiConversationService;
import com.flower.mall.module.ai.service.AiPromptTagService;
import com.flower.mall.module.ai.support.AiPromptTagScope;
import com.flower.mall.module.menu.enums.StaffMenuAction;
import com.flower.mall.module.menu.enums.StaffMenuKey;
import com.flower.mall.module.menu.security.RequireStaffMenu;
import com.flower.mall.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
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

@Tag(name = "店员 AI 履约助手")
@RestController
@RequestMapping("/api/staff/ai")
@RequireStaffMenu(value = StaffMenuKey.AI, action = StaffMenuAction.VIEW)
@RequiredArgsConstructor
public class StaffAiController {

    private final AiChatService chatService;
    private final AiConversationService conversationService;
    private final AiPromptTagService promptTagService;
    private final AppProperties properties;

    @Operation(summary = "店员 AI 履约助手流式问答")
    @PostMapping(value = "/chat", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @RequireStaffMenu(value = StaffMenuKey.AI, action = StaffMenuAction.EXECUTE)
    public SseEmitter chat(@Valid @RequestBody AiChatRequest request, HttpServletRequest httpRequest) {
        AuthUser user = SecurityUtils.currentUser();
        request.setScene("fulfillment");
        SseEmitter emitter = new SseEmitter((long) properties.getAi().getChatTimeoutMs() + 5_000);
        chatService.stream(request, user.getId(), user.getRole().name(),
                httpRequest.getRemoteAddr(), emitter,
                AiConversationService.SCENE_FULFILLMENT, AiKnowledgeScope.FULFILLMENT.name());
        return emitter;
    }

    @Operation(summary = "履约 AI 快捷提问")
    @GetMapping("/prompt-tags")
    @RequireStaffMenu(value = StaffMenuKey.AI, action = StaffMenuAction.VIEW)
    public ApiResponse<AiPromptTagBundleVO> promptTags() {
        return ApiResponse.ok(promptTagService.bundle(AiPromptTagScope.FULFILLMENT));
    }

    @Operation(summary = "店员 AI 对话列表")
    @GetMapping("/conversations")
    @RequireStaffMenu(value = StaffMenuKey.AI, action = StaffMenuAction.VIEW)
    public ApiResponse<List<AiConversationVO>> conversations() {
        AuthUser user = SecurityUtils.currentUser();
        return ApiResponse.ok(conversationService.list(user.getId(), null,
                AiConversationService.SCENE_FULFILLMENT));
    }

    @Operation(summary = "新建店员 AI 对话")
    @PostMapping("/conversations")
    @RequireStaffMenu(value = StaffMenuKey.AI, action = StaffMenuAction.CREATE)
    public ApiResponse<AiConversationVO> createConversation() {
        AuthUser user = SecurityUtils.currentUser();
        return ApiResponse.ok(conversationService.create(user.getId(), null,
                AiConversationService.SCENE_FULFILLMENT));
    }

    @Operation(summary = "店员 AI 对话详情")
    @GetMapping("/conversations/{id}")
    @RequireStaffMenu(value = StaffMenuKey.AI, action = StaffMenuAction.VIEW)
    public ApiResponse<AiConversationDetailVO> conversation(@PathVariable Long id) {
        AuthUser user = SecurityUtils.currentUser();
        boolean admin = user.getRole() == UserRole.ADMIN;
        return ApiResponse.ok(conversationService.detail(id, user.getId(), null, admin, true,
                AiConversationService.SCENE_FULFILLMENT));
    }

    @Operation(summary = "重命名店员 AI 对话")
    @PutMapping("/conversations/{id}")
    @RequireStaffMenu(value = StaffMenuKey.AI, action = StaffMenuAction.UPDATE)
    public ApiResponse<AiConversationVO> renameConversation(
            @PathVariable Long id,
            @Valid @RequestBody AiConversationRenameRequest body) {
        AuthUser user = SecurityUtils.currentUser();
        return ApiResponse.ok(conversationService.rename(id, user.getId(), null, body.getTitle(),
                AiConversationService.SCENE_FULFILLMENT));
    }

    @Operation(summary = "删除店员 AI 对话")
    @DeleteMapping("/conversations/{id}")
    @RequireStaffMenu(value = StaffMenuKey.AI, action = StaffMenuAction.DELETE)
    public ApiResponse<Void> deleteConversation(@PathVariable Long id) {
        AuthUser user = SecurityUtils.currentUser();
        conversationService.delete(id, user.getId(), null, AiConversationService.SCENE_FULFILLMENT);
        return ApiResponse.ok();
    }

    @Operation(summary = "批量删除店员 AI 对话")
    @PostMapping("/conversations/batch-delete")
    @RequireStaffMenu(value = StaffMenuKey.AI, action = StaffMenuAction.DELETE)
    public ApiResponse<Map<String, Integer>> batchDeleteConversations(
            @Valid @RequestBody AiConversationBatchRequest body) {
        AuthUser user = SecurityUtils.currentUser();
        int count = conversationService.batchDelete(body.getIds(), user.getId(), null,
                AiConversationService.SCENE_FULFILLMENT);
        return ApiResponse.ok(Map.of("count", count));
    }

    @Operation(summary = "批量置顶店员 AI 对话")
    @PostMapping("/conversations/batch-pin")
    @RequireStaffMenu(value = StaffMenuKey.AI, action = StaffMenuAction.UPDATE)
    public ApiResponse<Map<String, Integer>> batchPinConversations(
            @Valid @RequestBody AiConversationBatchRequest body) {
        AuthUser user = SecurityUtils.currentUser();
        boolean pinned = body.getPinned() == null || body.getPinned();
        int count = conversationService.batchPin(body.getIds(), user.getId(), null, pinned,
                AiConversationService.SCENE_FULFILLMENT);
        return ApiResponse.ok(Map.of("count", count));
    }
}
