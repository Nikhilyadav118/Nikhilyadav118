import type {
  GeneratedCharacter,
  GeneratedLocation,
  GeneratedScene,
  GeneratedShot,
  MovieIdea,
  StoryBible,
  TextProvider,
} from "@/lib/ai/types";

const GENRE_TONE: Record<string, string> = {
  Action: "kinetic, rain-slick streets, clenched jaws",
  Thriller: "paranoid, nocturnal, tight close-ups",
  Drama: "intimate, lingering, emotionally raw",
  Romance: "warm golds, slow push-ins, held glances",
  Horror: "negative space, hush, sudden violence of light",
  Mystery: "smoke, half-answers, sidelight",
  Epic: "wide frames, choral gravity, destiny",
  Comedy: "bright timing, human mess, generous coverage",
};

function pick<T>(items: T[], index: number) {
  return items[index % items.length];
}

function sceneCount(durationSec: number) {
  if (durationSec <= 120) return 4;
  if (durationSec <= 300) return 6;
  if (durationSec <= 600) return 8;
  if (durationSec <= 1200) return 12;
  if (durationSec <= 1800) return 12;
  return 8;
}

function dialogueFor(language: MovieIdea["language"], speaker: string, lineEn: string, lineTe: string, lineHi: string) {
  if (language === "TE") return `${speaker}\n${lineTe}`;
  if (language === "HI") return `${speaker}\n${lineHi}`;
  return `${speaker}\n${lineEn}`;
}

export class MockTextProvider implements TextProvider {
  name = "mock";

  async generateStory(idea: MovieIdea): Promise<StoryBible> {
    const tone = GENRE_TONE[idea.genre] ?? "cinematic, controlled, human";
    const city = idea.storyPrompt.match(/inside ([^.]+)/i)?.[1] ?? "the city";
    return {
      logline: `When ${idea.storyPrompt.replace(/\.$/, "")}, one person has to decide what justice is worth.`,
      synopsis: `${idea.title} follows a relentless investigation through ${city}. ${idea.storyPrompt} The story escalates from a single discovery into a moral war: institutions that should protect people are the ones hiding the crime. Allies fracture, the city turns hostile, and the final confrontation is not only with a villain but with the system that made the villain possible.`,
      theme: "Truth versus the comfort of silence.",
      tone,
      world: `A lived-in contemporary world. Public spaces feel watched. Private rooms feel like last safe boxes. Visual style: ${idea.visualStyle}.`,
      conflict: "A hidden network is protected by the same people sworn to stop it.",
      stakes: "If the hero fails, the city stays owned. If they succeed, they may not survive the victory.",
      ending: "The network is exposed, but the cost is personal — and the last shot refuses easy triumph.",
      acts: [
        { number: 1, title: "The Crack in the Wall", summary: "Ordinary duty collides with an impossible clue. The hero cannot unsee it." },
        { number: 2, title: "The City Closes", summary: "Allies become suspects. The network shows its teeth. The heroine and hero choose a side." },
        { number: 3, title: "No Clean Exit", summary: "A public reckoning. The villain is unmasked. The hero pays, and the world slightly changes." },
      ],
    };
  }

  async generateCharacters(idea: MovieIdea, bible: StoryBible): Promise<GeneratedCharacter[]> {
    const telugu = idea.language === "TE";
    const hero = telugu ? "Arjun Rao" : idea.language === "HI" ? "Arjun Malik" : "Arjun Cole";
    const heroine = telugu ? "Meera Iyer" : idea.language === "HI" ? "Meera Sharma" : "Meera Lang";
    const villain = telugu ? "Dharma Reddy" : idea.language === "HI" ? "Vikram Sethi" : "Victor Hale";
    return [
      {
        name: hero,
        role: "HERO",
        age: "32",
        gender: "male",
        personality: "Quietly stubborn, morally allergic to easy lies.",
        backstory: `A young officer who still believes the badge means something. ${bible.conflict}`,
        appearance: "Lean, tired eyes, a scar at the left brow, always slightly rain-damp.",
        hair: "Short black hair, slightly unkempt",
        face: "Angular, serious mouth, warm brown eyes",
        body: "Athletic, 6'0, grounded stance",
        costume: "Navy field jacket over a faded duty shirt, scuffed boots, steel watch",
        voice: "low, even, cracks only when angry",
        accent: telugu ? "Telangana" : idea.language === "HI" ? "Delhi" : "neutral",
        arc: "From obedient investigator to someone who will burn the map to save the city.",
      },
      {
        name: heroine,
        role: "HEROINE",
        age: "30",
        gender: "female",
        personality: "Precise, brave, allergic to spectacle.",
        backstory: "A crime journalist / forensic ally who has been circling this story for a year.",
        appearance: "Sharp silhouette, gold hoop, ink-stained fingers.",
        hair: "Long dark hair, usually tied back",
        face: "Oval, intense gaze, faint smile that never lasts",
        body: "5'6, quick, economical movement",
        costume: "Charcoal kurta or black trench, leather satchel, silver ring",
        voice: "clear, slightly fast",
        accent: telugu ? "Hyderabad" : "urban",
        arc: "Stops reporting the fire and walks into it.",
      },
      {
        name: villain,
        role: "VILLAIN",
        age: "54",
        gender: "male",
        personality: "Charming in rooms, cruel in corridors.",
        backstory: "The respectable face of the network — philanthropy as camouflage.",
        appearance: "Immaculate, silver at the temples, a politician's stillness.",
        hair: "Salt-and-pepper, combed back",
        face: "Broad, composed, eyes that never blink first",
        body: "Solid, 5'10, expensive posture",
        costume: "Ivory linen or black bandhgala, onyx cufflinks, no wrinkles",
        voice: "soft, almost kind",
        accent: telugu ? "coastal Andhra polish" : "elite",
        arc: "The mask stays on until the last minute — then it is worse than expected.",
      },
      {
        name: telugu ? "Inspector Rao" : "Inspector Dean",
        role: "SUPPORTING",
        age: "48",
        gender: "male",
        personality: "Loyal until loyalty becomes a weapon.",
        backstory: "Mentor who may already be compromised.",
        appearance: "Heavy shoulders, nicotine fingers, a limp he hides.",
        hair: "Thinning, grey",
        face: "Lined, kind, unreadable",
        body: "Stocky",
        costume: "Khaki uniform, loosened collar, old revolver belt",
        voice: "gravel",
        accent: telugu ? "old Hyderabad" : "working-class",
        arc: "A late confession that changes the ending.",
      },
    ];
  }

  async generateLocations(idea: MovieIdea, _bible: StoryBible): Promise<GeneratedLocation[]> {
    const city = idea.storyPrompt.toLowerCase().includes("hyderabad") ? "Hyderabad" : "the city";
    return [
      {
        name: `${city} street`,
        description: "Wet asphalt, scooter light trails, film posters peeling off a compound wall.",
        lighting: "sodium + LED shopfronts",
        timePeriod: "present",
        architecture: "mixed Deccan / contemporary",
        weather: "post-rain haze",
        colorMood: "amber and steel",
        interior: false,
      },
      {
        name: "Police station",
        description: "Overlit rooms, steel benches, a ceiling fan that never stops.",
        lighting: "harsh fluorescents",
        timePeriod: "present",
        architecture: "government brutalism",
        weather: "stale indoor air",
        colorMood: "green-grey",
        interior: true,
      },
      {
        name: "Safehouse",
        description: "A rented room above a xerox shop. Maps on the wall.",
        lighting: "single practical bulb",
        timePeriod: "present",
        architecture: "old walk-up",
        weather: "humid",
        colorMood: "warm dust",
        interior: true,
      },
      {
        name: "Club / warehouse",
        description: "The network's night cathedral — shipping crates and champagne.",
        lighting: "red practicals, deep shadow",
        timePeriod: "present",
        architecture: "industrial",
        weather: "dry cold AC",
        colorMood: "blood and black",
        interior: true,
      },
      {
        name: "River bridge",
        description: "The city's spine at dawn. Nowhere to hide and everywhere to fall.",
        lighting: "pale sunrise",
        timePeriod: "present",
        architecture: "steel truss",
        weather: "wind",
        colorMood: "silver",
        interior: false,
      },
    ];
  }

  async generateScreenplay(
    idea: MovieIdea,
    bible: StoryBible,
    characters: GeneratedCharacter[],
    locations: GeneratedLocation[],
  ): Promise<GeneratedScene[]> {
    const n = sceneCount(idea.durationSec);
    const per = Math.max(8, Math.round(idea.durationSec / n));
    const hero = characters.find((c) => c.role === "HERO")!;
    const heroine = characters.find((c) => c.role === "HEROINE")!;
    const villain = characters.find((c) => c.role === "VILLAIN")!;
    const support = characters.find((c) => c.role === "SUPPORTING")!;
    const beats = [
      { act: 1, seq: 1, loc: 0, time: "NIGHT", emotion: "unease", music: "Mystery", action: `${hero.name} notices a file that should not exist.` },
      { act: 1, seq: 1, loc: 1, time: "NIGHT", emotion: "tension", music: "Suspense", action: `${support.name} warns ${hero.name} to drop it.` },
      { act: 1, seq: 2, loc: 0, time: "DAY", emotion: "curiosity", music: "Drama", action: `${heroine.name} photographs a convoy the city pretends not to see.` },
      { act: 2, seq: 1, loc: 2, time: "NIGHT", emotion: "intimacy", music: "Emotional", action: `${hero.name} and ${heroine.name} connect the names.` },
      { act: 2, seq: 1, loc: 3, time: "NIGHT", emotion: "dread", music: "Horror", action: `The network shows ${hero.name} how small he is.` },
      { act: 2, seq: 2, loc: 1, time: "DAY", emotion: "betrayal", music: "Suspense", action: `${support.name} is not entirely on their side.` },
      { act: 2, seq: 2, loc: 0, time: "NIGHT", emotion: "rage", music: "Action", action: `A chase through ${locations[0].name}.` },
      { act: 3, seq: 1, loc: 3, time: "NIGHT", emotion: "confrontation", music: "Epic", action: `${hero.name} faces ${villain.name} without backup.` },
      { act: 3, seq: 1, loc: 4, time: "DAWN", emotion: "reckoning", music: "Emotional", action: `Evidence goes public. The city wakes.` },
      { act: 3, seq: 2, loc: 4, time: "DAWN", emotion: "aftermath", music: "Drama", action: `${heroine.name} files the story. ${hero.name} walks away changed.` },
      { act: 2, seq: 2, loc: 2, time: "NIGHT", emotion: "planning", music: "Mystery", action: `They build the case from stolen ledgers.` },
      { act: 1, seq: 2, loc: 1, time: "DAY", emotion: "procedure", music: "Drama", action: `Interrogation that goes nowhere on purpose.` },
      { act: 2, seq: 1, loc: 4, time: "NIGHT", emotion: "surveillance", music: "Suspense", action: `A silent follow across the bridge.` },
      { act: 3, seq: 1, loc: 0, time: "NIGHT", emotion: "riot of light", music: "Action", action: `The street chooses a side.` },
      { act: 3, seq: 2, loc: 1, time: "DAY", emotion: "quiet", music: "Emotional", action: `The badge is placed on the table. Not surrendered — redefined.` },
    ];

    return Array.from({ length: n }, (_, i) => {
      const beat = beats[i % beats.length];
      const loc = locations[beat.loc % locations.length];
      const heading = `${loc.interior ? "INT" : "EXT"}. ${loc.name.toUpperCase()} — ${beat.time}`;
      const dialogue = dialogueFor(
        idea.language,
        hero.name,
        "If I look away now, I become them.",
        "Ippudu nenu tapithe, nenu vaallilaane avuthanu.",
        "Agar ab main chup raha, main unki tarah ho jaunga.",
      );
      return {
        number: i + 1,
        act: beat.act,
        sequence: beat.seq,
        heading,
        locationName: loc.name,
        timeOfDay: beat.time,
        interior: loc.interior,
        characters: [hero.name, i % 2 === 0 ? heroine.name : support.name, i > n / 2 ? villain.name : support.name],
        action: `${beat.action} ${bible.tone}. Camera stays honest. ${idea.visualStyle}.`,
        dialogue,
        emotion: beat.emotion,
        camera: i % 3 === 0 ? "wide establishing into slow push" : i % 3 === 1 ? "over-the-shoulder" : "close-up",
        lighting: loc.lighting,
        sound: loc.interior ? "fan, distant phones, footsteps" : "traffic, rain, horns",
        musicMood: beat.music,
        transition: i === n - 1 ? "FADE OUT" : "CUT TO:",
        durationSec: per,
      };
    });
  }

  async generateShots(scene: GeneratedScene, characters: GeneratedCharacter[], style: string): Promise<GeneratedShot[]> {
    const hero = characters.find((c) => c.role === "HERO");
    const templates = [
      { title: "Establishing wide", camera: "wide", lens: "24mm", framing: "wide", movement: "static / slow drone", subject: scene.locationName },
      { title: "Hero enters", camera: "medium", lens: "35mm", framing: "medium", movement: "tracking", subject: hero?.name ?? "hero" },
      { title: "Medium coverage", camera: "medium", lens: "50mm", framing: "medium", movement: "slow push-in", subject: scene.characters[0] },
      { title: "Close-up", camera: "close", lens: "85mm", framing: "close-up", movement: "static", subject: scene.characters[0] },
      { title: "Reaction", camera: "close", lens: "85mm", framing: "close-up", movement: "handheld breathe", subject: scene.characters[1] ?? scene.characters[0] },
      { title: "Over-the-shoulder dialogue", camera: "OTS", lens: "50mm", framing: "OTS", movement: "locked off", subject: scene.characters.join(" / ") },
      { title: "Cinematic push-in", camera: "push-in", lens: "35mm", framing: "medium-close", movement: "push-in", subject: scene.locationName },
    ];
    const count = Math.min(4, Math.max(3, Math.round(Math.min(scene.durationSec, 48) / 12)));
    const slice = templates.slice(0, count);
    const each = Math.max(4, Math.round(scene.durationSec / slice.length));
    return slice.map((shot, i) => ({
      number: i + 1,
      ...shot,
      lighting: scene.lighting,
      action: scene.action,
      environment: scene.locationName,
      durationSec: each,
      prompt: `${style}, ${shot.title}, ${shot.camera} ${shot.lens}, ${scene.heading}, ${shot.subject}, ${scene.emotion}, cinematic film still, continuity-locked character design`,
    }));
  }

  async direct(command: string, context: string): Promise<string> {
    const lower = command.toLowerCase();
    if (lower.includes("darker") || lower.includes("sunset")) {
      return "Lighting shifted toward low-key sunset ambers. Keep faces readable; crush the blacks in the corners. Continuity: costumes unchanged.";
    }
    if (lower.includes("tension") || lower.includes("suspense")) {
      return "Increase hold frames before cuts. Drop music to a single pulse. Hold on the listener, not the speaker.";
    }
    if (lower.includes("camera")) {
      return "Replace static coverage with a slow push-in on the hero and a longer lens on the villain.";
    }
    if (lower.includes("dialogue") || lower.includes("telugu") || lower.includes("telangana")) {
      return "Rewrite toward spoken Telangana Telugu: shorter sentences, address terms (ra, andi), no textbook formality.";
    }
    if (lower.includes("costume") || lower.includes("identical")) {
      return "Costume lock confirmed. Use the approved character version promptLock on every new generation.";
    }
    return `Director note applied: ${command}\n\nContext considered:\n${context.slice(0, 800)}`;
  }
}

export function getTextProvider(): TextProvider {
  return new MockTextProvider();
}
