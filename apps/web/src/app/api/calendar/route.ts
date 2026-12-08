import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const events = await prisma.calendarEvent.findMany({
    orderBy: { startsAt: "asc" },
    take: 30,
    include: {
      creator: { select: { id: true, displayName: true, email: true } },
    },
  });

  return NextResponse.json({ events });
}

const CreateEventSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300).optional(),
  roomId: z.string().optional().nullable(),
  startsAt: z.string(),
  durationMinutes: z.number().int().min(5).max(240).default(30),
  externalUrl: z.string().max(300).optional().nullable(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = CreateEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data acara tidak valid" }, { status: 400 });
  }

  const startsAt = new Date(parsed.data.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    return NextResponse.json({ error: "Waktu mulai tidak valid" }, { status: 400 });
  }
  const endsAt = new Date(startsAt.getTime() + parsed.data.durationMinutes * 60_000);
  const meetingCode = randomBytes(4).toString("hex");

  await prisma.meeting.create({
    data: {
      code: meetingCode,
      hostId: auth.user.id,
      status: "ACTIVE",
    },
  });

  const event = await prisma.calendarEvent.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      roomId: parsed.data.roomId ?? null,
      meetingCode,
      externalUrl: parsed.data.externalUrl ?? null,
      startsAt,
      endsAt,
      creatorId: auth.user.id,
      attendees: [auth.user.email],
    },
    include: {
      creator: { select: { id: true, displayName: true, email: true } },
    },
  });

  return NextResponse.json({ event }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID wajib diisi" }, { status: 400 });
  }

  await prisma.calendarEvent.deleteMany({
    where: {
      id,
      ...(auth.user.role === "ADMIN" ? {} : { creatorId: auth.user.id }),
    },
  });

  return NextResponse.json({ ok: true });
}
