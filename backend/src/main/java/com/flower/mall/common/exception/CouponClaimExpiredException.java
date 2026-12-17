package com.flower.mall.common.exception;

public class CouponClaimExpiredException extends BusinessException {

    public CouponClaimExpiredException() {
        super(ErrorCode.COUPON_CLAIM_EXPIRED);
    }
}
