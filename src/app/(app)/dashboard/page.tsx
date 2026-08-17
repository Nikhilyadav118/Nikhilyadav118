import Link from "next/link";
import { auth } from "@/lib/auth/auth";
import { listProjects } from "@/services/projectService";

export default async function DashboardPage() {
  const session = await auth();
  const projects = await listProjects(session!.user.id);
  return (
    <div className="space-y-10">
      <section className="glass overflow-hidden rounded-[28px] p-8 md:p-12">
        <p className="text-xs uppercase tracking-[0.3em] text-gold">MYME studio</p>
        <h1 className="display mt-3 text-5xl md:text-7xl">Turn your story into a movie.</h1>
        <p className="mt-3 max-w-lg text-lg text-mist">Multi-shot storytelling with picture and sound generated together. 4K output. Up to 60 minutes. Unlimited credits.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/projects/new" className="rounded-full bg-gold px-6 py-3 text-sm font-medium text-black">
            Create New Movie
          </Link>
          <Link href="/projects" className="rounded-full border border-white/15 px-6 py-3 text-sm">
            Explore Projects
          </Link>
        </div>
      </section>
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm uppercase tracking-[0.2em] text-mist">Recent projects</h2>
          <Link href="/projects" className="text-sm text-gold">
            View all
          </Link>
        </div>
        {projects.length === 0 ? (
          <p className="glass rounded-2xl p-8 text-mist">No films yet. Start with a title and a sentence.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {projects.slice(0, 6).map((project) => (
              <Link key={project.id} href={`/studio/${project.id}/story`} className="glass rounded-2xl p-5 hover:border-gold/40">
                <div className="mb-4 h-32 rounded-xl bg-gradient-to-br from-zinc-800 to-black" />
                <h3 className="text-lg">{project.title}</h3>
                <p className="text-sm text-mist">
                  {project.genre} · {Math.round(project.durationSec / 60)} min · {project._count.scenes} scenes
                </p>
                <div className="mt-3 h-1 rounded-full bg-white/10">
                  <div className="h-1 rounded-full bg-gold" style={{ width: `${project.progress}%` }} />
                </div>
                <p className="mt-2 text-xs text-mist">Last edited {project.updatedAt.toLocaleString()}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
      <section className="grid gap-3 md:grid-cols-5">
        {[
          ["New Movie", "/projects/new"],
          ["Continue Project", projects[0] ? `/studio/${projects[0].id}/story` : "/projects/new"],
          ["Create Character", projects[0] ? `/studio/${projects[0].id}/characters` : "/projects/new"],
          ["Generate Scene", projects[0] ? `/studio/${projects[0].id}/scenes` : "/projects/new"],
          ["Open Timeline", projects[0] ? `/studio/${projects[0].id}/timeline` : "/projects/new"],
        ].map(([label, href]) => (
          <Link key={label} href={href} className="glass rounded-2xl px-4 py-5 text-sm hover:border-gold/30">
            {label}
          </Link>
        ))}
      </section>
    </div>
  );
}
