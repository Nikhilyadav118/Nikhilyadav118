"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

export function ApproveButton({ shotId, approved }: { shotId: string; approved: boolean }) {
  const [state, setState] = useState(approved);
  return (
    <Button
      variant={state ? "gold" : "ghost"}
      className="mt-3"
      onClick={async () => {
        await fetch(`/api/shots/${shotId}/approve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ approved: !state }),
        });
        setState(!state);
      }}
    >
      {state ? "Approved" : "Approve keyframe"}
    </Button>
  );
}
