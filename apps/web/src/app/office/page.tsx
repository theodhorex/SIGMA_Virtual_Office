import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { recordAutoQuestEvent } from "@/lib/coins";
import { officeLocationPath } from "@/lib/office-link";
import { OfficeClient } from "./office-client";

export default async function OfficePage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string | string[]; location?: string | string[] }>;
}) {
  const { room, location } = await searchParams;
  const roomId = typeof room === "string" && room ? room : "lobby";
  const locationId = typeof location === "string" ? location : undefined;
  const user = await getCurrentUser();
  if (!user) {
    if (roomId !== "lobby" || locationId) {
      redirect(officeLocationPath(roomId, locationId, "/login"));
    }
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
      key={officeLocationPath(roomId, locationId)}
      initialRoomId={roomId}
      initialLocationId={locationId}
    />
  );
}
