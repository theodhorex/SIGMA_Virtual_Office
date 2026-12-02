import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { LoginSchema } from "@virtual-office/shared";
import {
  buildSessionCookieOptions,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

// Hash dummy untuk menyamakan waktu proses saat email tidak ditemukan.
const DUMMY_BCRYPT_HASH =
  "$2b$12$C6UzMDM.H6dfI/f/IKcEeO6H4r8c8G/z7t3b2e0Q5z8Q2J1z5G1y2";

export async function POST(request: NextRequest) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rate = checkRateLimit(`login:${clientIp}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan masuk. Coba lagi sebentar." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid" }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Email atau kata sandi salah" },
      { status: 400 },
    );
  }

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      displayName: true,
      role: true,
      isActive: true,
      passwordHash: true,
    },
  });

  const passwordValid = await verifyPassword(
    password,
    user ? user.passwordHash : DUMMY_BCRYPT_HASH,
  );

  // Jangan membocorkan apakah email terdaftar atau akun nonaktif.
  if (!user || !user.isActive || !passwordValid) {
    return NextResponse.json(
      { error: "Email atau kata sandi salah" },
      { status: 401 },
    );
  }

  const token = await signSessionToken({ sub: user.id, role: user.role });
  const response = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
    },
  });

  response.cookies.set({ ...buildSessionCookieOptions(), value: token });
  return response;
}
