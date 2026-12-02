import { NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { DAILY_MINI_GAME_COIN_LIMIT } from "@virtual-office/shared";
import { requireAuth } from "@/lib/auth";
import {
  getEarnedMiniGameCoinsToday,
  getUserCoinBalance,
} from "@/lib/coins";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const [balance, earnedToday, transactions] = await Promise.all([
    getUserCoinBalance(auth.user.id),
    getEarnedMiniGameCoinsToday(auth.user.id),
    prisma.coinTransaction.findMany({
      where: { userId: auth.user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        amount: true,
        source: true,
        refId: true,
        createdAt: true,
      },
    }),
  ]);

  return NextResponse.json({
    balance,
    dailyMiniGameEarned: earnedToday,
    dailyMiniGameLimit: DAILY_MINI_GAME_COIN_LIMIT,
    transactions,
  });
}
