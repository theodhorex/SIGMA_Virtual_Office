import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { INVITE_EXPIRY_HOURS } from "@virtual-office/shared";
import {
  generateRawToken,
  hashInviteToken,
  requireAdmin,
} from "@/lib/auth";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const targetUser = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true },
  });

  if (!targetUser) {
    return NextResponse.json({ error: "Pengguna tidak ditemukan" }, { status: 404 });
  }

  const rawToken = generateRawToken();
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + INVITE_EXPIRY_HOURS * 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.invite.create({
      data: {
        userId: targetUser.id,
        tokenHash,
        type: "PASSWORD_RESET",
        expiresAt,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: auth.user.id,
        action: "PASSWORD_RESET_LINK_CREATED",
        target: targetUser.id,
        metadata: { email: targetUser.email },
      },
    }),
  ]);

  return NextResponse.json({
    resetPath: `/invite?token=${rawToken}`,
    expiresAt: expiresAt.toISOString(),
  });
}
