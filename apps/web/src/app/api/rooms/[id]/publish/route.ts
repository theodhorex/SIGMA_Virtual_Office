import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { RoomDataSchema } from "@virtual-office/shared";
import { requireAuth } from "@/lib/auth";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  if (auth.user.role !== "ADMIN" && auth.user.role !== "MAPMAKER") {
    return NextResponse.json(
      { error: "Hanya Admin atau Mapmaker yang dapat mempublikasikan ruangan" },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  const room = await prisma.room.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    include: {
      versions: { orderBy: { version: "desc" }, take: 1 },
    },
  });
  if (!room) {
    return NextResponse.json({ error: "Ruangan tidak ditemukan" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = RoomDataSchema.safeParse(body?.data ?? body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Struktur peta tidak valid: " + (parsed.error.issues[0]?.message ?? "") },
      { status: 400 },
    );
  }

  const nextVersion = (room.versions[0]?.version ?? 0) + 1;

  const created = await prisma.$transaction(async (tx) => {
    await tx.roomVersion.updateMany({
      where: { roomId: room.id, status: "PUBLISHED" },
      data: { status: "ARCHIVED" },
    });

    const ver = await tx.roomVersion.create({
      data: {
        roomId: room.id,
        version: nextVersion,
        data: parsed.data,
        status: "PUBLISHED",
        createdBy: auth.user.id,
      },
    });

    await tx.room.update({
      where: { id: room.id },
      data: { publishedVersionId: ver.id },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.id,
        action: "ROOM_PUBLISH",
        target: room.slug,
        metadata: { version: nextVersion },
      },
    });

    return ver;
  });

  return NextResponse.json({ version: created });
}
