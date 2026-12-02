import { NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const rooms = await prisma.room.findMany({
    where: { publishedVersionId: { not: null } },
    orderBy: [{ isLobby: "desc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      isLobby: true,
    },
  });

  return NextResponse.json({ rooms });
}
