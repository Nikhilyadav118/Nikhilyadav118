"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

export function RenderControls({ projectId, finalUrl }: { projectId: string; finalUrl?: string | null }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="flex items-center gap-3">
      {finalUrl && (
        <a href={finalUrl} className="text-sm text-gold">
          Download MP4
        </a>
      )}
      <Button
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError("");
          const response = await fetch(`/api/projects/${projectId}/render`, { method: "POST" });
          const body = await response.json();
          if (!response.ok) setError(body.error || "Render failed");
          else window.location.reload();
          setPending(false);
        }}
      >
        {pending ? "Rendering…" : "Render movie"}
      </Button>
      {error && <span className="text-xs text-red-300">{error}</span>}
    </div>
  );
}
