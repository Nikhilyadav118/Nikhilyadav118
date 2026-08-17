import assert from "node:assert/strict";
import test from "node:test";
import { PhotorealImageProvider } from "../src/lib/ai/image/photoreal";
import { PIPELINE_STAGES, stageForProgress } from "../src/lib/pipeline/stages";

test("photoreal provider returns a JPEG still", { timeout: 60000 }, async () => {
  const image = await new PhotorealImageProvider().generateImage({
    prompt: "cinematic rainy Hyderabad street at night, young Indian police officer, photoreal film still",
    width: 1280,
    height: 720,
  });
  assert.equal(image.buffer[0], 0xff);
  assert.equal(image.buffer[1], 0xd8);
  assert.ok(image.buffer.length > 20_000);
});

test("pipeline stages match the generate overlay", () => {
  assert.deepEqual([...PIPELINE_STAGES], [
    "Generating visuals",
    "Creating voices",
    "Editing movie",
    "Preparing final render",
  ]);
  assert.equal(stageForProgress(40), "Generating visuals");
  assert.equal(stageForProgress(65), "Creating voices");
  assert.equal(stageForProgress(80), "Editing movie");
  assert.equal(stageForProgress(95), "Preparing final render");
});
