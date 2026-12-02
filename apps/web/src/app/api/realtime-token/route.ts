import { NextResponse } from "next/server";
import { requireAuth, signRealtimeToken } from "@/lib/auth";

export async function POST() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const token = await signRealtimeToken({
    id: auth.user.id,
    displayName: auth.user.displayName,
    role: auth.user.role,
  });

  return NextResponse.json({ token });
}
