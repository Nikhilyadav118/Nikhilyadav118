import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { listProjects } from "@/services/projectService";

export default async function VoiceStudioRedirect() {
  const session = await auth();
  const projects = await listProjects(session!.user.id);
  if (projects[0]) redirect(`/studio/${projects[0].id}/audio`);
  redirect("/projects/new");
}
