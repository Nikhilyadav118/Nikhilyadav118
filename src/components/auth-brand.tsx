export function AuthBrandPanel() {
  return (
    <section className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-between">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,#5b4dff55,transparent_40%),radial-gradient(circle_at_80%_80%,#14b8a644,transparent_40%)]" />
      <div className="relative">
        <p className="text-sm font-semibold tracking-[0.2em] text-white/70">RENTIFY PG</p>
        <h1 className="mt-6 max-w-md font-display text-5xl font-semibold leading-tight">
          Smart PG Management. Simple Living.
        </h1>
        <p className="mt-4 max-w-sm text-white/70">Everything in your PG, in one place.</p>
      </div>
      <ul className="relative space-y-3 text-sm text-white/80">
        <li>Owners run occupancy, rent, food and staff from one dashboard</li>
        <li>Students manage attendance, meals, rooms and payments on their phone</li>
        <li>Security uses QR for gate, visitors and parking in seconds</li>
      </ul>
    </section>
  );
}
