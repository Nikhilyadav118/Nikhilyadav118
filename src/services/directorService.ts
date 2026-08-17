import { prisma } from "@/lib/database/prisma";
import { getTextProvider } from "@/lib/ai/text/mock";

export async function applyDirectorCommand(projectId: string, command: string, sceneId?: string) {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    include: { story: true, scenes: { orderBy: { number: "asc" } }, characters: true },
  });
  const scene = sceneId ? project.scenes.find((s) => s.id === sceneId) : project.scenes[0];
  const context = [
    project.story?.logline,
    scene ? `Scene ${scene.number} ${scene.heading}\n${scene.action}\n${scene.dialogue}` : "",
    `Characters: ${project.characters.map((c) => c.name).join(", ")}`,
  ].join("\n");
  const note = await getTextProvider().direct(command, context);
  if (scene) {
    const lower = command.toLowerCase();
    const data: Record<string, string> = {};
    if (lower.includes("darker") || lower.includes("sunset")) data.lighting = "low-key sunset, amber rim, crushed blacks";
    if (lower.includes("tension") || lower.includes("suspense")) data.emotion = "heightened suspense";
    if (lower.includes("camera")) data.camera = "slow cinematic push-in, long lens on antagonist";
    if (Object.keys(data).length) {
      await prisma.scene.update({ where: { id: scene.id }, data });
    }
  }
  await prisma.continuityEvent.create({
    data: { projectId, sceneId: scene?.id, kind: "director", summary: command, payload: { note } },
  });
  return { note, sceneId: scene?.id };
}
