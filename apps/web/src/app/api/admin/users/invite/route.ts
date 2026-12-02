import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import {
  CreateInviteSchema,
  INVITE_EXPIRY_HOURS,
} from "@virtual-office/shared";
import {
  generateRawToken,
  hashInviteToken,
  requireAdmin,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid" }, { status: 400 });
  }

  const parsed = CreateInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data undangan tidak valid" },
      { status: 400 },
    );
  }

  const { email, displayName, role } = parsed.data;
  const rawToken = generateRawToken();
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + INVITE_EXPIRY_HOURS * 60 * 60 * 1000);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "Email sudah terdaftar" },
      { status: 409 },
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        displayName,
        role,
        // Hash tidak valid untuk login sampai pengguna menyelesaikan tautan undangan.
        passwordHash: `PENDING_INVITE_${generateRawToken()}`,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        isActive: true,
      },
    });

    await tx.invite.create({
      data: {
        userId: user.id,
        tokenHash,
        type: "INVITE",
        expiresAt,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.id,
        action: "USER_INVITE",
        target: user.id,
        metadata: { email: user.email, role: user.role },
      },
    });

    return user;
  });

  return NextResponse.json(
    {
      user: result,
      invitePath: `/invite?token=${rawToken}`,
      expiresAt: expiresAt.toISOString(),
    },
    { status: 201 },
  );
}
