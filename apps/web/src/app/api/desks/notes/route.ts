import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const notes = await prisma.deskNote.findMany({
    where: { recipientId: auth.user.id },
    orderBy: { createdAt: "desc" },
    take: 25,
    include: {
      author: { select: { id: true, displayName: true } },
    },
  });

  return NextResponse.json({ notes });
}

const CreateNoteSchema = z.object({
  roomId: z.string().min(1),
  deskId: z.string().min(1),
  recipientId: z.string().min(1),
  giftIcon: z.string().max(8).default("🎁"),
  message: z.string().trim().min(1).max(280),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = CreateNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Catatan meja tidak valid" }, { status: 400 });
  }

  const note = await prisma.deskNote.create({
    data: {
      roomId: parsed.data.roomId,
      deskId: parsed.data.deskId,
      authorId: auth.user.id,
      recipientId: parsed.data.recipientId,
      giftIcon: parsed.data.giftIcon,
      message: parsed.data.message,
    },
  });

  return NextResponse.json({ note }, { status: 201 });
}

export async function PATCH() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  await prisma.deskNote.updateMany({
    where: { recipientId: auth.user.id, isRead: false },
    data: { isRead: true },
  });

  return NextResponse.json({ ok: true });
}
