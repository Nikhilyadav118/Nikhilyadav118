import { auth } from "@/lib/auth/auth";
import { getProject } from "@/services/projectService";

export default async function CharactersPage({ params }: { params: Promise<{ projectId: string }> }) {
  const session = await auth();
  const { projectId } = await params;
  const project = await getProject(projectId, session!.user.id);
  return (
    <div className="space-y-4">
      <h1 className="display text-4xl">Character studio</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {project.characters.map((character) => (
          <article key={character.id} className="glass rounded-2xl p-5">
            <p className="text-xs uppercase tracking-[0.2em] text-gold">
              {character.role} {character.approved ? "· locked identity" : ""}
            </p>
            <h2 className="mt-1 text-2xl">{character.name}</h2>
            <p className="text-sm text-mist">
              {character.age} · {character.gender} · {character.accent}
            </p>
            <p className="mt-3 text-sm">{character.personality}</p>
            <p className="mt-2 text-sm text-mist">{character.appearance}</p>
            <p className="mt-2 text-sm">Costume: {character.costume}</p>
            <p className="mt-2 text-xs text-mist">Arc: {character.arc}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
