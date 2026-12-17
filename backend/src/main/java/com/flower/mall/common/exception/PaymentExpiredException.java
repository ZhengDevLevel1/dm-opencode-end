package com.flower.mall.common.exception;

public class PaymentExpiredException extends BusinessException {

    public PaymentExpiredException() {
        super(ErrorCode.ORDER_PAYMENT_EXPIRED);
    }
}
