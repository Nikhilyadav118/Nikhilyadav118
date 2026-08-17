import { auth } from "@/lib/auth/auth";
import { getProject } from "@/services/projectService";
import { RenderControls } from "@/components/studio/RenderControls";

export default async function TimelinePage({ params }: { params: Promise<{ projectId: string }> }) {
  const session = await auth();
  const { projectId } = await params;
  const project = await getProject(projectId, session!.user.id);
  const duration = project.timeline?.duration || project.durationSec;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="display text-4xl">Timeline</h1>
        <RenderControls projectId={projectId} finalUrl={project.movie?.finalUrl} />
      </div>
      <p className="text-sm text-mist">{duration}s assembled edit · drag conceptually represented as locked production clips</p>
      <div className="space-y-2">
        {project.timeline?.tracks.map((track) => (
          <div key={track.id} className="grid grid-cols-[88px_1fr] items-center gap-2">
            <span className="text-xs uppercase tracking-wide text-mist">{track.name}</span>
            <div className="relative h-10 overflow-hidden rounded-lg bg-black/40">
              {track.clips.map((clip) => (
                <div
                  key={clip.id}
                  className="absolute top-1 h-8 rounded-md bg-gold/25 px-2 text-[10px] leading-8 text-paper"
                  style={{
                    left: `${(clip.startSec / duration) * 100}%`,
                    width: `${Math.max(4, ((clip.endSec - clip.startSec) / duration) * 100)}%`,
                  }}
                  title={clip.label}
                >
                  {clip.label}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {project.movie?.finalUrl && (
        <video controls src={project.movie.finalUrl} className="mt-4 w-full rounded-2xl" />
      )}
    </div>
  );
}
