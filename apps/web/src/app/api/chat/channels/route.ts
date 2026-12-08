import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const channels = await prisma.chatChannel.findMany({
    orderBy: { createdAt: "asc" },
  });

  const users = await prisma.user.findMany({
    where: { isActive: true, id: { not: auth.user.id } },
    select: { id: true, displayName: true, jobTitle: true },
    orderBy: { displayName: "asc" },
  });

  return NextResponse.json({ channels, users });
}

const CreateChannelSchema = z.object({
  name: z.string().trim().min(2).max(40),
  isPrivate: z.boolean().default(false),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = CreateChannelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Nama channel tidak valid" }, { status: 400 });
  }

  const slug = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  if (!slug) {
    return NextResponse.json({ error: "Slug tidak valid" }, { status: 400 });
  }

  const channel = await prisma.chatChannel.upsert({
    where: { slug },
    update: {},
    create: {
      slug,
      name: parsed.data.name,
      isPrivate: parsed.data.isPrivate,
    },
  });

  return NextResponse.json({ channel }, { status: 201 });
}
