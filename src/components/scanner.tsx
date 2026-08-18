"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "./providers";

export function Scanner({ intent }: { intent: "attendance" | "exit" | "return" | "vehicle-entry" | "vehicle-exit" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");

  useEffect(() => {
    let scanner: { stop: () => Promise<void> } | null = null;
    let cancelled = false;
    (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (!ref.current || cancelled) return;
        const id = "qr-reader";
        ref.current.id = id;
        const s = new Html5Qrcode(id);
        scanner = s;
        await s.start(
          { facingMode: "environment" },
          { fps: 8, qrbox: 220 },
          async (text) => {
            try {
              await s.stop();
              const data = await api<{ resident?: { user: { name: string }; bed?: { room: { number: string } } }; attendance?: { time: string } }>(
                "/api/qr",
                { method: "POST", body: JSON.stringify({ token: text, intent }) },
              );
              const name = data.resident?.user.name || "Done";
              const room = data.resident?.bed?.room.number;
              setMsg(`✓ ${intent === "attendance" ? "Attendance marked" : "Recorded"}\n${name}${room ? ` · Room ${room}` : ""}`);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Scan failed");
            }
          },
          () => undefined,
        );
      } catch {
        setError("Camera permission failed. You can paste a QR token instead.");
      }
    })();
    return () => {
      cancelled = true;
      scanner?.stop().catch(() => undefined);
    };
  }, [intent]);

  return (
    <div className="space-y-3">
      <div ref={ref} className="overflow-hidden rounded-2xl bg-black/80" />
      {msg ? <pre className="card p-4 text-sm text-ok">{msg}</pre> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          try {
            const data = await api<{ resident?: { user: { name: string } } }>("/api/qr", {
              method: "POST",
              body: JSON.stringify({ token: manual, intent }),
            });
            setMsg(`✓ Recorded ${data.resident?.user.name || ""}`);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Invalid QR");
          }
        }}
      >
        <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Paste QR token" />
        <button className="btn btn-primary" type="submit">Confirm</button>
      </form>
    </div>
  );
}
