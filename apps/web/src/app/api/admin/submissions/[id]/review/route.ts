import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAdmin } from "@/lib/auth";

const ReviewSubmissionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  reason: z.string().trim().max(300).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format tidak valid" }, { status: 400 });
  }

  const parsed = ReviewSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Keputusan tidak valid" }, { status: 400 });
  }

  if (
    parsed.data.decision === "REJECTED" &&
    (!parsed.data.reason || parsed.data.reason.length < 3)
  ) {
    return NextResponse.json(
      { error: "Penolakan wajib disertai alasan minimal 3 karakter" },
      { status: 400 },
    );
  }

  const submission = await prisma.questSubmission.findUnique({
    where: { id },
    include: { progress: { include: { quest: true } } },
  });

  if (!submission || submission.status !== "PENDING") {
    return NextResponse.json(
      { error: "Pengajuan tidak ditemukan atau sudah ditinjau" },
      { status: 404 },
    );
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.questSubmission.update({
      where: { id },
      data: {
        status: parsed.data.decision,
        reviewerId: auth.user.id,
        reason: parsed.data.reason ?? null,
        reviewedAt: now,
      },
    });

    if (parsed.data.decision === "APPROVED") {
      await tx.questProgress.update({
        where: { id: submission.progressId },
        data: {
          progress: submission.progress.quest.target,
          status: "COMPLETED",
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: auth.user.id,
        action: `QUEST_SUBMISSION_${parsed.data.decision}`,
        target: id,
        metadata: { reason: parsed.data.reason ?? null },
      },
    });
  });

  return NextResponse.json({ ok: true });
}
