"use client";

import { api } from "@/components/providers";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function PayButton({ invoiceId }: { invoiceId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="mt-3">
      <button
        className="btn btn-primary"
        type="button"
        onClick={async () => {
          const intent = await api<{ paymentId: string }>("/api/billing", {
            method: "POST",
            body: JSON.stringify({ action: "intent", invoiceId }),
          });
          await api("/api/payments", {
            method: "POST",
            body: JSON.stringify({ paymentId: intent.paymentId, simulate: "success" }),
          });
          setMsg("Payment verified");
          router.refresh();
        }}
      >
        Pay online (demo gateway)
      </button>
      {msg ? <p className="mt-2 text-sm text-ok">{msg}</p> : null}
    </div>
  );
}
