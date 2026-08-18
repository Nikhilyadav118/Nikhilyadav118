"use client";

import { useState } from "react";
import { api } from "@/components/providers";

export default function VehicleQr({ id }: { id: string }) {
  const [src, setSrc] = useState<string | null>(null);
  return (
    <button
      className="btn btn-ghost mt-3"
      type="button"
      onClick={async () => {
        const data = await api<{ dataUrl: string }>(`/api/vehicles/qr?vehicleId=${id}`);
        setSrc(data.dataUrl);
      }}
    >
      {src ? <img alt="Vehicle QR" src={src} className="h-40 w-40" /> : "Show bike QR"}
    </button>
  );
}
