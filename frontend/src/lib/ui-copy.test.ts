import assert from "node:assert/strict";
import test from "node:test";
import {
  AI_ASSISTANT_LABELS,
  BRAND_NAME,
  BRAND_NAME_EN,
  GENERIC_ACTION_ERROR,
  GENERIC_LOAD_ERROR,
  QUICK_REFUND_NOTICE,
  QUICK_REFUND_STAFF_NOTICE,
  QUICK_REFUND_SUCCESS,
} from "./ui-copy.ts";

test("shared brand and assistant labels stay canonical", () => {
  assert.equal(BRAND_NAME, "花屿");
  assert.equal(BRAND_NAME_EN, "Bloom Isle");
  assert.deepEqual(AI_ASSISTANT_LABELS, {
    shop: "商城 AI 花艺师",
    merchant: "商家 AI 助手",
    fulfillment: "AI 履约助手",
    management: "管理 AI 助手",
  });
});

test("shared error copy uses safe generic messages", () => {
  assert.equal(GENERIC_LOAD_ERROR, "加载失败，请稍后重试。");
  assert.equal(GENERIC_ACTION_ERROR, "操作失败，请稍后重试。");
});

test("quick refund copy avoids unsupported promises and internal details", () => {
  for (const text of [QUICK_REFUND_NOTICE, QUICK_REFUND_SUCCESS, QUICK_REFUND_STAFF_NOTICE]) {
    assert.doesNotMatch(text, /七日|7 天|7天|原路|全额|重做|无需审核|库存|销量/);
  }
  assert.match(QUICK_REFUND_NOTICE, /本单使用的优惠券会自动退回/);
  assert.match(QUICK_REFUND_STAFF_NOTICE, /接单后不可快速退款/);
});
