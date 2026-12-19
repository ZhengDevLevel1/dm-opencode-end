package com.flower.mall.module.menu;

import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.enums.UserStatus;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.module.ai.controller.StaffAiController;
import com.flower.mall.module.ai.dto.AiChatRequest;
import com.flower.mall.module.ai.dto.AiConversationBatchRequest;
import com.flower.mall.module.ai.dto.AiConversationRenameRequest;
import com.flower.mall.module.menu.enums.StaffMenuAction;
import com.flower.mall.module.menu.enums.StaffMenuKey;
import com.flower.mall.module.menu.security.StaffMenuInterceptor;
import com.flower.mall.module.menu.service.StaffMenuService;
import com.flower.mall.security.AuthUser;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.method.HandlerMethod;

import java.lang.reflect.Method;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;

class StaffMenuInterceptorTest {

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void staffAiEndpointsRequireExplicitMenuActions() throws Exception {
        StaffMenuService menuService = mock(StaffMenuService.class);
        StaffMenuInterceptor interceptor = new StaffMenuInterceptor(menuService);
        StaffAiController controller = new StaffAiController(null, null, null, null);
        authenticateStaff();

        Object[][] endpoints = {
                {method("chat", AiChatRequest.class, HttpServletRequest.class), "POST", StaffMenuAction.EXECUTE},
                {method("promptTags"), "GET", StaffMenuAction.VIEW},
                {method("conversations"), "GET", StaffMenuAction.VIEW},
                {method("createConversation"), "POST", StaffMenuAction.CREATE},
                {method("conversation", Long.class), "GET", StaffMenuAction.VIEW},
                {method("renameConversation", Long.class, AiConversationRenameRequest.class), "PUT", StaffMenuAction.UPDATE},
                {method("deleteConversation", Long.class), "DELETE", StaffMenuAction.DELETE},
                {method("batchDeleteConversations", AiConversationBatchRequest.class), "POST", StaffMenuAction.DELETE},
                {method("batchPinConversations", AiConversationBatchRequest.class), "POST", StaffMenuAction.UPDATE},
        };

        for (Object[] endpoint : endpoints) {
            reset(menuService);
            Method method = (Method) endpoint[0];
            MockHttpServletRequest request = new MockHttpServletRequest((String) endpoint[1], "/api/staff/ai/test");
            boolean allowed = interceptor.preHandle(request, new MockHttpServletResponse(),
                    new HandlerMethod(controller, method));
            assertTrue(allowed);
            verify(menuService).require(StaffMenuKey.AI, (StaffMenuAction) endpoint[2]);
        }
    }

    @Test
    void staffAiChatRejectsDeniedExecuteAction() throws Exception {
        StaffMenuService menuService = mock(StaffMenuService.class);
        StaffMenuInterceptor interceptor = new StaffMenuInterceptor(menuService);
        StaffAiController controller = new StaffAiController(null, null, null, null);
        authenticateStaff();
        doThrow(BusinessException.of(ErrorCode.STAFF_MENU_ACTION_DENIED))
                .when(menuService).require(StaffMenuKey.AI, StaffMenuAction.EXECUTE);

        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/staff/ai/chat");
        assertThrows(BusinessException.class,
                () -> interceptor.preHandle(request, new MockHttpServletResponse(),
                        new HandlerMethod(controller, method("chat", AiChatRequest.class, HttpServletRequest.class))));
    }

    private Method method(String name, Class<?>... parameterTypes) throws NoSuchMethodException {
        return StaffAiController.class.getMethod(name, parameterTypes);
    }

    private void authenticateStaff() {
        AuthUser user = AuthUser.builder()
                .id(2L)
                .username("staff")
                .role(UserRole.STAFF)
                .status(UserStatus.ENABLED)
                .build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }
}
