import { NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";
import { getUserCoinBalance } from "@/lib/coins";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const [items, ownedRows, balance] = await Promise.all([
    prisma.item.findMany({
      where: { isActive: true },
      orderBy: [{ price: "asc" }, { name: "asc" }],
      select: {
        id: true,
        slot: true,
        name: true,
        price: true,
        assetKey: true,
      },
    }),
    prisma.userItem.findMany({
      where: { userId: auth.user.id },
      select: { itemId: true },
    }),
    getUserCoinBalance(auth.user.id),
  ]);

  const ownedSet = new Set(ownedRows.map((r) => r.itemId));

  return NextResponse.json({
    balance,
    items: items.map((item) => ({
      ...item,
      owned: ownedSet.has(item.id),
    })),
  });
}
