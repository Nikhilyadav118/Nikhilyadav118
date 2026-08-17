"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

const presets = [
  "Make it darker",
  "Increase tension",
  "Change camera",
  "Rewrite dialogue",
  "Keep the hero costume identical",
];

export function DirectorPanel({ projectId }: { projectId: string }) {
  const [command, setCommand] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

  async function send(value: string) {
    setPending(true);
    const response = await fetch(`/api/projects/${projectId}/director`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ command: value }),
    });
    const body = await response.json();
    setNote(body.note || body.error);
    setPending(false);
  }

  return (
    <aside className="glass h-fit rounded-2xl p-4">
      <p className="text-xs uppercase tracking-[0.2em] text-gold">AI Director</p>
      <p className="mt-2 text-sm text-mist">What would you like to change?</p>
      <div className="mt-3 flex flex-col gap-2">
        {presets.map((item) => (
          <button key={item} className="rounded-xl border border-white/10 px-3 py-2 text-left text-sm hover:border-gold/40" onClick={() => send(item)} disabled={pending}>
            {item}
          </button>
        ))}
      </div>
      <textarea className="mt-3 w-full rounded-xl border border-white/10 bg-black/40 p-2 text-sm" rows={3} value={command} onChange={(e) => setCommand(e.target.value)} placeholder="Make Scene 8 more suspenseful." />
      <Button className="mt-2 w-full" disabled={pending || !command} onClick={() => send(command)}>
        Direct
      </Button>
      {note && <p className="mt-3 whitespace-pre-wrap text-sm text-mist">{note}</p>}
    </aside>
  );
}
