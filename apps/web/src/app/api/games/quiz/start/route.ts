import { NextResponse } from "next/server";
import { prisma } from "@virtual-office/db";
import { requireAuth } from "@/lib/auth";

const QUIZ_QUESTION_COUNT = 5;
const QUESTION_TIME_LIMIT_SECONDS = 15;

export async function POST() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const activeQuestions = await prisma.question.findMany({
    where: { isActive: true },
    select: { id: true, prompt: true, options: true },
  });

  if (activeQuestions.length < QUIZ_QUESTION_COUNT) {
    return NextResponse.json(
      { error: "Bank soal belum mencukupi (minimal 5 soal aktif)" },
      { status: 400 },
    );
  }

  // Acak soal dengan Fisher-Yates
  const shuffled = [...activeQuestions];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = shuffled[i];
    const swap = shuffled[j];
    if (temp && swap) {
      shuffled[i] = swap;
      shuffled[j] = temp;
    }
  }

  const selected = shuffled.slice(0, QUIZ_QUESTION_COUNT);
  const firstQuestion = selected[0];
  if (!firstQuestion) {
    return NextResponse.json({ error: "Gagal memilih soal" }, { status: 500 });
  }

  const nowIso = new Date().toISOString();
  const session = await prisma.gameSession.create({
    data: {
      userId: auth.user.id,
      gameType: "quiz",
      state: {
        questionIds: selected.map((q) => q.id),
        currentIndex: 0,
        questionStartedAt: nowIso,
        correctCount: 0,
        answers: [],
      },
    },
  });

  return NextResponse.json({
    sessionId: session.id,
    totalQuestions: QUIZ_QUESTION_COUNT,
    timeLimitSeconds: QUESTION_TIME_LIMIT_SECONDS,
    questionNumber: 1,
    question: {
      id: firstQuestion.id,
      prompt: firstQuestion.prompt,
      options: firstQuestion.options,
    },
  });
}
