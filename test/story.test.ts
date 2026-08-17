import assert from "node:assert/strict";
import test from "node:test";
import { MockTextProvider } from "../src/lib/ai/text/mock";

test("story engine produces bible, characters, scenes and shots", async () => {
  const text = new MockTextProvider();
  const idea = {
    title: "Shadow Blood",
    storyPrompt: "A young police officer discovers a secret criminal network operating inside Hyderabad.",
    genre: "Thriller",
    language: "TE" as const,
    durationSec: 120,
    visualStyle: "Cinematic Realism",
    aspectRatio: "16:9",
  };
  const bible = await text.generateStory(idea);
  assert.ok(bible.logline.length > 10);
  assert.equal(bible.acts.length, 3);
  const characters = await text.generateCharacters(idea, bible);
  assert.ok(characters.some((c) => c.role === "HERO"));
  assert.ok(characters.some((c) => c.role === "VILLAIN"));
  const locations = await text.generateLocations(idea, bible);
  const scenes = await text.generateScreenplay(idea, bible, characters, locations);
  assert.equal(scenes.length, 4);
  assert.ok(scenes[0].dialogue.includes("Ippudu"));
  const shots = await text.generateShots(scenes[0], characters, idea.visualStyle);
  assert.ok(shots.length >= 3);
  assert.ok(shots[0].prompt.includes("Cinematic Realism"));
});
