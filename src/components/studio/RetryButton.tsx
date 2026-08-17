"use client";

import { Button } from "@/components/ui/Button";

export function RetryButton({ jobId }: { jobId: string }) {
  return (
    <Button
      variant="ghost"
      onClick={async () => {
        await fetch(`/api/jobs/${jobId}/retry`, { method: "POST" });
        window.location.reload();
      }}
    >
      Retry
    </Button>
  );
}
