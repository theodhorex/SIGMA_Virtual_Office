import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { code } = await context.params;
  const meeting = await prisma.meeting.findUnique({
    where: { code },
    select: { id: true },
  });
  if (!meeting) {
    return NextResponse.json({ error: "Rapat tidak ditemukan" }, { status: 404 });
  }

  const notes = await prisma.meetingNote.findMany({
    where: { meetingId: meeting.id },
    orderBy: { createdAt: "desc" },
    include: {
      createdBy: { select: { id: true, displayName: true } },
    },
  });

  return NextResponse.json({ notes });
}

const CreateNoteSchema = z.object({
  transcript: z.string().trim().min(1).max(15000),
});

function buildMeetingSummary(transcript: string): string {
  const lines = transcript
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const actionItems = lines.filter((l) =>
    /(akan|tolong|lanjut|perlu|todo|task|target|deadline|besok|setuju)/i.test(l),
  );
  const keyPoints = lines.slice(0, 4);
  const parts: string[] = [];
  parts.push(`Ringkasan (${lines.length} baris transkrip):`);
  for (const kp of keyPoints) {
    parts.push(`• ${kp}`);
  }
  if (actionItems.length > 0) {
    parts.push("\nTindak Lanjut Terdeteksi:");
    for (const act of actionItems.slice(0, 5)) {
      parts.push(`- [ ] ${act}`);
    }
  }
  return parts.join("\n");
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { code } = await context.params;
  const meeting = await prisma.meeting.findUnique({
    where: { code },
    select: { id: true },
  });
  if (!meeting) {
    return NextResponse.json({ error: "Rapat tidak ditemukan" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = CreateNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Transkrip kosong" }, { status: 400 });
  }

  const aiSummary = buildMeetingSummary(parsed.data.transcript);
  const note = await prisma.meetingNote.create({
    data: {
      meetingId: meeting.id,
      transcript: parsed.data.transcript,
      aiSummary,
      createdById: auth.user.id,
    },
    include: {
      createdBy: { select: { id: true, displayName: true } },
    },
  });

  return NextResponse.json({ note }, { status: 201 });
}
