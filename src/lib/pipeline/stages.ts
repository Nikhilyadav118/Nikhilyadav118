export const PIPELINE_STAGES = [
  "Generating visuals",
  "Creating voices",
  "Editing movie",
  "Preparing final render",
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export function stageForProgress(progress: number): PipelineStage {
  if (progress < 58) return "Generating visuals";
  if (progress < 74) return "Creating voices";
  if (progress < 90) return "Editing movie";
  return "Preparing final render";
}
