import { auth } from "@/lib/auth/auth";
import { getProject } from "@/services/projectService";

export default async function ScreenplayPage({ params }: { params: Promise<{ projectId: string }> }) {
  const session = await auth();
  const { projectId } = await params;
  const project = await getProject(projectId, session!.user.id);
  return (
    <div className="space-y-4">
      <h1 className="display text-4xl">Screenplay</h1>
      {project.scenes.map((scene) => (
        <article key={scene.id} className="glass rounded-2xl p-5 font-mono text-sm leading-relaxed">
          <p className="text-gold">
            SCENE {String(scene.number).padStart(2, "0")} · {scene.heading}
          </p>
          <p className="mt-3 text-mist">{scene.action}</p>
          <pre className="mt-3 whitespace-pre-wrap text-paper">{scene.dialogue}</pre>
          <p className="mt-3 text-xs text-mist">
            {scene.camera} · {scene.lighting} · {scene.musicMood} · {scene.transition}
          </p>
        </article>
      ))}
    </div>
  );
}
