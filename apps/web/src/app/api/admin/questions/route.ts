import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { requireAdmin } from "@/lib/auth";

const QuestionCreateSchema = z.object({
  prompt: z.string().trim().min(5).max(300),
  options: z.array(z.string().trim().min(1).max(120)).length(4),
  correctIndex: z.number().int().min(0).max(3),
});

const QuestionPatchSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().trim().min(5).max(300).optional(),
  options: z.array(z.string().trim().min(1).max(120)).length(4).optional(),
  correctIndex: z.number().int().min(0).max(3).optional(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const questions = await prisma.question.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ questions });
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

  const parsed = QuestionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data soal tidak valid" },
      { status: 400 },
    );
  }

  const question = await prisma.$transaction(async (tx) => {
    const created = await tx.question.create({
      data: {
        prompt: parsed.data.prompt,
        options: parsed.data.options,
        correctIndex: parsed.data.correctIndex,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: auth.user.id,
        action: "QUESTION_CREATE",
        target: created.id,
      },
    });
    return created;
  });

  return NextResponse.json({ question }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format tidak valid" }, { status: 400 });
  }

  const parsed = QuestionPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data pembaruan tidak valid" }, { status: 400 });
  }

  const { id, ...updates } = parsed.data;
  const question = await prisma.$transaction(async (tx) => {
    const updated = await tx.question.update({
      where: { id },
      data: updates,
    });
    await tx.auditLog.create({
      data: {
        actorId: auth.user.id,
        action: "QUESTION_UPDATE",
        target: updated.id,
      },
    });
    return updated;
  });

  return NextResponse.json({ question });
}
