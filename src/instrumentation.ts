export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startQueueWorker } = await import("@/lib/queue");
    startQueueWorker();
  }
}
