import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { evaluateQuizScore } from "@virtual-office/domain";
import { requireAuth } from "@/lib/auth";
import { grantMiniGameCoins, recordAutoQuestEvent } from "@/lib/coins";

const AnswerSchema = z.object({
  selectedIndex: z.number().int().min(-1).max(3),
});

interface QuizState {
  questionIds: string[];
  currentIndex: number;
  questionStartedAt: string;
  correctCount: number;
  answers: Array<{
    questionId: string;
    selectedIndex: number;
    isCorrect: boolean;
    timedOut: boolean;
  }>;
}

const QUESTION_TIME_LIMIT_MS = 16_000; // 15 detik + 1 detik toleransi jaringan

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { sessionId } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format tidak valid" }, { status: 400 });
  }

  const parsed = AnswerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Pilihan jawaban tidak valid" }, { status: 400 });
  }

  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
  });

  if (!session || session.userId !== auth.user.id || session.gameType !== "quiz") {
    return NextResponse.json({ error: "Sesi kuis tidak ditemukan" }, { status: 404 });
  }

  if (session.endedAt !== null) {
    return NextResponse.json({ error: "Sesi kuis sudah selesai" }, { status: 409 });
  }

  const state = session.state as unknown as QuizState;
  const currentQuestionId = state.questionIds[state.currentIndex];
  if (!currentQuestionId) {
    return NextResponse.json({ error: "Status sesi tidak valid" }, { status: 400 });
  }

  const question = await prisma.question.findUnique({
    where: { id: currentQuestionId },
    select: { id: true, correctIndex: true },
  });
  if (!question) {
    return NextResponse.json({ error: "Soal tidak ditemukan" }, { status: 404 });
  }

  const now = new Date();
  const elapsedMs = now.getTime() - new Date(state.questionStartedAt).getTime();
  const timedOut = elapsedMs > QUESTION_TIME_LIMIT_MS;
  const isCorrect =
    !timedOut && parsed.data.selectedIndex === question.correctIndex;

  const nextCorrectCount = state.correctCount + (isCorrect ? 1 : 0);
  const nextAnswers = [
    ...state.answers,
    {
      questionId: question.id,
      selectedIndex: parsed.data.selectedIndex,
      isCorrect,
      timedOut,
    },
  ];
  const nextIndex = state.currentIndex + 1;
  const isFinished = nextIndex >= state.questionIds.length;

  if (!isFinished) {
    const nextQuestionId = state.questionIds[nextIndex];
    const nextQuestion = nextQuestionId
      ? await prisma.question.findUnique({
          where: { id: nextQuestionId },
          select: { id: true, prompt: true, options: true },
        })
      : null;

    await prisma.gameSession.update({
      where: { id: session.id },
      data: {
        score: nextCorrectCount,
        state: {
          questionIds: state.questionIds,
          currentIndex: nextIndex,
          questionStartedAt: now.toISOString(),
          correctCount: nextCorrectCount,
          answers: nextAnswers,
        },
      },
    });

    return NextResponse.json({
      finished: false,
      lastAnswer: {
        isCorrect,
        timedOut,
        correctIndex: question.correctIndex,
      },
      questionNumber: nextIndex + 1,
      totalQuestions: state.questionIds.length,
      timeLimitSeconds: 15,
      question: nextQuestion,
    });
  }

  const summary = evaluateQuizScore(nextCorrectCount);
  await prisma.gameSession.update({
    where: { id: session.id },
    data: {
      score: summary.score,
      isWin: summary.isWin,
      endedAt: now,
      state: {
        questionIds: state.questionIds,
        currentIndex: nextIndex,
        questionStartedAt: now.toISOString(),
        correctCount: nextCorrectCount,
        answers: nextAnswers,
      },
    },
  });

  const coinResult = await grantMiniGameCoins({
    userId: auth.user.id,
    requestedReward: summary.baseCoinReward,
    sessionId: session.id,
  });

  await recordAutoQuestEvent(auth.user.id, "finish_game", 1);
  if (summary.isWin) {
    await recordAutoQuestEvent(auth.user.id, "win_game", 1);
  }

  return NextResponse.json({
    finished: true,
    lastAnswer: {
      isCorrect,
      timedOut,
      correctIndex: question.correctIndex,
    },
    result: {
      correctCount: summary.score,
      totalQuestions: state.questionIds.length,
      isWin: summary.isWin,
      coinsGranted: coinResult.granted,
      dailyRemaining: coinResult.dailyRemaining,
    },
  });
}
