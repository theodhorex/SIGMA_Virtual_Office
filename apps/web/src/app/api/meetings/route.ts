import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const meetings = await prisma.meeting.findMany({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      host: { select: { displayName: true } },
      _count: {
        select: {
          participants: { where: { leftAt: null, lobbyStatus: "ADMITTED" } },
        },
      },
    },
  });

  return NextResponse.json({
    meetings: meetings.map((m) => ({
      id: m.id,
      code: m.code,
      hostName: m.host.displayName,
      isHost: m.hostId === auth.user.id,
      participantCount: m._count.participants,
      createdAt: m.createdAt,
    })),
  });
}

export async function POST() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const code = randomBytes(9).toString("base64url");
  const meeting = await prisma.meeting.create({
    data: {
      code,
      hostId: auth.user.id,
      status: "ACTIVE",
    },
    select: {
      id: true,
      code: true,
      status: true,
      createdAt: true,
    },
  });

  return NextResponse.json(
    {
      meeting,
      meetPath: `/meet/${meeting.code}`,
    },
    { status: 201 },
  );
}
