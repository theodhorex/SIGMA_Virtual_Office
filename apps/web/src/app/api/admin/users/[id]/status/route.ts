import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { ToggleUserActiveSchema } from "@virtual-office/shared";
import { requireAdmin } from "@/lib/auth";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid" }, { status: 400 });
  }

  const parsed = ToggleUserActiveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data status tidak valid" }, { status: 400 });
  }

  if (id === auth.user.id && !parsed.data.isActive) {
    return NextResponse.json(
      { error: "Admin tidak dapat menonaktifkan akun sendiri" },
      { status: 400 },
    );
  }

  const existing = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Pengguna tidak ditemukan" }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id },
      data: { isActive: parsed.data.isActive },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        isActive: true,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.id,
        action: parsed.data.isActive ? "USER_ACTIVATE" : "USER_DEACTIVATE",
        target: user.id,
        metadata: { email: user.email },
      },
    });

    return user;
  });

  return NextResponse.json({ user: updated });
}
