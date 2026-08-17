import { auth } from "@/lib/auth/auth";

export default async function SettingsPage() {
  const session = await auth();
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="display text-4xl">Settings</h1>
      <article className="glass rounded-2xl p-5">
        <p className="text-xs text-gold">Profile</p>
        <p className="text-lg">{session?.user.name}</p>
        <p className="text-mist">{session?.user.email}</p>
        <p className="mt-3 text-sm">Role {session?.user.role}</p>
        <p className="text-sm">Credits Unlimited</p>
        <p className="mt-2 text-sm text-mist">Default output is 4K. Features can run up to 60 minutes. Multi-shot clips encode picture and voice together.</p>
      </article>
      <article className="glass rounded-2xl p-5 text-sm text-mist">
        Providers are selected with environment variables (`AI_TEXT_PROVIDER`, `AI_VIDEO_PROVIDER`, `STORAGE_PROVIDER`) so MYME is never hard-coded to a single vendor.
      </article>
    </div>
  );
}
