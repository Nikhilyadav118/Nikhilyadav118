"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

const genres = ["Action", "Thriller", "Drama", "Romance", "Horror", "Mystery", "Epic", "Comedy"];
const styles = ["Cinematic Realism", "Neon Noir", "Epic Period", "Documentary Grit", "Dreamlike"];
const durations = [
  { label: "2 min preview", seconds: 120 },
  { label: "10 min", seconds: 600 },
  { label: "20 min", seconds: 1200 },
  { label: "30 min", seconds: 1800 },
  { label: "60 min", seconds: 3600 },
];

export default function NewMoviePage() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "Shadow Blood",
    storyPrompt:
      "A young police officer discovers a secret criminal network operating inside Hyderabad.",
    genre: "Thriller",
    language: "TE",
    durationSec: 3600,
    visualStyle: "Cinematic Realism",
    aspectRatio: "16:9",
    outputResolution: "4K",
  });

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function build() {
    setPending(true);
    setError("");
    try {
      const created = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const project = await created.json();
      if (!created.ok) throw new Error(project.error);
      const pipeline = await fetch(`/api/projects/${project.id}/pipeline`, { method: "POST" });
      const result = await pipeline.json();
      if (!pipeline.ok) throw new Error(result.error || "Generation failed");
      router.push(`/studio/${project.id}/story`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not build movie");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <p className="text-xs uppercase tracking-[0.3em] text-gold">Create movie · Step 1</p>
      <h1 className="display text-5xl">Movie idea</h1>
      <div className="glass space-y-4 rounded-3xl p-6">
        <label className="block text-sm">
          Title
          <input className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={form.title} onChange={(e) => set("title", e.target.value)} />
        </label>
        <label className="block text-sm">
          Story
          <textarea className="mt-1 min-h-32 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={form.storyPrompt} onChange={(e) => set("storyPrompt", e.target.value)} />
        </label>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm">
            Genre
            <select className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={form.genre} onChange={(e) => set("genre", e.target.value)}>
              {genres.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Language
            <select className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={form.language} onChange={(e) => set("language", e.target.value)}>
              <option value="EN">English</option>
              <option value="TE">Telugu</option>
              <option value="HI">Hindi</option>
            </select>
          </label>
          <label className="text-sm">
            Duration
            <select className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={form.durationSec} onChange={(e) => set("durationSec", Number(e.target.value))}>
              {durations.map((d) => (
                <option key={d.seconds} value={d.seconds}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Output
            <select className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={form.outputResolution} onChange={(e) => set("outputResolution", e.target.value)}>
              <option value="4K">4K (3840×2160)</option>
              <option value="1080p">1080p preview</option>
            </select>
          </label>
          <label className="text-sm md:col-span-2">
            Visual style
            <select className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2" value={form.visualStyle} onChange={(e) => set("visualStyle", e.target.value)}>
              {styles.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex gap-2 text-sm">
          {["16:9", "9:16", "1:1"].map((ratio) => (
            <button key={ratio} type="button" onClick={() => set("aspectRatio", ratio)} className={`rounded-full px-3 py-1 ${form.aspectRatio === ratio ? "bg-gold text-black" : "border border-white/10"}`}>
              {ratio}
            </button>
          ))}
        </div>
        <p className="text-sm text-mist">Unlimited generation. Multi-shot picture and sound are encoded together, then delivered as 4K up to 60 minutes.</p>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <Button onClick={build} disabled={pending}>
          {pending ? "Building your movie…" : "Build My Movie"}
        </Button>
      </div>
    </div>
  );
}
