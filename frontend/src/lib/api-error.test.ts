import assert from "node:assert/strict";
import test from "node:test";
import { ApiError, getErrorMessage } from "./api-error.ts";
import { GENERIC_ACTION_ERROR, GENERIC_LOAD_ERROR } from "./ui-copy.ts";

test("getErrorMessage keeps explicit business messages from ApiError", () => {
  assert.equal(getErrorMessage(new ApiError("  优惠券已领取  ", 9410, 409)), "优惠券已领取");
  assert.equal(getErrorMessage(new ApiError("订单状态已变化", 4002, 409)), "订单状态已变化");
});

test("getErrorMessage hides server failures behind the fallback", () => {
  assert.equal(getErrorMessage(new ApiError("数据库连接失败", 500, 500)), GENERIC_LOAD_ERROR);
  assert.equal(
    getErrorMessage(new ApiError("内部错误", 500, 503), GENERIC_ACTION_ERROR),
    GENERIC_ACTION_ERROR,
  );
});

test("getErrorMessage never exposes unknown error messages", () => {
  assert.equal(getErrorMessage(new Error("敏感内部信息")), GENERIC_LOAD_ERROR);
  assert.equal(getErrorMessage("plain failure"), GENERIC_LOAD_ERROR);
  assert.equal(getErrorMessage(null, GENERIC_ACTION_ERROR), GENERIC_ACTION_ERROR);
  assert.equal(getErrorMessage(new ApiError("   ", 400, 400)), GENERIC_LOAD_ERROR);
});
