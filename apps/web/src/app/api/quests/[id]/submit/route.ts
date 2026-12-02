import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { getQuestPeriodKey } from "@virtual-office/domain";
import { requireAuth } from "@/lib/auth";

const SubmitQuestSchema = z.object({
  note: z.string().trim().min(5, "Bukti teks minimal 5 karakter").max(500),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { id: questId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format tidak valid" }, { status: 400 });
  }

  const parsed = SubmitQuestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Bukti tidak valid" },
      { status: 400 },
    );
  }

  const quest = await prisma.quest.findUnique({ where: { id: questId } });
  if (!quest || !quest.isActive || quest.type !== "MANUAL") {
    return NextResponse.json(
      { error: "Misi manual tidak ditemukan" },
      { status: 404 },
    );
  }

  const periodKey = getQuestPeriodKey(quest.period, new Date());
  const progress = await prisma.questProgress.upsert({
    where: {
      userId_questId_periodKey: {
        userId: auth.user.id,
        questId: quest.id,
        periodKey,
      },
    },
    update: {},
    create: {
      userId: auth.user.id,
      questId: quest.id,
      periodKey,
      progress: 0,
      status: "IN_PROGRESS",
    },
  });

  if (progress.status === "CLAIMED" || progress.status === "COMPLETED") {
    return NextResponse.json(
      { error: "Misi periode ini sudah disetujui atau diklaim" },
      { status: 409 },
    );
  }

  const pending = await prisma.questSubmission.findFirst({
    where: { progressId: progress.id, status: "PENDING" },
  });
  if (pending) {
    return NextResponse.json(
      { error: "Pengajuan sebelumnya masih menunggu persetujuan Admin" },
      { status: 409 },
    );
  }

  const submission = await prisma.questSubmission.create({
    data: {
      progressId: progress.id,
      note: parsed.data.note,
      status: "PENDING",
    },
  });

  return NextResponse.json({ submission }, { status: 201 });
}
