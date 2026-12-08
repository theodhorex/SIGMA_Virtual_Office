import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { ProfileUpdateSchema } from "@virtual-office/shared";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const profile = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: {
      id: true,
      email: true,
      displayName: true,
      role: true,
      jobTitle: true,
      bio: true,
      customStatusEmoji: true,
      customStatusText: true,
      appStatus: true,
      themePreference: true,
      spotifyTrack: true,
    },
  });

  return NextResponse.json({ profile });
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = ProfileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data profil tidak valid" },
      { status: 400 },
    );
  }

  const updated = await prisma.user.update({
    where: { id: auth.user.id },
    data: {
      ...(parsed.data.displayName !== undefined
        ? { displayName: parsed.data.displayName }
        : {}),
      ...(parsed.data.jobTitle !== undefined
        ? { jobTitle: parsed.data.jobTitle }
        : {}),
      ...(parsed.data.bio !== undefined ? { bio: parsed.data.bio } : {}),
      ...(parsed.data.customStatusEmoji !== undefined
        ? { customStatusEmoji: parsed.data.customStatusEmoji }
        : {}),
      ...(parsed.data.customStatusText !== undefined
        ? { customStatusText: parsed.data.customStatusText }
        : {}),
      ...(parsed.data.appStatus !== undefined
        ? { appStatus: parsed.data.appStatus }
        : {}),
      ...(parsed.data.themePreference !== undefined
        ? { themePreference: parsed.data.themePreference }
        : {}),
      ...(parsed.data.spotifyTrack !== undefined
        ? { spotifyTrack: parsed.data.spotifyTrack }
        : {}),
    },
    select: {
      id: true,
      displayName: true,
      role: true,
      jobTitle: true,
      bio: true,
      customStatusEmoji: true,
      customStatusText: true,
      appStatus: true,
      themePreference: true,
      spotifyTrack: true,
    },
  });

  return NextResponse.json({ profile: updated });
}
