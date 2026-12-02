import { Prisma, prisma, type CoinSource } from "@virtual-office/db";
import {
  calculateMiniGameReward,
  getJakartaDayStart,
  getQuestPeriodKey,
} from "@virtual-office/domain";
import { DAILY_MINI_GAME_COIN_LIMIT } from "@virtual-office/shared";

export async function getUserCoinBalance(userId: string): Promise<number> {
  const agg = await prisma.coinTransaction.aggregate({
    where: { userId },
    _sum: { amount: true },
  });
  return agg._sum.amount ?? 0;
}

export async function getEarnedMiniGameCoinsToday(
  userId: string,
  now: Date = new Date(),
): Promise<number> {
  const dayStart = getJakartaDayStart(now);
  const agg = await prisma.coinTransaction.aggregate({
    where: {
      userId,
      source: "MINI_GAME",
      amount: { gt: 0 },
      createdAt: { gte: dayStart },
    },
    _sum: { amount: true },
  });
  return agg._sum.amount ?? 0;
}

/**
 * Mencatat transaksi koin secara append-only dan idempoten.
 * Bila idempotencyKey sudah pernah dipakai, tidak membuat transaksi baru.
 */
export async function grantCoinsIdempotent(params: {
  userId: string;
  amount: number;
  source: CoinSource;
  refId?: string;
  idempotencyKey: string;
}): Promise<{ created: boolean; amount: number }> {
  if (params.amount === 0) {
    return { created: false, amount: 0 };
  }

  try {
    await prisma.coinTransaction.create({
      data: {
        userId: params.userId,
        amount: params.amount,
        source: params.source,
        refId: params.refId,
        idempotencyKey: params.idempotencyKey,
      },
    });
    return { created: true, amount: params.amount };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { created: false, amount: 0 };
    }
    throw error;
  }
}

export async function grantMiniGameCoins(params: {
  userId: string;
  requestedReward: number;
  sessionId: string;
}): Promise<{ granted: number; dailyRemaining: number }> {
  const earnedToday = await getEarnedMiniGameCoinsToday(params.userId);
  const allowed = calculateMiniGameReward(
    earnedToday,
    params.requestedReward,
    DAILY_MINI_GAME_COIN_LIMIT,
  );

  if (allowed <= 0) {
    return {
      granted: 0,
      dailyRemaining: Math.max(0, DAILY_MINI_GAME_COIN_LIMIT - earnedToday),
    };
  }

  const res = await grantCoinsIdempotent({
    userId: params.userId,
    amount: allowed,
    source: "MINI_GAME",
    refId: params.sessionId,
    idempotencyKey: `minigame:${params.sessionId}:${params.userId}`,
  });

  const newEarned = earnedToday + (res.created ? res.amount : 0);
  return {
    granted: res.created ? res.amount : 0,
    dailyRemaining: Math.max(0, DAILY_MINI_GAME_COIN_LIMIT - newEarned),
  };
}

export async function recordAutoQuestEvent(
  userId: string,
  eventKey: string,
  incrementBy = 1,
): Promise<void> {
  const quests = await prisma.quest.findMany({
    where: { isActive: true, type: "AUTO", eventKey },
  });

  const now = new Date();
  for (const quest of quests) {
    const periodKey = getQuestPeriodKey(quest.period, now);
    const existing = await prisma.questProgress.findUnique({
      where: {
        userId_questId_periodKey: {
          userId,
          questId: quest.id,
          periodKey,
        },
      },
    });

    if (existing?.status === "CLAIMED") continue;

    const nextProgress = Math.min(
      quest.target,
      (existing?.progress ?? 0) + incrementBy,
    );
    const nextStatus =
      nextProgress >= quest.target ? "COMPLETED" : "IN_PROGRESS";

    await prisma.questProgress.upsert({
      where: {
        userId_questId_periodKey: {
          userId,
          questId: quest.id,
          periodKey,
        },
      },
      update: {
        progress: nextProgress,
        status: nextStatus,
      },
      create: {
        userId,
        questId: quest.id,
        periodKey,
        progress: nextProgress,
        status: nextStatus,
      },
    });
  }
}
