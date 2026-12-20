import assert from "node:assert/strict";
import test from "node:test";
import { ERROR_CODES } from "./error-codes.ts";

test("ERROR_CODES keeps frontend business codes aligned with the backend contract", () => {
  const expected = {
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    USERNAME_EXISTS: 1001,
    LOGIN_FAILED: 1003,
    USER_DISABLED: 1004,
    PASSWORD_INCORRECT: 1005,
    EMAIL_CODE_INVALID: 1006,
    EMAIL_NOT_REGISTERED: 1008,
    EMAIL_ALREADY_REGISTERED: 1009,
    PRODUCT_NOT_FOUND: 2001,
    PRODUCT_OFF_SHELF: 2002,
    STOCK_INSUFFICIENT: 2003,
    CART_ITEM_NOT_FOUND: 3001,
    CART_EMPTY: 3002,
    ORDER_NOT_FOUND: 4001,
    ORDER_STATE_INVALID: 4002,
    ORDER_ACCESS_DENIED: 4003,
    ORDER_PAYMENT_EXPIRED: 4005,
    PAYMENT_STATE_INVALID: 5002,
    PAYMENT_DUPLICATE: 5003,
    FULFILLMENT_STATE_INVALID: 5501,
    FULFILLMENT_NODE_INVALID: 5502,
    REVIEW_DUPLICATE: 6001,
    REVIEW_NOT_ALLOWED: 6002,
    REVIEW_NOT_FOUND: 6003,
    ADDRESS_NOT_FOUND: 9001,
    STORE_DISABLED: 9102,
    STORE_UNAVAILABLE: 9103,
  } satisfies Record<keyof typeof ERROR_CODES, number>;

  assert.deepEqual(ERROR_CODES, expected);
});

test("ERROR_CODES contains no duplicate numeric codes", () => {
  const values = Object.values(ERROR_CODES);
  assert.equal(new Set(values).size, values.length);
});
