import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const room = await prisma.room.findFirst({
    where: {
      OR: [{ id }, { slug: id }],
    },
    include: {
      publishedVersion: {
        select: {
          id: true,
          version: true,
          data: true,
        },
      },
    },
  });

  if (!room || !room.publishedVersion) {
    return NextResponse.json(
      { error: "Ruangan tidak ditemukan atau belum dipublikasikan" },
      { status: 404 },
    );
  }

  return NextResponse.json({
    room: {
      id: room.id,
      slug: room.slug,
      name: room.name,
      isLobby: room.isLobby,
      version: room.publishedVersion.version,
      data: room.publishedVersion.data,
    },
  });
}
