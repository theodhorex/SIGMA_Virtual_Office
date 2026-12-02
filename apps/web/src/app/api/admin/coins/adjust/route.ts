import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAdmin } from "@/lib/auth";
import { grantCoinsIdempotent } from "@/lib/coins";

const AdjustCoinSchema = z.object({
  userId: z.string().min(1),
  amount: z.number().int().refine((n) => n !== 0, "Jumlah tidak boleh 0"),
  reason: z.string().trim().min(5, "Alasan wajib minimal 5 karakter").max(300),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format tidak valid" }, { status: 400 });
  }

  const parsed = AdjustCoinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid" },
      { status: 400 },
    );
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: { id: true, email: true },
  });
  if (!targetUser) {
    return NextResponse.json(
      { error: "Pengguna tidak ditemukan" },
      { status: 404 },
    );
  }

  const idempotencyKey = `admin-adjust:${randomUUID()}`;
  await grantCoinsIdempotent({
    userId: targetUser.id,
    amount: parsed.data.amount,
    source: "ADMIN_ADJUSTMENT",
    refId: auth.user.id,
    idempotencyKey,
  });

  await prisma.auditLog.create({
    data: {
      actorId: auth.user.id,
      action: "COIN_ADMIN_ADJUST",
      target: targetUser.id,
      metadata: {
        amount: parsed.data.amount,
        reason: parsed.data.reason,
      },
    },
  });

  return NextResponse.json({ ok: true });
}
