"use client";

import { PIPELINE_STAGES, type PipelineStage } from "@/lib/pipeline/stages";

export function GenerateProgress({
  stage,
  progress,
}: {
  stage: PipelineStage;
  progress: number;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md">
      <div className="w-[min(420px,calc(100%-2rem))] space-y-8">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-gold">Generating movie</p>
          <h2 className="display mt-2 text-4xl">Photoreal multi-shot</h2>
          <p className="mt-2 text-sm text-mist">Picture, voices, edit, and 4K render — no placeholders.</p>
        </div>
        <ol className="space-y-4">
          {PIPELINE_STAGES.map((label) => {
            const currentIndex = PIPELINE_STAGES.indexOf(stage);
            const itemIndex = PIPELINE_STAGES.indexOf(label);
            const done = itemIndex < currentIndex || progress >= 100;
            const active = label === stage && progress < 100;
            return (
              <li key={label} className="flex items-center gap-3 text-lg">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                    done ? "border-gold bg-gold text-black" : active ? "border-gold text-gold" : "border-white/25 text-white/30"
                  }`}
                >
                  {done ? "✓" : active ? "●" : "○"}
                </span>
                <span className={done || active ? "text-paper" : "text-white/35"}>{label}</span>
              </li>
            );
          })}
        </ol>
        <div className="h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-1 rounded-full bg-gold transition-all" style={{ width: `${Math.min(100, progress)}%` }} />
        </div>
        <p className="text-xs text-mist">{Math.min(100, Math.round(progress))}% · {stage}</p>
      </div>
    </div>
  );
}
