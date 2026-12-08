import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";

function makeDmKey(a: string, b: string): string {
  return [a, b].sort().join(":");
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const channelId = request.nextUrl.searchParams.get("channelId");
  const dmUserId = request.nextUrl.searchParams.get("dmUserId");
  const parentId = request.nextUrl.searchParams.get("parentId");
  const q = request.nextUrl.searchParams.get("q")?.trim();

  const where: Record<string, unknown> = {};
  if (parentId) {
    where.parentId = parentId;
  } else {
    where.parentId = null;
  }

  if (channelId) {
    where.channelId = channelId;
  } else if (dmUserId) {
    where.dmKey = makeDmKey(auth.user.id, dmUserId);
  }

  if (q) {
    where.text = { contains: q, mode: "insensitive" };
  }

  const messages = await prisma.chatMessage.findMany({
    where,
    orderBy: { createdAt: "asc" },
    take: 80,
    include: {
      sender: { select: { id: true, displayName: true } },
      _count: { select: { replies: true } },
    },
  });

  return NextResponse.json({ messages });
}

const SendSchema = z.object({
  channelId: z.string().optional(),
  dmUserId: z.string().optional(),
  parentId: z.string().optional(),
  text: z.string().trim().min(1).max(2000),
  attachmentUrl: z.string().max(500).optional().nullable(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = SendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Pesan tidak valid" }, { status: 400 });
  }

  if (!parsed.data.channelId && !parsed.data.dmUserId && !parsed.data.parentId) {
    return NextResponse.json(
      { error: "Target channel atau DM wajib diisi" },
      { status: 400 },
    );
  }

  const msg = await prisma.chatMessage.create({
    data: {
      channelId: parsed.data.channelId ?? null,
      dmKey: parsed.data.dmUserId
        ? makeDmKey(auth.user.id, parsed.data.dmUserId)
        : null,
      parentId: parsed.data.parentId ?? null,
      senderId: auth.user.id,
      text: parsed.data.text,
      attachmentUrl: parsed.data.attachmentUrl ?? null,
      reactions: {},
    },
    include: {
      sender: { select: { id: true, displayName: true } },
      _count: { select: { replies: true } },
    },
  });

  return NextResponse.json({ message: msg }, { status: 201 });
}

const ReactSchema = z.object({
  messageId: z.string().min(1),
  emoji: z.string().min(1).max(8),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = ReactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Reaksi tidak valid" }, { status: 400 });
  }

  const existing = await prisma.chatMessage.findUnique({
    where: { id: parsed.data.messageId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Pesan tidak ditemukan" }, { status: 404 });
  }

  const reactions = (existing.reactions ?? {}) as Record<string, string[]>;
  const list = new Set(reactions[parsed.data.emoji] ?? []);
  if (list.has(auth.user.id)) {
    list.delete(auth.user.id);
  } else {
    list.add(auth.user.id);
  }
  const nextReactions = { ...reactions, [parsed.data.emoji]: Array.from(list) };
  if (nextReactions[parsed.data.emoji]?.length === 0) {
    delete nextReactions[parsed.data.emoji];
  }

  const updated = await prisma.chatMessage.update({
    where: { id: existing.id },
    data: { reactions: nextReactions },
  });

  return NextResponse.json({ message: updated });
}
