import { auth } from "@/lib/auth/auth";
import { getProject } from "@/services/projectService";
import { ApproveButton } from "@/components/studio/ApproveButton";

export default async function ShotsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const session = await auth();
  const { projectId } = await params;
  const project = await getProject(projectId, session!.user.id);
  return (
    <div className="space-y-4">
      <h1 className="display text-4xl">Shots & keyframes</h1>
      {project.scenes.flatMap((scene) =>
        scene.shots.map((shot) => (
          <article key={shot.id} className="glass grid gap-4 rounded-2xl p-4 md:grid-cols-[220px_1fr]">
            <div>
            {shot.keyframeUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shot.keyframeUrl} alt={shot.title} className="h-40 w-full rounded-xl object-cover" />
            ) : (
              <div className="h-40 rounded-xl bg-black/40" />
            )}
            {shot.videoUrl && <video src={shot.videoUrl} className="mt-2 w-full rounded-xl" controls muted playsInline />}
            </div>
            <div>
              <p className="text-xs text-gold">
                Scene {scene.number} · Shot {String(shot.number).padStart(2, "0")}
              </p>
              <h2 className="text-lg">{shot.title}</h2>
              <p className="text-sm text-mist">
                {shot.camera} · {shot.lens} · {shot.movement} · {shot.durationSec}s
              </p>
              <p className="mt-2 text-xs text-mist">{shot.prompt}</p>
              <ApproveButton shotId={shot.id} approved={shot.status === "APPROVED"} />
            </div>
          </article>
        )),
      )}
    </div>
  );
}
