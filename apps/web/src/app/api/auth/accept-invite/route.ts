import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { AcceptInviteSchema } from "@virtual-office/shared";
import { hashInviteToken, hashPassword } from "@/lib/auth";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid" }, { status: 400 });
  }

  const parsed = AcceptInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid" },
      { status: 400 },
    );
  }

  const { token, password, displayName } = parsed.data;
  const tokenHash = hashInviteToken(token);
  const now = new Date();

  const invite = await prisma.invite.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!invite || invite.usedAt !== null || invite.expiresAt <= now) {
    return NextResponse.json(
      { error: "Tautan undangan atau reset tidak valid atau sudah kedaluwarsa" },
      { status: 400 },
    );
  }

  const passwordHash = await hashPassword(password);

  const claimed = await prisma.$transaction(async (tx) => {
    const updated = await tx.invite.updateMany({
      where: {
        id: invite.id,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });

    if (updated.count !== 1) {
      return false;
    }

    await tx.user.update({
      where: { id: invite.userId },
      data: {
        passwordHash,
        ...(displayName ? { displayName } : {}),
      },
    });

    return true;
  });

  if (!claimed) {
    return NextResponse.json(
      { error: "Tautan sudah digunakan atau kedaluwarsa" },
      { status: 409 },
    );
  }

  return NextResponse.json({ ok: true });
}
