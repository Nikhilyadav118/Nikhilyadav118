export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="card max-w-md p-8 text-center">
        <p className="text-sm font-semibold tracking-[0.18em] text-brand">RENTIFY PG</p>
        <h1 className="mt-3 font-display text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-soft">That page is not part of Rentify PG.</p>
        <a className="btn btn-primary mt-6 inline-flex" href="/login">
          Go to login
        </a>
      </div>
    </main>
  );
}
