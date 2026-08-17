export type MovieIdea = {
  title: string;
  storyPrompt: string;
  genre: string;
  language: "EN" | "TE" | "HI";
  durationSec: number;
  visualStyle: string;
  aspectRatio: string;
};

export type StoryBible = {
  logline: string;
  synopsis: string;
  theme: string;
  tone: string;
  world: string;
  conflict: string;
  stakes: string;
  ending: string;
  acts: { number: number; title: string; summary: string }[];
};

export type GeneratedCharacter = {
  name: string;
  role: "HERO" | "HEROINE" | "VILLAIN" | "SUPPORTING";
  age: string;
  gender: string;
  personality: string;
  backstory: string;
  appearance: string;
  hair: string;
  face: string;
  body: string;
  costume: string;
  voice: string;
  accent: string;
  arc: string;
};

export type GeneratedLocation = {
  name: string;
  description: string;
  lighting: string;
  timePeriod: string;
  architecture: string;
  weather: string;
  colorMood: string;
  interior: boolean;
};

export type GeneratedScene = {
  number: number;
  act: number;
  sequence: number;
  heading: string;
  locationName: string;
  timeOfDay: string;
  interior: boolean;
  characters: string[];
  action: string;
  dialogue: string;
  emotion: string;
  camera: string;
  lighting: string;
  sound: string;
  musicMood: string;
  transition: string;
  durationSec: number;
};

export type GeneratedShot = {
  number: number;
  title: string;
  camera: string;
  lens: string;
  framing: string;
  movement: string;
  lighting: string;
  subject: string;
  action: string;
  environment: string;
  durationSec: number;
  prompt: string;
};

export interface TextProvider {
  name: string;
  generateStory(idea: MovieIdea): Promise<StoryBible>;
  generateCharacters(idea: MovieIdea, bible: StoryBible): Promise<GeneratedCharacter[]>;
  generateLocations(idea: MovieIdea, bible: StoryBible): Promise<GeneratedLocation[]>;
  generateScreenplay(idea: MovieIdea, bible: StoryBible, characters: GeneratedCharacter[], locations: GeneratedLocation[]): Promise<GeneratedScene[]>;
  generateShots(scene: GeneratedScene, characters: GeneratedCharacter[], style: string): Promise<GeneratedShot[]>;
  direct(command: string, context: string): Promise<string>;
}

export type ImageGenerationInput = {
  prompt: string;
  width: number;
  height: number;
  referencePrompt?: string;
};

export interface ImageProvider {
  name: string;
  generateImage(input: ImageGenerationInput): Promise<{ buffer: Buffer; model: string }>;
}

export type VideoGenerationInput = {
  prompt: string;
  durationSec: number;
  width: number;
  height: number;
  workingWidth?: number;
  workingHeight?: number;
  style: string;
  title: string;
  subtitle: string;
  dialogue?: string;
  musicMood?: string;
  outputPath: string;
  workDir: string;
  stillPath?: string;
};

export interface VideoProvider {
  name: string;
  generateVideo(input: VideoGenerationInput): Promise<{ path: string; duration: number }>;
}

export type VoiceGenerationInput = {
  text: string;
  voice: string;
  outputPath: string;
};

export interface VoiceProvider {
  name: string;
  generateSpeech(input: VoiceGenerationInput): Promise<{ path: string }>;
}

export type LipSyncInput = {
  videoPath: string;
  audioPath: string;
  outputPath: string;
};

export interface LipSyncProvider {
  name: string;
  sync(input: LipSyncInput): Promise<{ path: string }>;
}

export type MusicInput = {
  mood: string;
  durationSec: number;
  outputPath: string;
};

export interface MusicProvider {
  name: string;
  generateMusic(input: MusicInput): Promise<{ path: string }>;
}
