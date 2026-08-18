"use client";

import { useState } from "react";
import { Scanner } from "@/components/scanner";

const intents = [
  ["attendance", "Attendance"],
  ["exit", "Exit"],
  ["return", "Return"],
  ["vehicle-entry", "Bike in"],
  ["vehicle-exit", "Bike out"],
] as const;

export default function Page() {
  const [intent, setIntent] = useState<(typeof intents)[number][0]>("attendance");
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">Scanner</h1>
      <div className="my-3 flex flex-wrap gap-2">
        {intents.map(([id, label]) => (
          <button key={id} className={`btn ${intent === id ? "btn-primary" : "btn-ghost"}`} onClick={() => setIntent(id)}>
            {label}
          </button>
        ))}
      </div>
      <Scanner intent={intent} />
    </div>
  );
}
