import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";
import { getLiveKitRoomService } from "@/lib/livekit";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { code } = await context.params;
  const meeting = await prisma.meeting.findUnique({ where: { code } });
  if (!meeting) {
    return NextResponse.json({ error: "Rapat tidak ditemukan" }, { status: 404 });
  }

  if (meeting.hostId !== auth.user.id && auth.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Hanya host rapat yang dapat mengakhiri rapat" },
      { status: 403 },
    );
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.meeting.update({
      where: { id: meeting.id },
      data: { status: "ENDED", endedAt: now },
    }),
    prisma.meetingParticipant.updateMany({
      where: { meetingId: meeting.id, leftAt: null },
      data: { leftAt: now },
    }),
  ]);

  const svc = getLiveKitRoomService();
  if (svc) {
    await svc.deleteRoom(`meeting:${meeting.code}`).catch(() => {});
  }

  return NextResponse.json({ ok: true });
}
