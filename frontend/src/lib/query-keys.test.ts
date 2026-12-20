import assert from "node:assert/strict";
import test from "node:test";
import { queryKeys } from "./query-keys.ts";

function isPrefix(root: readonly unknown[], key: readonly unknown[]) {
  return root.length <= key.length && root.every((part, index) => key[index] === part);
}

test("root query keys prefix their related query keys", () => {
  const pairs: Array<[readonly unknown[], readonly unknown[]]> = [
    [queryKeys.ordersRoot, queryKeys.orders({ page: 1 })],
    [queryKeys.orderRoot, queryKeys.order(42)],
    [queryKeys.productsRoot, queryKeys.products({ page: 1 })],
    [queryKeys.productRoot, queryKeys.product(16)],
    [queryKeys.recommendationsRoot, queryKeys.recommendations({ scene: "home" })],
    [queryKeys.couponsRoot, queryKeys.myCoupons],
    [queryKeys.couponsRoot, queryKeys.myCouponsAll],
    [queryKeys.couponsRoot, queryKeys.claimableCoupons],
    [queryKeys.reviewsRoot, queryKeys.reviewsProduct(16, { page: 1 })],
    [queryKeys.reviewsMyRoot, queryKeys.reviewsMy({ page: 1 })],
    [queryKeys.reviewsMyRoot, queryKeys.reviewsMyUnread],
    [queryKeys.fulfillmentsRoot, queryKeys.fulfillments(1)],
    [queryKeys.staffRoot, queryKeys.staffOrders({ page: 1 })],
    [queryKeys.staffOrdersRoot, queryKeys.staffOrderCoupons(1)],
    [queryKeys.staffProductsRoot, queryKeys.staffProducts({ page: 1 })],
    [queryKeys.staffProductRoot, queryKeys.staffProduct(16)],
    [queryKeys.staffInventoryRoot, queryKeys.staffInventory({ page: 1 })],
    [queryKeys.staffInsightsRoot, queryKeys.staffInsightsOverview("", "")],
    [queryKeys.staffServiceRoot, queryKeys.staffServiceConversations("")],
    [queryKeys.adminRoot, queryKeys.adminProducts({ page: 1 })],
    [queryKeys.adminProductsRoot, queryKeys.adminProducts({ page: 1 })],
    [queryKeys.adminProductRoot, queryKeys.adminProduct(16)],
    [queryKeys.adminUsersRoot, queryKeys.adminUsers({ page: 1 })],
    [queryKeys.adminReviewsRoot, queryKeys.adminReviews({ page: 1 })],
    [queryKeys.adminLogsRoot, queryKeys.adminLogs({ page: 1 })],
    [queryKeys.adminFeedbackRoot, queryKeys.adminFeedback({ page: 1 })],
    [queryKeys.adminRoot, queryKeys.adminStaffMenuActivity({ page: 1 })],
    [queryKeys.adminStaffMenuActivityRoot, queryKeys.adminStaffMenuActivity({ page: 1 })],
    [queryKeys.adminAiRoot, queryKeys.adminAiHealth],
    [queryKeys.adminAiKnowledgeRoot, queryKeys.adminAiKnowledge({ page: 1 })],
    [queryKeys.adminAiPromptTagsRoot, queryKeys.adminAiPromptTags("MERCHANT")],
    [queryKeys.adminOverviewRoot, queryKeys.adminOverview("", "")],
    [queryKeys.adminTopProductsRoot, queryKeys.adminTopProducts("", "")],
    [queryKeys.adminCategorySalesRoot, queryKeys.adminCategorySales("", "")],
  ];

  for (const [root, key] of pairs) {
    assert.equal(isPrefix(root, key), true, `expected ${JSON.stringify(root)} to prefix ${JSON.stringify(key)}`);
  }
});

test("command product keys are scoped by keyword", () => {
  assert.deepEqual(queryKeys.commandProducts("玫瑰"), ["command", "products", "玫瑰"]);
  assert.notDeepEqual(queryKeys.commandProducts("玫瑰"), queryKeys.commandProducts("百合"));
});
