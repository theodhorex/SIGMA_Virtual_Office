import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";
import { getLiveKitRoomService } from "@/lib/livekit";

const HostActionSchema = z.object({
  participantId: z.string().min(1),
  action: z.enum(["admit", "reject", "kick"]),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { code } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format tidak valid" }, { status: 400 });
  }

  const parsed = HostActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Aksi host tidak valid" }, { status: 400 });
  }

  const meeting = await prisma.meeting.findUnique({ where: { code } });
  if (!meeting || meeting.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Rapat tidak ditemukan atau sudah berakhir" },
      { status: 404 },
    );
  }

  // MTG-5: Kontrol host divalidasi di server
  if (meeting.hostId !== auth.user.id && auth.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Hanya host rapat yang dapat mengelola peserta" },
      { status: 403 },
    );
  }

  const participant = await prisma.meetingParticipant.findFirst({
    where: { id: parsed.data.participantId, meetingId: meeting.id },
  });
  if (!participant) {
    return NextResponse.json({ error: "Peserta tidak ditemukan" }, { status: 404 });
  }

  if (parsed.data.action === "admit") {
    await prisma.meetingParticipant.update({
      where: { id: participant.id },
      data: { lobbyStatus: "ADMITTED" },
    });
  } else if (parsed.data.action === "reject") {
    await prisma.meetingParticipant.update({
      where: { id: participant.id },
      data: { lobbyStatus: "REJECTED", leftAt: new Date() },
    });
  } else if (parsed.data.action === "kick") {
    await prisma.meetingParticipant.update({
      where: { id: participant.id },
      data: { leftAt: new Date() },
    });
    const svc = getLiveKitRoomService();
    if (svc) {
      const identity = participant.userId
        ? `user:${participant.userId}`
        : `guest:${participant.id}`;
      await svc.removeParticipant(`meeting:${meeting.code}`, identity).catch(() => {});
    }
  }

  return NextResponse.json({ ok: true });
}
