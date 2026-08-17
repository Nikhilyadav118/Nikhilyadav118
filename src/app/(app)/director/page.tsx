import Link from "next/link";
import { auth } from "@/lib/auth/auth";
import { listProjects } from "@/services/projectService";

export default async function DirectorHome() {
  const session = await auth();
  const projects = await listProjects(session!.user.id);
  return (
    <div>
      <h1 className="display text-4xl">AI Director</h1>
      <p className="mt-2 max-w-2xl text-mist">
        The director understands story, screenplay, characters, locations and continuity. Open a film to issue scene-level commands from the right rail.
      </p>
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {projects.map((project) => (
          <Link key={project.id} href={`/studio/${project.id}/story`} className="glass rounded-2xl p-5">
            Direct {project.title}
          </Link>
        ))}
      </div>
    </div>
  );
}
