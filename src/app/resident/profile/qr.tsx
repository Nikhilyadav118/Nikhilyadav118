"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/providers";

export default function MyQr() {
  const [src, setSrc] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function load() {
    try {
      const data = await api<{ dataUrl: string; expiresIn: number }>("/api/qr");
      setSrc(data.dataUrl);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load QR");
    }
  }
  useEffect(() => {
    load();
    const t = setInterval(load, 50000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="card p-4 text-center">
      <h2 className="font-medium">My QR</h2>
      <p className="text-xs text-soft">Refreshes automatically. Screenshots expire.</p>
      {src ? <img alt="Resident QR" src={src} className="mx-auto mt-3 h-52 w-52" /> : <p className="mt-3 text-soft">Loading…</p>}
      {err ? <p className="text-sm text-danger">{err}</p> : null}
    </div>
  );
}
