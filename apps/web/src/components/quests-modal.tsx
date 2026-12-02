"use client";

import { useCallback, useEffect, useState } from "react";

interface QuestItem {
  id: string;
  title: string;
  description: string;
  type: "AUTO" | "MANUAL";
  target: number;
  reward: number;
  period: "ONCE" | "DAILY" | "WEEKLY";
  progress: number;
  status: "IN_PROGRESS" | "COMPLETED" | "CLAIMED";
  latestSubmission: {
    status: "PENDING" | "APPROVED" | "REJECTED";
    note: string;
    reason: string | null;
  } | null;
}

export function QuestsModal({
  onClose,
  onCoinsUpdated,
}: {
  onClose: () => void;
  onCoinsUpdated: () => void;
}) {
  const [quests, setQuests] = useState<QuestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const loadQuests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/quests");
      const data = (await res.json()) as { quests?: QuestItem[]; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal memuat daftar misi.");
        return;
      }
      setQuests(data.quests ?? []);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQuests();
  }, [loadQuests]);

  async function handleClaim(questId: string) {
    setError(null);
    const res = await fetch(`/api/quests/${questId}/claim`, { method: "POST" });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Gagal mengklaim hadiah.");
      return;
    }
    onCoinsUpdated();
    await loadQuests();
  }

  async function handleSubmitManual(questId: string) {
    setError(null);
    const note = notes[questId] ?? "";
    const res = await fetch(`/api/quests/${questId}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Gagal mengirim bukti misi.");
      return;
    }
    setNotes((prev) => ({ ...prev, [questId]: "" }));
    await loadQuests();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Papan Misi</h2>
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

        {loading ? (
          <p className="mt-4 text-sm text-slate-400">Memuat misi...</p>
        ) : quests.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">Belum ada misi tersedia.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {quests.map((q) => (
              <div
                key={q.id}
                className="rounded-lg border border-slate-800 bg-slate-950 p-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold">{q.title}</h3>
                    <p className="text-xs text-slate-400">{q.description}</p>
                    <p className="mt-1 text-xs text-emerald-400">
                      Hadiah: {q.reward} koin · Periode: {q.period} · Progres:{" "}
                      {q.progress}/{q.target}
                    </p>
                  </div>
                  {q.status === "COMPLETED" ? (
                    <button
                      type="button"
                      onClick={() => void handleClaim(q.id)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      Klaim
                    </button>
                  ) : q.status === "CLAIMED" ? (
                    <span className="rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300">
                      Sudah Diklaim
                    </span>
                  ) : null}
                </div>

                {q.type === "MANUAL" && q.status === "IN_PROGRESS" ? (
                  <div className="mt-3 space-y-2 border-t border-slate-800 pt-3">
                    {q.latestSubmission?.status === "PENDING" ? (
                      <p className="text-xs text-amber-300">
                        Bukti sedang ditinjau Admin: &ldquo;{q.latestSubmission.note}&rdquo;
                      </p>
                    ) : (
                      <>
                        {q.latestSubmission?.status === "REJECTED" ? (
                          <p className="text-xs text-rose-300">
                            Ditolak: {q.latestSubmission.reason ?? "Tidak memenuhi syarat"}. Silakan kirim ulang.
                          </p>
                        ) : null}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={notes[q.id] ?? ""}
                            onChange={(e) =>
                              setNotes((prev) => ({
                                ...prev,
                                [q.id]: e.target.value,
                              }))
                            }
                            placeholder="Tulis bukti penyelesaian misi..."
                            className="flex-1 rounded border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSubmitManual(q.id)}
                            className="rounded bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                          >
                            Kirim Bukti
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
