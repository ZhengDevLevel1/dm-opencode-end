package com.flower.mall.module.menu.security;

import com.flower.mall.common.enums.UserRole;
import com.flower.mall.common.exception.BusinessException;
import com.flower.mall.common.exception.ErrorCode;
import com.flower.mall.common.util.SecurityUtils;
import com.flower.mall.module.menu.enums.StaffMenuAction;
import com.flower.mall.module.menu.service.StaffMenuService;
import com.flower.mall.security.AuthUser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
@RequiredArgsConstructor
public class StaffMenuInterceptor implements HandlerInterceptor {

    private final StaffMenuService staffMenuService;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        if (!(handler instanceof HandlerMethod handlerMethod)) {
            return true;
        }
        if (handlerMethod.hasMethodAnnotation(StaffMenuPublic.class)
                || handlerMethod.getBeanType().isAnnotationPresent(StaffMenuPublic.class)) {
            return true;
        }
        RequireStaffMenu annotation = handlerMethod.getMethodAnnotation(RequireStaffMenu.class);
        if (annotation == null) {
            annotation = handlerMethod.getBeanType().getAnnotation(RequireStaffMenu.class);
        }
        if (annotation == null) {
            throw BusinessException.of(ErrorCode.FORBIDDEN);
        }
        AuthUser user = SecurityUtils.currentUserOrNull();
        if (user == null) {
            throw BusinessException.of(ErrorCode.UNAUTHORIZED);
        }
        if (user.getRole() == UserRole.ADMIN) {
            return true;
        }
        if (user.getRole() != UserRole.STAFF) {
            throw BusinessException.of(ErrorCode.FORBIDDEN);
        }
        StaffMenuAction action = annotation.action() == StaffMenuAction.AUTO
                ? resolveAction(request.getMethod())
                : annotation.action();
        staffMenuService.require(annotation.value(), action);
        return true;
    }

    private StaffMenuAction resolveAction(String method) {
        return switch (method.toUpperCase()) {
            case "POST" -> StaffMenuAction.CREATE;
            case "PUT", "PATCH" -> StaffMenuAction.UPDATE;
            case "DELETE" -> StaffMenuAction.DELETE;
            default -> StaffMenuAction.VIEW;
        };
    }
}
