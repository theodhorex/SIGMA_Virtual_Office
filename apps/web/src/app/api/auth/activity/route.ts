import { NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  requireAuth,
  signSessionToken,
} from "@/lib/auth";

export async function POST() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const token = await signSessionToken({
    sub: auth.user.id,
    role: auth.user.role,
  });
  const response = NextResponse.json({ ok: true });
  response.cookies.set({ ...buildSessionCookieOptions(), value: token });
  return response;
}
