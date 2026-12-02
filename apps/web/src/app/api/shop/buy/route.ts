import { NextRequest, NextResponse } from "next/server";
import { Prisma, prisma } from "@virtual-office/db";
import { BuyItemSchema } from "@virtual-office/shared";
import { requireAuth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid" }, { status: 400 });
  }

  const parsed = BuyItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "ID item tidak valid" }, { status: 400 });
  }

  const item = await prisma.item.findUnique({
    where: { id: parsed.data.itemId },
  });
  if (!item || !item.isActive) {
    return NextResponse.json(
      { error: "Item tidak ditemukan atau tidak tersedia" },
      { status: 404 },
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const alreadyOwned = await tx.userItem.findUnique({
        where: {
          userId_itemId: {
            userId: auth.user.id,
            itemId: item.id,
          },
        },
      });
      if (alreadyOwned) {
        return { status: "already_owned" as const };
      }

      const agg = await tx.coinTransaction.aggregate({
        where: { userId: auth.user.id },
        _sum: { amount: true },
      });
      const currentBalance = agg._sum.amount ?? 0;

      if (currentBalance < item.price) {
        return { status: "insufficient_funds" as const, balance: currentBalance };
      }

      await tx.userItem.create({
        data: {
          userId: auth.user.id,
          itemId: item.id,
        },
      });

      await tx.coinTransaction.create({
        data: {
          userId: auth.user.id,
          amount: -item.price,
          source: "SHOP_PURCHASE",
          refId: item.id,
          idempotencyKey: `shop:${item.id}:${auth.user.id}`,
        },
      });

      return {
        status: "purchased" as const,
        newBalance: currentBalance - item.price,
      };
    });

    if (result.status === "already_owned") {
      return NextResponse.json(
        { error: "Item ini sudah Anda miliki" },
        { status: 409 },
      );
    }
    if (result.status === "insufficient_funds") {
      return NextResponse.json(
        { error: "Saldo koin tidak mencukupi" },
        { status: 400 },
      );
    }

    return NextResponse.json({
      ok: true,
      newBalance: result.newBalance,
      item: {
        id: item.id,
        name: item.name,
        assetKey: item.assetKey,
        slot: item.slot,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Item ini sudah Anda miliki" },
        { status: 409 },
      );
    }
    throw error;
  }
}
