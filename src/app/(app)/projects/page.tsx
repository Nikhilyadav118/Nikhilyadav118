import Link from "next/link";
import { auth } from "@/lib/auth/auth";
import { listProjects } from "@/services/projectService";

export default async function ProjectsPage() {
  const session = await auth();
  const projects = await listProjects(session!.user.id);
  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="display text-4xl">Projects</h1>
        <Link href="/projects/new" className="rounded-full bg-gold px-5 py-2 text-sm text-black">
          New movie
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {projects.map((project) => (
          <Link key={project.id} href={`/studio/${project.id}/story`} className="glass rounded-2xl p-5">
            <h2 className="text-xl">{project.title}</h2>
            <p className="text-sm text-mist">
              {project.genre} · {project.status} · {project.progress}%
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
