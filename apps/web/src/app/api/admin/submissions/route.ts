import { NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const submissions = await prisma.questSubmission.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      progress: {
        include: {
          user: { select: { id: true, email: true, displayName: true } },
          quest: { select: { id: true, title: true, reward: true } },
        },
      },
    },
  });

  return NextResponse.json({ submissions });
}
