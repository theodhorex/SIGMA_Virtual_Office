import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import {
  REALTIME_TOKEN_TTL_SECONDS,
  SESSION_COOKIE_NAME,
  type UserRole,
} from "@virtual-office/shared";

const BCRYPT_COST = 12;
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 jam tidak aktif -> kedaluwarsa

function getAuthSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ?? "dev-auth-secret-minimal-32-karakter-ubah-di-prod";
  return new TextEncoder().encode(secret);
}

function getRealtimeSecret(): Uint8Array {
  const secret =
    process.env.REALTIME_TOKEN_SECRET ?? "dev-realtime-secret-ubah-di-prod";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateRawToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashInviteToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export interface SessionPayload {
  sub: string;
  role: UserRole;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getAuthSecret());
}

export async function verifySessionToken(
  token: string,
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (
      typeof payload.sub !== "string" ||
      (payload.role !== "MEMBER" &&
        payload.role !== "ADMIN" &&
        payload.role !== "MAPMAKER" &&
        payload.role !== "MODERATOR")
    ) {
      return null;
    }
    return { sub: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}

export async function signRealtimeToken(user: {
  id: string;
  displayName: string;
  role: UserRole;
}): Promise<string> {
  return new SignJWT({
    displayName: user.displayName,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${REALTIME_TOKEN_TTL_SECONDS}s`)
    .sign(getRealtimeSecret());
}

export async function signGuestMeetingToken(guest: {
  participantId: string;
  displayName: string;
  meetingCode: string;
}): Promise<string> {
  return new SignJWT({
    displayName: guest.displayName,
    role: "GUEST",
    meetingCode: guest.meetingCode,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(`guest:${guest.participantId}`)
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(getRealtimeSecret());
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      email: true,
      displayName: true,
      role: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) {
    return null;
  }

  return user;
}

export type AuthGuardResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse };

export async function requireAuth(): Promise<AuthGuardResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sesi tidak valid atau akun nonaktif" },
        { status: 401 },
      ),
    };
  }
  return { ok: true, user };
}

export async function requireAdmin(): Promise<AuthGuardResult> {
  const auth = await requireAuth();
  if (!auth.ok) return auth;

  if (auth.user.role !== "ADMIN") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Akses ditolak: hanya Admin yang diizinkan" },
        { status: 403 },
      ),
    };
  }
  return auth;
}

export function buildSessionCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: isProd,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
