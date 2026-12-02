"use client";

import { useEffect, useState } from "react";

interface QuestionPayload {
  id: string;
  prompt: string;
  options: string[];
}

export function QuizModal({
  onClose,
  onCoinsUpdated,
}: {
  onClose: () => void;
  onCoinsUpdated: () => void;
}) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [question, setQuestion] = useState<QuestionPayload | null>(null);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    correctCount: number;
    totalQuestions: number;
    isWin: boolean;
    coinsGranted: number;
    dailyRemaining: number;
  } | null>(null);

  async function startQuiz() {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/games/quiz/start", { method: "POST" });
      const data = (await res.json()) as {
        sessionId?: string;
        question?: QuestionPayload;
        questionNumber?: number;
        totalQuestions?: number;
        timeLimitSeconds?: number;
        error?: string;
      };
      if (!res.ok || !data.sessionId || !data.question) {
        setError(data.error ?? "Gagal memulai kuis.");
        return;
      }
      setSessionId(data.sessionId);
      setQuestion(data.question);
      setQuestionNumber(data.questionNumber ?? 1);
      setTotalQuestions(data.totalQuestions ?? 5);
      setSecondsLeft(data.timeLimitSeconds ?? 15);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  async function submitAnswer(selectedIndex: number) {
    if (!sessionId || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/games/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedIndex }),
      });
      const data = (await res.json()) as {
        finished?: boolean;
        question?: QuestionPayload;
        questionNumber?: number;
        timeLimitSeconds?: number;
        result?: {
          correctCount: number;
          totalQuestions: number;
          isWin: boolean;
          coinsGranted: number;
          dailyRemaining: number;
        };
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Gagal mengirim jawaban.");
        return;
      }

      if (data.finished && data.result) {
        setResult(data.result);
        setQuestion(null);
        onCoinsUpdated();
      } else if (data.question) {
        setQuestion(data.question);
        setQuestionNumber(data.questionNumber ?? questionNumber + 1);
        setSecondsLeft(data.timeLimitSeconds ?? 15);
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!question || result) return;
    if (secondsLeft <= 0) {
      void submitAnswer(-1);
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, question, result]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Mesin Kuis Solo</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            Tutup
          </button>
        </div>

        {error ? (
          <p className="mt-3 rounded border border-rose-500/40 bg-rose-950/50 p-2 text-sm text-rose-200">
            {error}
          </p>
        ) : null}

        {!question && !result ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-slate-300">
              5 soal pilihan ganda, 15 detik per soal. Dapatkan 2 koin per jawaban benar (menang bila benar 4 atau lebih).
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={() => void startQuiz()}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              {loading ? "Menyiapkan..." : "Mulai Kuis"}
            </button>
          </div>
        ) : null}

        {question ? (
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                Soal {questionNumber} dari {totalQuestions}
              </span>
              <span className="font-semibold text-amber-300">
                Sisa waktu: {secondsLeft} detik
              </span>
            </div>
            <p className="text-base font-medium">{question.prompt}</p>
            <div className="space-y-2">
              {question.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={loading}
                  onClick={() => void submitAnswer(idx)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-2.5 text-left text-sm hover:border-emerald-500 hover:bg-slate-800 disabled:opacity-60"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {result ? (
          <div className="mt-4 space-y-3 rounded-lg border border-slate-800 bg-slate-950 p-4">
            <h3 className="text-base font-bold">
              {result.isWin ? "Menang!" : "Selesai"}
            </h3>
            <p className="text-sm text-slate-300">
              Jawaban benar: {result.correctCount} dari {result.totalQuestions}
            </p>
            <p className="text-sm text-emerald-400">
              Koin diperoleh: +{result.coinsGranted} (Sisa batas harian: {result.dailyRemaining})
            </p>
            <button
              type="button"
              onClick={() => void startQuiz()}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Main Lagi
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
