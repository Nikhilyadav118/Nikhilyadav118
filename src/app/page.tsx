import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

export default async function HomePage() {
  const session = await auth();
  if (session) redirect("/dashboard");
  return (
    <main className="mx-auto flex min-h-screen w-[min(960px,calc(100%-2rem))] flex-col justify-center gap-8">
      <Logo />
      <h1 className="display text-6xl leading-none md:text-8xl">Turn your story into a movie.</h1>
      <p className="max-w-xl text-lg text-mist">Multi-shot cinematic generation — picture and audio in one pass. 4K export, 60-minute features, unlimited credits.</p>
      <div className="flex gap-3">
        <Link href="/login" className="rounded-full bg-gold px-6 py-3 text-sm font-medium text-black">
          Enter studio
        </Link>
        <Link href="/login" className="rounded-full border border-white/15 px-6 py-3 text-sm">
          Sign in
        </Link>
      </div>
    </main>
  );
}
