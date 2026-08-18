"use client";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="card max-w-md p-8 text-center">
        <p className="text-sm font-semibold tracking-[0.18em] text-brand">RENTIFY PG</p>
        <h1 className="mt-3 font-display text-2xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-soft">{error.message || "Please try again."}</p>
        <button className="btn btn-primary mt-6" type="button" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  );
}
