import { auth } from "@/lib/auth/auth";
import { getProject } from "@/services/projectService";

export default async function LocationsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const session = await auth();
  const { projectId } = await params;
  const project = await getProject(projectId, session!.user.id);
  return (
    <div className="space-y-4">
      <h1 className="display text-4xl">Locations</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {project.locations.map((location) => (
          <article key={location.id} className="glass rounded-2xl p-5">
            <h2 className="text-xl">{location.name}</h2>
            <p className="mt-2 text-sm text-mist">{location.description}</p>
            <p className="mt-3 text-xs text-mist">
              {location.lighting} · {location.weather} · {location.colorMood}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
