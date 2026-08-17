import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/database/prisma";

export default async function LibraryPage() {
  const session = await auth();
  const assets = await prisma.asset.findMany({
    where: { project: { userId: session!.user.id } },
    include: { project: true },
    orderBy: { createdAt: "desc" },
    take: 80,
  });
  return (
    <div>
      <h1 className="display text-4xl">Asset library</h1>
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {assets.map((asset) => (
          <a key={asset.id} href={asset.url} className="glass rounded-2xl p-4">
            <p className="text-xs text-gold">{asset.type}</p>
            <p>{asset.title}</p>
            <p className="text-sm text-mist">{asset.project.title}</p>
          </a>
        ))}
      </div>
    </div>
  );
}
