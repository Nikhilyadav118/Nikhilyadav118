import { auth } from "@/lib/auth/auth";
import { getProject } from "@/services/projectService";

export default async function StoryPage({ params }: { params: Promise<{ projectId: string }> }) {
  const session = await auth();
  const { projectId } = await params;
  const project = await getProject(projectId, session!.user.id);
  const story = project.story;
  return (
    <div className="space-y-5">
      <h1 className="display text-4xl">Story bible</h1>
      {!story ? (
        <p className="text-mist">Story has not been generated yet.</p>
      ) : (
        <div className="space-y-4">
          {[
            ["Logline", story.logline],
            ["Synopsis", story.synopsis],
            ["Theme", story.theme],
            ["Tone", story.tone],
            ["World", story.world],
            ["Conflict", story.conflict],
            ["Stakes", story.stakes],
            ["Ending", story.ending],
          ].map(([label, value]) => (
            <article key={label} className="glass rounded-2xl p-5">
              <h2 className="text-xs uppercase tracking-[0.2em] text-gold">{label}</h2>
              <p className="mt-2 leading-relaxed">{value}</p>
            </article>
          ))}
          <div className="grid gap-3 md:grid-cols-3">
            {project.acts.map((act) => (
              <article key={act.id} className="glass rounded-2xl p-5">
                <h3 className="text-gold">Act {act.number}</h3>
                <h4 className="text-lg">{act.title}</h4>
                <p className="mt-2 text-sm text-mist">{act.summary}</p>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
