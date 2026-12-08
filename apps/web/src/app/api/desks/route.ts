import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { DeskPrivacyModeSchema } from "@virtual-office/shared";
import { requireAuth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const roomId = request.nextUrl.searchParams.get("roomId");
  const desks = await prisma.deskAssignment.findMany({
    where: roomId ? { roomId } : undefined,
    include: {
      user: { select: { id: true, displayName: true, jobTitle: true } },
    },
  });

  const unreadNotes = await prisma.deskNote.findMany({
    where: { recipientId: auth.user.id, isRead: false },
    select: { deskId: true, roomId: true },
  });

  return NextResponse.json({ desks, unreadNotes });
}

const ClaimSchema = z.object({
  roomId: z.string().min(1),
  deskId: z.string().min(1),
  targetUserId: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = ClaimSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data meja tidak valid" }, { status: 400 });
  }

  const targetUserId =
    parsed.data.targetUserId && auth.user.role === "ADMIN"
      ? parsed.data.targetUserId
      : auth.user.id;

  const existing = await prisma.deskAssignment.findUnique({
    where: {
      roomId_deskId: { roomId: parsed.data.roomId, deskId: parsed.data.deskId },
    },
  });
  if (existing && existing.userId !== targetUserId) {
    return NextResponse.json(
      { error: "Meja ini sudah diklaim oleh rekan lain" },
      { status: 409 },
    );
  }

  // Pindahkan dari meja lama bila user sudah punya meja
  await prisma.deskAssignment.deleteMany({
    where: { userId: targetUserId },
  });

  const desk = await prisma.deskAssignment.create({
    data: {
      roomId: parsed.data.roomId,
      deskId: parsed.data.deskId,
      userId: targetUserId,
    },
    include: {
      user: { select: { id: true, displayName: true, jobTitle: true } },
    },
  });

  return NextResponse.json({ desk });
}

const ConfigSchema = z.object({
  privacyMode: DeskPrivacyModeSchema.optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  decorations: z.array(z.string().max(32)).max(6).optional(),
  enforceAllAutoLock: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = ConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Pengaturan meja tidak valid" }, { status: 400 });
  }

  if (parsed.data.enforceAllAutoLock && auth.user.role === "ADMIN") {
    await prisma.deskAssignment.updateMany({
      data: { privacyMode: "AUTO_LOCK" },
    });
    return NextResponse.json({ enforced: true });
  }

  const existing = await prisma.deskAssignment.findUnique({
    where: { userId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Anda belum mengklaim meja" },
      { status: 404 },
    );
  }

  const updated = await prisma.deskAssignment.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.privacyMode ? { privacyMode: parsed.data.privacyMode } : {}),
      ...(parsed.data.color ? { color: parsed.data.color } : {}),
      ...(parsed.data.decorations ? { decorations: parsed.data.decorations } : {}),
    },
  });

  return NextResponse.json({ desk: updated });
}

export async function DELETE() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  await prisma.deskAssignment.deleteMany({
    where: { userId: auth.user.id },
  });

  return NextResponse.json({ ok: true });
}
