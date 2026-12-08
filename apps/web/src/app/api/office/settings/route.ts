import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";

const UpdateOfficeSettingsSchema = z.object({
  guestPolicy: z.enum(["REQUEST", "LINK_ONLY", "CLOSED"]).optional(),
  teamAreaAllHear: z.boolean().optional(),
  autoLockDesks: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const settings = await prisma.officeSettings.upsert({
    where: { id: "default" },
    create: { id: "default" },
    update: {},
  });

  return NextResponse.json({ settings });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  if (auth.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Hanya Admin yang dapat mengubah pengaturan kantor" },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = UpdateOfficeSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Format pengaturan tidak valid" }, { status: 400 });
  }

  const settings = await prisma.officeSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      guestPolicy: parsed.data.guestPolicy ?? "REQUEST",
      teamAreaAllHear: parsed.data.teamAreaAllHear ?? false,
      autoLockDesks: parsed.data.autoLockDesks ?? false,
    },
    update: {
      ...(parsed.data.guestPolicy !== undefined
        ? { guestPolicy: parsed.data.guestPolicy }
        : {}),
      ...(parsed.data.teamAreaAllHear !== undefined
        ? { teamAreaAllHear: parsed.data.teamAreaAllHear }
        : {}),
      ...(parsed.data.autoLockDesks !== undefined
        ? { autoLockDesks: parsed.data.autoLockDesks }
        : {}),
    },
  });

  return NextResponse.json({ settings });
}
