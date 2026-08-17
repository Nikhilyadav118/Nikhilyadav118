import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/database/prisma";
import { RetryButton } from "@/components/studio/RetryButton";

export default async function QueuePage() {
  const session = await auth();
  const jobs = await prisma.generationJob.findMany({
    where: { userId: session!.user.id },
    include: { project: true },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  return (
    <div>
      <h1 className="display text-4xl">Render queue</h1>
      <div className="mt-6 space-y-3">
        {jobs.map((job) => (
          <article key={job.id} className="glass rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gold">{job.type}</p>
                <p>{job.project.title}</p>
                <p className="text-sm text-mist">
                  {job.status} · {job.progress}% {job.error ? `· ${job.error}` : ""}
                </p>
              </div>
              {job.status === "FAILED" && <RetryButton jobId={job.id} />}
            </div>
            <div className="mt-2 h-1 rounded-full bg-white/10">
              <div className="h-1 rounded-full bg-gold" style={{ width: `${job.progress}%` }} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
