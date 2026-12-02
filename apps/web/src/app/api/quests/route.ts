import { NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { getQuestPeriodKey } from "@virtual-office/domain";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const quests = await prisma.quest.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
  });

  const now = new Date();
  const progresses = await prisma.questProgress.findMany({
    where: { userId: auth.user.id },
    include: {
      submissions: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  const progressMap = new Map(
    progresses.map((p) => [`${p.questId}:${p.periodKey}`, p]),
  );

  const items = quests.map((quest) => {
    const periodKey = getQuestPeriodKey(quest.period, now);
    const prog = progressMap.get(`${quest.id}:${periodKey}`);
    const latestSubmission = prog?.submissions[0] ?? null;

    return {
      id: quest.id,
      title: quest.title,
      description: quest.description,
      type: quest.type,
      eventKey: quest.eventKey,
      target: quest.target,
      reward: quest.reward,
      period: quest.period,
      periodKey,
      progress: prog?.progress ?? 0,
      status: prog?.status ?? "IN_PROGRESS",
      latestSubmission: latestSubmission
        ? {
            id: latestSubmission.id,
            status: latestSubmission.status,
            note: latestSubmission.note,
            reason: latestSubmission.reason,
          }
        : null,
    };
  });

  return NextResponse.json({ quests: items });
}
