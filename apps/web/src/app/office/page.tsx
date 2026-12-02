import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { recordAutoQuestEvent } from "@/lib/coins";
import { OfficeClient } from "./office-client";

export default async function OfficePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // Picu event login harian secara otomatis saat masuk kantor.
  await recordAutoQuestEvent(user.id, "login_daily", 1);

  return (
    <OfficeClient
      user={{
        id: user.id,
        displayName: user.displayName,
        role: user.role,
      }}
      initialRoomId="lobby"
    />
  );
}
