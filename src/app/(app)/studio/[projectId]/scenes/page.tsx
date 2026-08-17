import { auth } from "@/lib/auth/auth";
import { getProject } from "@/services/projectService";

export default async function ScenesPage({ params }: { params: Promise<{ projectId: string }> }) {
  const session = await auth();
  const { projectId } = await params;
  const project = await getProject(projectId, session!.user.id);
  return (
    <div className="space-y-4">
      <h1 className="display text-4xl">Scenes</h1>
      {project.scenes.map((scene) => (
        <article key={scene.id} className="glass rounded-2xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-gold">SCENE {String(scene.number).padStart(2, "0")}</p>
              <h2 className="text-xl">{scene.heading}</h2>
              <p className="text-sm text-mist">Characters: {scene.characters.join(", ")}</p>
            </div>
            <span className="rounded-full border border-white/10 px-3 py-1 text-xs">{scene.status}</span>
          </div>
          <p className="mt-3 text-sm">Mood: {scene.emotion}</p>
          <p className="text-sm text-mist">{scene.shots.length} shots · {scene.durationSec}s</p>
        </article>
      ))}
    </div>
  );
}
