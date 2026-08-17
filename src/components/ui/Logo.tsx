import Link from "next/link";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-3">
      <span className="relative grid h-9 w-9 place-items-center rounded-lg border border-gold/40 bg-black">
        <span className="absolute inset-1 rounded border border-gold/20" />
        <span className="ml-0.5 h-0 w-0 border-y-[6px] border-l-[10px] border-y-transparent border-l-gold" />
      </span>
      {!compact && (
        <span>
          <span className="display block text-xl leading-none tracking-[0.22em]">MYME</span>
          <span className="text-[10px] uppercase tracking-[0.28em] text-mist">Make Your Movie Engine</span>
        </span>
      )}
    </Link>
  );
}
