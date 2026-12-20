import assert from "node:assert/strict";
import test from "node:test";
import {
  formatCompactCount,
  formatNoticeRelative,
  formatSalesVolume,
} from "./format.ts";

test("formatCompactCount formats counts in ten-thousands and grouping", () => {
  assert.equal(formatCompactCount(0), "0");
  assert.equal(formatCompactCount(999), "999");
  assert.equal(formatCompactCount(1000), "1,000");
  assert.equal(formatCompactCount(9999), "9,999");
  assert.equal(formatCompactCount(10000), "1 万");
  assert.equal(formatCompactCount(11000), "1.1 万");
  assert.equal(formatCompactCount(1000000), "100 万");
  assert.equal(formatCompactCount(12345678), "1235 万");
});

test("formatSalesVolume omits plus signs and handles empty values", () => {
  assert.equal(formatSalesVolume(), "0");
  assert.equal(formatSalesVolume(0), "0");
  assert.equal(formatSalesVolume(320), "320");
  assert.equal(formatSalesVolume(12800), "1.3 万");
  assert.doesNotMatch(formatSalesVolume(12800), /\+/);
});

test("formatNoticeRelative uses a unified relative fallback for old and invalid timestamps", () => {
  assert.equal(formatNoticeRelative(null), "—");
  assert.equal(formatNoticeRelative("not-a-date"), "—");
  const recent = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  assert.match(formatNoticeRelative(recent), /5.*前/);
  const old = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
  assert.match(formatNoticeRelative(old), /^\d{1,2}月\d{1,2}日$/);
});
