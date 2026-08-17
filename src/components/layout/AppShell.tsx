import Link from "next/link";
import { signOut } from "@/lib/auth/auth";
import { Logo } from "@/components/ui/Logo";
import { Button } from "@/components/ui/Button";

const links = [
  ["Dashboard", "/dashboard"],
  ["Projects", "/projects"],
  ["Create", "/projects/new"],
          ["Director", "/director"],
          ["Queue", "/queue"],
  ["Library", "/assets"],
  ["Settings", "/settings"],
];

export function AppShell({
  children,
  credits,
  name,
}: {
  children: React.ReactNode;
  credits: number;
  name?: string | null;
}) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-void/80 backdrop-blur-xl">
        <div className="mx-auto flex w-[min(1200px,calc(100%-2rem))] items-center justify-between py-4">
          <Logo />
          <nav className="hidden items-center gap-5 text-sm text-mist md:flex">
            {links.map(([label, href]) => (
              <Link key={href} href={href} className="hover:text-paper">
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-gold/30 px-3 py-1 text-xs text-gold">Credits {credits.toLocaleString()}</span>
            <span className="hidden text-sm text-mist sm:block">{name}</span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <Button variant="ghost" type="submit">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto w-[min(1200px,calc(100%-2rem))] py-8">{children}</div>
    </div>
  );
}
