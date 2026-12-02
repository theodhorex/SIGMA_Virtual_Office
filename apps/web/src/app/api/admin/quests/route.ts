import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAdmin } from "@/lib/auth";

const CreateQuestSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(5).max(500),
  type: z.enum(["AUTO", "MANUAL"]),
  eventKey: z.string().trim().optional(),
  target: z.number().int().positive().max(1000).default(1),
  reward: z.number().int().positive().max(10000),
  period: z.enum(["ONCE", "DAILY", "WEEKLY"]),
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const quests = await prisma.quest.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ quests });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format tidak valid" }, { status: 400 });
  }

  const parsed = CreateQuestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data misi tidak valid" },
      { status: 400 },
    );
  }

  if (parsed.data.type === "AUTO" && !parsed.data.eventKey) {
    return NextResponse.json(
      { error: "Misi otomatis wajib memiliki eventKey" },
      { status: 400 },
    );
  }

  const quest = await prisma.$transaction(async (tx) => {
    const created = await tx.quest.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        type: parsed.data.type,
        eventKey: parsed.data.type === "AUTO" ? parsed.data.eventKey : null,
        target: parsed.data.target,
        reward: parsed.data.reward,
        period: parsed.data.period,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.id,
        action: "QUEST_CREATE",
        target: created.id,
        metadata: { title: created.title, reward: created.reward },
      },
    });

    return created;
  });

  return NextResponse.json({ quest }, { status: 201 });
}
