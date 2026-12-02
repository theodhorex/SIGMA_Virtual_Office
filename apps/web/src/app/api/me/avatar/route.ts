import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import {
  AvatarConfigSchema,
  DEFAULT_AVATAR_CONFIG,
} from "@virtual-office/shared";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const config = await prisma.avatarConfig.findUnique({
    where: { userId: auth.user.id },
  });

  if (!config) {
    return NextResponse.json({ avatar: DEFAULT_AVATAR_CONFIG });
  }

  return NextResponse.json({
    avatar: {
      body: config.body,
      hair: config.hair,
      top: config.top,
      bottom: config.bottom,
      accessory: config.accessory ?? "none",
    },
  });
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid" },
      { status: 400 },
    );
  }

  const parsed = AvatarConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Konfigurasi avatar tidak valid" },
      { status: 400 },
    );
  }

  const saved = await prisma.avatarConfig.upsert({
    where: { userId: auth.user.id },
    update: {
      body: parsed.data.body,
      hair: parsed.data.hair,
      top: parsed.data.top,
      bottom: parsed.data.bottom,
      accessory: parsed.data.accessory,
    },
    create: {
      userId: auth.user.id,
      body: parsed.data.body,
      hair: parsed.data.hair,
      top: parsed.data.top,
      bottom: parsed.data.bottom,
      accessory: parsed.data.accessory,
    },
  });

  return NextResponse.json({
    avatar: {
      body: saved.body,
      hair: saved.hair,
      top: saved.top,
      bottom: saved.bottom,
      accessory: saved.accessory ?? "none",
    },
  });
}
