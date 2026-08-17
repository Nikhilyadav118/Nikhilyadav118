import assert from "node:assert/strict";
import test from "node:test";
import { CREDIT_COSTS, UNLIMITED_CREDITS } from "../src/lib/credits";

test("generation is unlimited and never priced", () => {
  assert.equal(UNLIMITED_CREDITS, true);
  assert.equal(CREDIT_COSTS.PIPELINE, 0);
  assert.equal(CREDIT_COSTS.VIDEO_GENERATION, 0);
});
