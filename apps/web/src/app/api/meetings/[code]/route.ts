import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { getCurrentUser } from "@/lib/auth";
import { isLiveKitConfigured } from "@/lib/livekit";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  const user = await getCurrentUser();
  const participantId = new URL(request.url).searchParams.get("participantId");

  const meeting = await prisma.meeting.findUnique({
    where: { code },
    include: {
      host: { select: { id: true, displayName: true } },
      participants: {
        where: { leftAt: null },
        orderBy: { joinedAt: "asc" },
        include: {
          user: { select: { id: true, displayName: true } },
        },
      },
    },
  });

  if (!meeting) {
    return NextResponse.json(
      { error: "Rapat tidak ditemukan" },
      { status: 404 },
    );
  }

  const isHost = Boolean(
    user && (user.id === meeting.hostId || user.role === "ADMIN"),
  );

  const waitingGuests = isHost
    ? meeting.participants
        .filter((p) => p.lobbyStatus === "WAITING")
        .map((p) => ({
          id: p.id,
          name: p.guestName ?? p.user?.displayName ?? "Tamu",
          joinedAt: p.joinedAt,
        }))
    : [];

  const activeParticipants = meeting.participants
    .filter((p) => p.lobbyStatus === "ADMITTED")
    .map((p) => ({
      id: p.id,
      userId: p.userId,
      name: p.user?.displayName ?? p.guestName ?? "Peserta",
      isHost: p.userId === meeting.hostId,
    }));

  const ownRecord = participantId
    ? meeting.participants.find((p) => p.id === participantId)
    : user
      ? meeting.participants.find((p) => p.userId === user.id)
      : undefined;

  return NextResponse.json({
    meeting: {
      code: meeting.code,
      status: meeting.status,
      hostName: meeting.host.displayName,
      isHost,
      liveKitConfigured: isLiveKitConfigured(),
      liveKitUrl: process.env.NEXT_PUBLIC_LIVEKIT_URL ?? null,
    },
    selfParticipant: ownRecord
      ? { id: ownRecord.id, lobbyStatus: ownRecord.lobbyStatus }
      : null,
    waitingGuests,
    participants: activeParticipants,
  });
}
