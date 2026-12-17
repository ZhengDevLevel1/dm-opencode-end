package com.flower.mall.module.log.support;

import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;

public final class OperationLogContext {

    public static final String DETAIL_ATTRIBUTE =
            OperationLogContext.class.getName() + ".detail";

    private OperationLogContext() {
    }

    public static void setDetail(String detail) {
        RequestAttributes attributes = RequestContextHolder.getRequestAttributes();
        if (attributes != null) {
            attributes.setAttribute(DETAIL_ATTRIBUTE, detail, RequestAttributes.SCOPE_REQUEST);
        }
    }
}
