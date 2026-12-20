import assert from "node:assert/strict";
import test from "node:test";
import { isDateValue, readDateRange, writeDateRange } from "./date-range.ts";

test("isDateValue accepts only real calendar dates", () => {
  assert.equal(isDateValue("2026-12-20"), true);
  assert.equal(isDateValue("2024-02-29"), true);
  assert.equal(isDateValue("2026-02-29"), false);
  assert.equal(isDateValue("2026-13-01"), false);
  assert.equal(isDateValue("2026-1-1"), false);
  assert.equal(isDateValue(""), false);
  assert.equal(isDateValue(null), false);
});

test("readDateRange drops invalid values and repairs reversed ranges", () => {
  assert.deepEqual(readDateRange(new URLSearchParams("start=2026-12-01&end=2026-12-20")), {
    start: "2026-12-01",
    end: "2026-12-20",
  });
  assert.deepEqual(readDateRange(new URLSearchParams("start=invalid&end=2026-12-20")), {
    start: "",
    end: "2026-12-20",
  });
  assert.deepEqual(readDateRange(new URLSearchParams("start=2026-12-20&end=2026-12-01")), {
    start: "2026-12-20",
    end: "2026-12-20",
  });
});

test("writeDateRange updates a copy without mutating input params", () => {
  const original = new URLSearchParams("status=PAID&start=2026-12-01&end=2026-12-20");
  const next = writeDateRange(original, "2026-12-10", "bad-date");
  assert.equal(original.toString(), "status=PAID&start=2026-12-01&end=2026-12-20");
  assert.equal(next.get("status"), "PAID");
  assert.equal(next.get("start"), "2026-12-10");
  assert.equal(next.get("end"), null);

  const cleared = writeDateRange(original, "", "");
  assert.equal(cleared.get("start"), null);
  assert.equal(cleared.get("end"), null);
});
