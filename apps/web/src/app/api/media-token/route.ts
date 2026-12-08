import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { findPrivateZoneAt } from "@virtual-office/domain";
import { RoomDataSchema } from "@virtual-office/shared";
import { requireAuth } from "@/lib/auth";
import { createLiveKitToken, isLiveKitConfigured } from "@/lib/livekit";

const MediaTokenRequestSchema = z.object({
  roomId: z.string().min(1),
  zoneId: z.string().min(1).nullable().optional(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format tidak valid" }, { status: 400 });
  }

  const parsed = MediaTokenRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Parameter ruangan tidak valid" }, { status: 400 });
  }

  const room = await prisma.room.findFirst({
    where: {
      OR: [{ id: parsed.data.roomId }, { slug: parsed.data.roomId }],
    },
    include: { publishedVersion: { select: { data: true } } },
  });
  if (!room || !room.publishedVersion) {
    return NextResponse.json({ error: "Ruangan tidak ditemukan" }, { status: 404 });
  }

  const roomDataParsed = RoomDataSchema.safeParse(room.publishedVersion.data);
  if (!roomDataParsed.success) {
    return NextResponse.json({ error: "Data ruangan tidak valid" }, { status: 500 });
  }

  // PRX-3: Validasi zona privat di server
  const requestedZone = parsed.data.zoneId ?? null;
  let liveKitRoomName = `office-open:${room.id}`;

  if (requestedZone) {
    const dbUser = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: { lastRoomId: true, lastX: true, lastY: true },
    });

    const checkX = parsed.data.x ?? dbUser?.lastX ?? -1;
    const checkY = parsed.data.y ?? dbUser?.lastY ?? -1;
    const actualZone = findPrivateZoneAt(roomDataParsed.data, checkX, checkY);

    if (actualZone !== requestedZone) {
      return NextResponse.json(
        { error: "Akses zona privat ditolak: posisi berada di luar zona" },
        { status: 403 },
      );
    }

    liveKitRoomName = `office-private:${room.id}:${requestedZone}`;
  }

  const token = await createLiveKitToken({
    roomName: liveKitRoomName,
    identity: `user:${auth.user.id}`,
    name: auth.user.displayName,
  });

  return NextResponse.json({
    roomName: liveKitRoomName,
    token,
    liveKitConfigured: isLiveKitConfigured(),
    liveKitUrl: process.env.NEXT_PUBLIC_LIVEKIT_URL ?? null,
  });
}
