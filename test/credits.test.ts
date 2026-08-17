import assert from "node:assert/strict";
import test from "node:test";
import { AppError } from "../src/lib/errors";
import { CREDIT_COSTS } from "../src/lib/credits";

test("credit costs are explicit for expensive operations", () => {
  assert.equal(CREDIT_COSTS.PIPELINE, 180);
  assert.ok(CREDIT_COSTS.VIDEO_GENERATION > 0);
  const error = new AppError("Insufficient credits", "INSUFFICIENT_CREDITS", { required: 180, available: 10 });
  assert.equal(error.code, "INSUFFICIENT_CREDITS");
});
