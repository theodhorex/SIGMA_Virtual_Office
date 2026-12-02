import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { getLeaderboardStartDate } from "@virtual-office/domain";
import { requireAuth } from "@/lib/auth";

const CategorySchema = z.enum([
  "coins_earned",
  "games_played",
  "games_won",
  "quests_completed",
]);

const PeriodSchema = z.enum(["week", "month", "all"]);

interface LeaderboardRow {
  userId: string;
  displayName: string;
  score: number;
  achievedAt: Date;
}

function rankEntries(rows: LeaderboardRow[], selfUserId: string) {
  const sorted = [...rows].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.achievedAt.getTime() - b.achievedAt.getTime();
  });

  const ranked = sorted.map((row, index) => ({
    rank: index + 1,
    userId: row.userId,
    displayName: row.displayName,
    score: row.score,
  }));

  return {
    top: ranked.slice(0, 20),
    self: ranked.find((entry) => entry.userId === selfUserId) ?? null,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const categoryResult = CategorySchema.safeParse(
    searchParams.get("category") ?? "coins_earned",
  );
  const periodResult = PeriodSchema.safeParse(
    searchParams.get("period") ?? "week",
  );

  if (!categoryResult.success || !periodResult.success) {
    return NextResponse.json(
      { error: "Parameter category atau period tidak valid" },
      { status: 400 },
    );
  }

  const category = categoryResult.data;
  const period = periodResult.data;
  const startDate = getLeaderboardStartDate(period, new Date());

  const users = await prisma.user.findMany({
    where: { isActive: true },
    select: { id: true, displayName: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u.displayName]));
  const rows: LeaderboardRow[] = [];

  if (category === "coins_earned") {
    const grouped = await prisma.coinTransaction.groupBy({
      by: ["userId"],
      where: {
        amount: { gt: 0 },
        ...(startDate ? { createdAt: { gte: startDate } } : {}),
      },
      _sum: { amount: true },
      _max: { createdAt: true },
    });
    for (const g of grouped) {
      const displayName = userMap.get(g.userId);
      if (!displayName) continue;
      rows.push({
        userId: g.userId,
        displayName,
        score: g._sum.amount ?? 0,
        achievedAt: g._max.createdAt ?? new Date(0),
      });
    }
  } else if (category === "games_played" || category === "games_won") {
    const grouped = await prisma.gameSession.groupBy({
      by: ["userId"],
      where: {
        endedAt: { not: null },
        ...(category === "games_won" ? { isWin: true } : {}),
        ...(startDate ? { startedAt: { gte: startDate } } : {}),
      },
      _count: { _all: true },
      _max: { endedAt: true },
    });
    for (const g of grouped) {
      const displayName = userMap.get(g.userId);
      if (!displayName) continue;
      rows.push({
        userId: g.userId,
        displayName,
        score: g._count._all,
        achievedAt: g._max.endedAt ?? new Date(0),
      });
    }
  } else {
    const grouped = await prisma.questProgress.groupBy({
      by: ["userId"],
      where: {
        status: "CLAIMED",
        ...(startDate ? { claimedAt: { gte: startDate } } : {}),
      },
      _count: { _all: true },
      _max: { claimedAt: true },
    });
    for (const g of grouped) {
      const displayName = userMap.get(g.userId);
      if (!displayName) continue;
      rows.push({
        userId: g.userId,
        displayName,
        score: g._count._all,
        achievedAt: g._max.claimedAt ?? new Date(0),
      });
    }
  }

  return NextResponse.json({
    category,
    period,
    ...rankEntries(rows, auth.user.id),
  });
}
