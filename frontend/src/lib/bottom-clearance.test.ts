import assert from "node:assert/strict";
import test from "node:test";
import { getBottomClearanceClass } from "./bottom-clearance.ts";

test("mascot clearance does not depend on collapsed state and stays fixed", () => {
  assert.equal(
    getBottomClearanceClass({ mascotVisible: true, backToTopVisible: true }),
    "pb-[17rem]",
  );
  assert.equal(
    getBottomClearanceClass({ mascotVisible: true, backToTopVisible: false }),
    "pb-[17rem]",
  );
});

test("fallback clearance covers decorative back-to-top only when mascot is hidden", () => {
  assert.equal(
    getBottomClearanceClass({ mascotVisible: false, backToTopVisible: true }),
    "pb-[11rem]",
  );
  assert.equal(
    getBottomClearanceClass({ mascotVisible: false, backToTopVisible: false }),
    null,
  );
});
