import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { getQuestPeriodKey } from "@virtual-office/domain";
import { requireAuth } from "@/lib/auth";
import { grantCoinsIdempotent } from "@/lib/coins";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { id: questId } = await context.params;
  const quest = await prisma.quest.findUnique({ where: { id: questId } });
  if (!quest || !quest.isActive) {
    return NextResponse.json(
      { error: "Misi tidak ditemukan atau tidak aktif" },
      { status: 404 },
    );
  }

  const now = new Date();
  const periodKey = getQuestPeriodKey(quest.period, now);

  const claimed = await prisma.$transaction(async (tx) => {
    const updated = await tx.questProgress.updateMany({
      where: {
        userId: auth.user.id,
        questId: quest.id,
        periodKey,
        status: "COMPLETED",
      },
      data: {
        status: "CLAIMED",
        claimedAt: now,
      },
    });
    return updated.count === 1;
  });

  if (!claimed) {
    return NextResponse.json(
      { error: "Misi belum selesai atau hadiah sudah diklaim pada periode ini" },
      { status: 409 },
    );
  }

  const coinResult = await grantCoinsIdempotent({
    userId: auth.user.id,
    amount: quest.reward,
    source: "QUEST",
    refId: quest.id,
    idempotencyKey: `quest:${quest.id}:${auth.user.id}:${periodKey}`,
  });

  return NextResponse.json({
    ok: true,
    rewardGranted: coinResult.created ? coinResult.amount : 0,
  });
}
