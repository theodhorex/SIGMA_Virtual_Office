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
      customSkin: config.customSkin ?? null,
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

  // Cek kepemilikan item berbayar toko jika dipilih
  const selectedKeys = [parsed.data.top, parsed.data.accessory].filter(
    (k) => k === "top-5" || k === "top-6" || k === "crown" || k === "scarf",
  );
  if (selectedKeys.length > 0) {
    const owned = await prisma.userItem.findMany({
      where: {
        userId: auth.user.id,
        item: { assetKey: { in: selectedKeys } },
      },
      include: { item: { select: { assetKey: true } } },
    });
    const ownedKeys = new Set(owned.map((o) => o.item.assetKey));
    for (const key of selectedKeys) {
      if (!ownedKeys.has(key)) {
        return NextResponse.json(
          { error: "Item premium belum dibeli di Toko" },
          { status: 403 },
        );
      }
    }
  }

  const saved = await prisma.avatarConfig.upsert({
    where: { userId: auth.user.id },
    update: {
      body: parsed.data.body,
      hair: parsed.data.hair,
      top: parsed.data.top,
      bottom: parsed.data.bottom,
      accessory: parsed.data.accessory,
      customSkin: parsed.data.customSkin ?? null,
    },
    create: {
      userId: auth.user.id,
      body: parsed.data.body,
      hair: parsed.data.hair,
      top: parsed.data.top,
      bottom: parsed.data.bottom,
      accessory: parsed.data.accessory,
      customSkin: parsed.data.customSkin ?? null,
    },
  });

  return NextResponse.json({
    avatar: {
      body: saved.body,
      hair: saved.hair,
      top: saved.top,
      bottom: saved.bottom,
      accessory: saved.accessory ?? "none",
      customSkin: saved.customSkin ?? null,
    },
  });
}
