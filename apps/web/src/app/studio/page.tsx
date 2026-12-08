import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { StudioClient } from "./studio-client";

export default async function StudioPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN" && user.role !== "MAPMAKER") {
    redirect("/office");
  }

  return <StudioClient user={{ id: user.id, displayName: user.displayName, role: user.role }} />;
}
