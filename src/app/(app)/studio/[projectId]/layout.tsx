import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { getProject } from "@/services/projectService";
import { DirectorPanel } from "@/components/studio/DirectorPanel";

const nav = [
  ["Story", "story"],
  ["Screenplay", "screenplay"],
  ["Characters", "characters"],
  ["Locations", "locations"],
  ["Scenes", "scenes"],
  ["Shots", "shots"],
  ["Assets", "assets"],
  ["Audio", "audio"],
  ["Timeline", "timeline"],
];

export default async function StudioLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ projectId: string }>;
}) {
  const session = await auth();
  const { projectId } = await params;
  let project;
  try {
    project = await getProject(projectId, session!.user.id);
  } catch {
    notFound();
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[200px_minmax(0,1fr)_280px]">
      <aside className="glass h-fit rounded-2xl p-3">
        <p className="px-2 pb-3 text-xs uppercase tracking-[0.2em] text-gold">{project.title}</p>
        <nav className="flex flex-col">
          {nav.map(([label, slug]) => (
            <Link key={slug} href={`/studio/${projectId}/${slug}`} className="rounded-xl px-3 py-2 text-sm text-mist hover:bg-white/5 hover:text-paper">
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      <section className="min-w-0">{children}</section>
      <DirectorPanel projectId={projectId} />
    </div>
  );
}
