"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./providers";

export function ActionForm({
  action,
  children,
  success,
}: {
  action: (fd: FormData) => Promise<void> | Promise<unknown>;
  children: React.ReactNode;
  success?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, setPending] = useState(false);
  const router = useRouter();
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        setError(null);
        setOk(false);
        try {
          await action(new FormData(e.currentTarget));
          setOk(true);
          router.refresh();
          (e.target as HTMLFormElement).reset();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Something went wrong");
        } finally {
          setPending(false);
        }
      }}
    >
      {children}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {ok && success ? <p className="text-sm text-ok">{success}</p> : null}
      <button className="btn btn-primary" disabled={pending} type="submit">
        {pending ? "Saving…" : "Submit"}
      </button>
    </form>
  );
}

export function JsonForm({
  url,
  method = "POST",
  fields,
  submitLabel = "Save",
  extra,
}: {
  url: string;
  method?: string;
  fields: { name: string; label: string; type?: string; options?: string[] }[];
  submitLabel?: string;
  extra?: Record<string, unknown>;
}) {
  return (
    <ActionForm
      success="Saved"
      action={async (fd) => {
        const body: Record<string, unknown> = { ...extra };
        for (const [k, v] of fd.entries()) {
          if (String(v) === "") continue;
          const field = fields.find((f) => f.name === k);
          const num = Number(v);
          body[k] = field?.type === "number" ? num : v;
        }
        await api(url, { method, body: JSON.stringify(body) });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.name}>
            <label htmlFor={f.name}>{f.label}</label>
            {f.options ? (
              <select id={f.name} name={f.name} className="mt-1" required>
                {f.options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            ) : (
              <input id={f.name} name={f.name} type={f.type || "text"} className="mt-1" />
            )}
          </div>
        ))}
      </div>
    </ActionForm>
  );
}
