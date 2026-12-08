import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const event = await prisma.spaceEvent.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ event });
}

const UpdateEventSchema = z.object({
  title: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  announcement: z.string().trim().max(300).optional().nullable(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  if (auth.user.role !== "ADMIN" && auth.user.role !== "MODERATOR") {
    return NextResponse.json({ error: "Hanya Admin/Moderator" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = UpdateEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data acara tidak valid" }, { status: 400 });
  }

  const active = await prisma.spaceEvent.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });
  if (!active) {
    return NextResponse.json({ error: "Acara tidak ditemukan" }, { status: 404 });
  }

  const updated = await prisma.spaceEvent.update({
    where: { id: active.id },
    data: {
      ...(parsed.data.title ? { title: parsed.data.title } : {}),
      ...(parsed.data.description ? { description: parsed.data.description } : {}),
      ...(parsed.data.announcement !== undefined
        ? { announcement: parsed.data.announcement }
        : {}),
    },
  });

  return NextResponse.json({ event: updated });
}
