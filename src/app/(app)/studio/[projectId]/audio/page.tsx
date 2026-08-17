import { auth } from "@/lib/auth/auth";
import { getProject } from "@/services/projectService";

export default async function AudioPage({ params }: { params: Promise<{ projectId: string }> }) {
  const session = await auth();
  const { projectId } = await params;
  const project = await getProject(projectId, session!.user.id);
  const audio = project.assets.filter((asset) => ["AUDIO", "MUSIC", "SFX"].includes(asset.type));
  return (
    <div className="space-y-4">
      <h1 className="display text-4xl">Voice & music studio</h1>
      {project.characters.map((character) => (
        <article key={character.id} className="glass rounded-2xl p-4">
          <h2>{character.name}</h2>
          <p className="text-sm text-mist">
            {character.voiceProfile?.voice} · {character.voiceProfile?.accent} · {character.voiceProfile?.emotion}
          </p>
        </article>
      ))}
      {audio.map((asset) => (
        <article key={asset.id} className="glass rounded-2xl p-4">
          <p className="text-xs text-gold">{asset.type}</p>
          <p>{asset.title}</p>
          <audio controls src={asset.url} className="mt-2 w-full" />
        </article>
      ))}
    </div>
  );
}
