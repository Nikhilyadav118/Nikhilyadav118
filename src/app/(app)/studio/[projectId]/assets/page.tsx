import { auth } from "@/lib/auth/auth";
import { getProject } from "@/services/projectService";

export default async function AssetsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const session = await auth();
  const { projectId } = await params;
  const project = await getProject(projectId, session!.user.id);
  return (
    <div className="space-y-4">
      <h1 className="display text-4xl">Assets</h1>
      <div className="grid gap-3 md:grid-cols-2">
        {project.assets.map((asset) => (
          <a key={asset.id} href={asset.url} className="glass rounded-2xl p-4 text-sm hover:border-gold/30">
            <p className="text-xs text-gold">{asset.type}</p>
            <p>{asset.title}</p>
            <p className="text-mist">{asset.provider} · {asset.model}</p>
          </a>
        ))}
      </div>
    </div>
  );
}
