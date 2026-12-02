"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AdminUsersClient } from "./admin-users-client";

type TabKey = "users" | "quests" | "questions" | "coins";

interface QuestRow {
  id: string;
  title: string;
  type: "AUTO" | "MANUAL";
  reward: number;
  period: "ONCE" | "DAILY" | "WEEKLY";
  isActive: boolean;
}

interface SubmissionRow {
  id: string;
  note: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reason: string | null;
  progress: {
    user: { displayName: string; email: string };
    quest: { title: string; reward: number };
  };
}

interface QuestionRow {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  isActive: boolean;
}

interface SimpleUser {
  id: string;
  displayName: string;
  email: string;
}

export function AdminPanelClient() {
  const [tab, setTab] = useState<TabKey>("users");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // State Misi & Persetujuan
  const [quests, setQuests] = useState<QuestRow[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [qTitle, setQTitle] = useState("");
  const [qDesc, setQDesc] = useState("");
  const [qType, setQType] = useState<"AUTO" | "MANUAL">("MANUAL");
  const [qEventKey, setQEventKey] = useState("login_daily");
  const [qPeriod, setQPeriod] = useState<"ONCE" | "DAILY" | "WEEKLY">("DAILY");
  const [qReward, setQReward] = useState(15);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  // State Bank Soal
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [prompt, setPrompt] = useState("");
  const [opt0, setOpt0] = useState("");
  const [opt1, setOpt1] = useState("");
  const [opt2, setOpt2] = useState("");
  const [opt3, setOpt3] = useState("");
  const [correctIndex, setCorrectIndex] = useState(0);

  // State Koreksi Koin
  const [users, setUsers] = useState<SimpleUser[]>([]);
  const [coinUserId, setCoinUserId] = useState("");
  const [coinAmount, setCoinAmount] = useState(10);
  const [coinReason, setCoinReason] = useState("");

  const loadQuestsAndSubs = useCallback(async () => {
    const [qRes, sRes] = await Promise.all([
      fetch("/api/admin/quests"),
      fetch("/api/admin/submissions"),
    ]);
    if (qRes.ok) {
      const d = (await qRes.json()) as { quests?: QuestRow[] };
      setQuests(d.quests ?? []);
    }
    if (sRes.ok) {
      const d = (await sRes.json()) as { submissions?: SubmissionRow[] };
      setSubmissions(d.submissions ?? []);
    }
  }, []);

  const loadQuestions = useCallback(async () => {
    const res = await fetch("/api/admin/questions");
    if (res.ok) {
      const d = (await res.json()) as { questions?: QuestionRow[] };
      setQuestions(d.questions ?? []);
    }
  }, []);

  const loadSimpleUsers = useCallback(async () => {
    const res = await fetch("/api/admin/users");
    if (res.ok) {
      const d = (await res.json()) as { users?: SimpleUser[] };
      const list = d.users ?? [];
      setUsers(list);
      if (list[0] && !coinUserId) setCoinUserId(list[0].id);
    }
  }, [coinUserId]);

  useEffect(() => {
    setError(null);
    setFeedback(null);
    if (tab === "quests") void loadQuestsAndSubs();
    else if (tab === "questions") void loadQuestions();
    else if (tab === "coins") void loadSimpleUsers();
  }, [tab, loadQuestsAndSubs, loadQuestions, loadSimpleUsers]);

  async function handleCreateQuest(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const res = await fetch("/api/admin/quests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: qTitle,
        description: qDesc,
        type: qType,
        eventKey: qType === "AUTO" ? qEventKey : undefined,
        target: 1,
        reward: Number(qReward),
        period: qPeriod,
      }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(d.error ?? "Gagal membuat misi.");
      return;
    }
    setQTitle("");
    setQDesc("");
    setFeedback("Misi baru berhasil dibuat.");
    await loadQuestsAndSubs();
  }

  async function handleReview(id: string, decision: "APPROVED" | "REJECTED") {
    setError(null);
    setFeedback(null);
    const res = await fetch(`/api/admin/submissions/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        decision,
        reason: decision === "REJECTED" ? rejectReasons[id] ?? "" : undefined,
      }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(d.error ?? "Gagal memproses persetujuan.");
      return;
    }
    setFeedback(decision === "APPROVED" ? "Pengajuan disetujui." : "Pengajuan ditolak.");
    await loadQuestsAndSubs();
  }

  async function handleCreateQuestion(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const res = await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        options: [opt0, opt1, opt2, opt3],
        correctIndex: Number(correctIndex),
      }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(d.error ?? "Gagal menambah soal.");
      return;
    }
    setPrompt("");
    setOpt0("");
    setOpt1("");
    setOpt2("");
    setOpt3("");
    setFeedback("Soal kuis berhasil ditambahkan.");
    await loadQuestions();
  }

  async function handleToggleQuestion(q: QuestionRow) {
    const res = await fetch("/api/admin/questions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: q.id, isActive: !q.isActive }),
    });
    if (res.ok) await loadQuestions();
  }

  async function handleAdjustCoins(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const res = await fetch("/api/admin/coins/adjust", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: coinUserId,
        amount: Number(coinAmount),
        reason: coinReason,
      }),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(d.error ?? "Gagal mengoreksi koin.");
      return;
    }
    setCoinReason("");
    setFeedback("Koreksi koin berhasil dicatat di ledger dan audit log.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {(
          [
            ["users", "Pengguna"],
            ["quests", "Misi & Persetujuan"],
            ["questions", "Bank Soal Kuis"],
            ["coins", "Koreksi Koin"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === key
                ? "bg-emerald-600 text-white"
                : "border border-slate-700 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-950/60 p-3 text-sm text-rose-200"
        >
          {error}
        </div>
      ) : null}
      {feedback ? (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 p-3 text-sm text-emerald-200">
          {feedback}
        </div>
      ) : null}

      {tab === "users" ? <AdminUsersClient /> : null}

      {tab === "quests" ? (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-lg font-semibold">Buat Misi Baru</h2>
            <form onSubmit={handleCreateQuest} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={qTitle}
                onChange={(e) => setQTitle(e.target.value)}
                placeholder="Judul misi"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="number"
                required
                min={1}
                value={qReward}
                onChange={(e) => setQReward(Number(e.target.value))}
                placeholder="Hadiah koin"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={qDesc}
                onChange={(e) => setQDesc(e.target.value)}
                placeholder="Deskripsi misi"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm sm:col-span-2"
              />
              <select
                value={qType}
                onChange={(e) => setQType(e.target.value as "AUTO" | "MANUAL")}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="MANUAL">Manual (Bukti Teks)</option>
                <option value="AUTO">Otomatis (Event Server)</option>
              </select>
              <select
                value={qPeriod}
                onChange={(e) =>
                  setQPeriod(e.target.value as "ONCE" | "DAILY" | "WEEKLY")
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="ONCE">Sekali</option>
                <option value="DAILY">Harian</option>
                <option value="WEEKLY">Mingguan</option>
              </select>
              {qType === "AUTO" ? (
                <select
                  value={qEventKey}
                  onChange={(e) => setQEventKey(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm sm:col-span-2"
                >
                  <option value="login_daily">login_daily</option>
                  <option value="finish_game">finish_game</option>
                  <option value="win_game">win_game</option>
                  <option value="enter_zone">enter_zone</option>
                </select>
              ) : null}
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 sm:col-span-2"
              >
                Simpan Misi
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-lg font-semibold">Persetujuan Bukti Misi Manual</h2>
            {submissions.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">Belum ada pengajuan bukti.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-lg border border-slate-800 bg-slate-950 p-4 text-sm"
                  >
                    <p className="font-semibold">
                      {sub.progress.quest.title} · {sub.progress.user.displayName} (
                      {sub.status})
                    </p>
                    <p className="mt-1 text-slate-300">Bukti: {sub.note}</p>
                    {sub.status === "PENDING" ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleReview(sub.id, "APPROVED")}
                          className="rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                        >
                          Setujui
                        </button>
                        <input
                          type="text"
                          value={rejectReasons[sub.id] ?? ""}
                          onChange={(e) =>
                            setRejectReasons((prev) => ({
                              ...prev,
                              [sub.id]: e.target.value,
                            }))
                          }
                          placeholder="Alasan penolakan (wajib)..."
                          className="flex-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleReview(sub.id, "REJECTED")}
                          className="rounded bg-rose-600 px-3 py-1 text-xs font-semibold text-white"
                        >
                          Tolak
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-lg font-semibold">Daftar Misi ({quests.length})</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {quests.map((q) => (
                <li
                  key={q.id}
                  className="flex justify-between rounded border border-slate-800 bg-slate-950 px-3 py-2"
                >
                  <span>
                    {q.title} ({q.type} · {q.period})
                  </span>
                  <span className="text-emerald-400">+{q.reward} koin</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}

      {tab === "questions" ? (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-lg font-semibold">Tambah Soal Kuis</h2>
            <form onSubmit={handleCreateQuestion} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Pertanyaan kuis"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                type="text"
                required
                value={opt0}
                onChange={(e) => setOpt0(e.target.value)}
                placeholder="Pilihan A (index 0)"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={opt1}
                onChange={(e) => setOpt1(e.target.value)}
                placeholder="Pilihan B (index 1)"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={opt2}
                onChange={(e) => setOpt2(e.target.value)}
                placeholder="Pilihan C (index 2)"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={opt3}
                onChange={(e) => setOpt3(e.target.value)}
                placeholder="Pilihan D (index 3)"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
              <select
                value={correctIndex}
                onChange={(e) => setCorrectIndex(Number(e.target.value))}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              >
                <option value={0}>Kunci: Pilihan A</option>
                <option value={1}>Kunci: Pilihan B</option>
                <option value={2}>Kunci: Pilihan C</option>
                <option value={3}>Kunci: Pilihan D</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                Tambah Soal
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-lg font-semibold">Bank Soal ({questions.length})</h2>
            <div className="mt-3 space-y-2 text-sm">
              {questions.map((q) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between gap-4 rounded border border-slate-800 bg-slate-950 px-3 py-2"
                >
                  <div>
                    <p className="font-medium">{q.prompt}</p>
                    <p className="text-xs text-slate-400">
                      Status: {q.isActive ? "Aktif" : "Nonaktif"} · Kunci: #
                      {q.correctIndex + 1}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleQuestion(q)}
                    className="rounded border border-slate-700 px-2.5 py-1 text-xs hover:bg-slate-800"
                  >
                    {q.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === "coins" ? (
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-lg font-semibold">Koreksi Koin Manual (Audit Log)</h2>
          <form onSubmit={handleAdjustCoins} className="mt-4 grid gap-3 sm:grid-cols-2">
            <select
              value={coinUserId}
              onChange={(e) => setCoinUserId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} ({u.email})
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              value={coinAmount}
              onChange={(e) => setCoinAmount(Number(e.target.value))}
              placeholder="Jumlah (+ tambah / - kurang)"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              minLength={5}
              value={coinReason}
              onChange={(e) => setCoinReason(e.target.value)}
              placeholder="Alasan koreksi (wajib dicatat di audit log)"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm sm:col-span-2"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 sm:col-span-2"
            >
              Terapkan Koreksi Koin
            </button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
