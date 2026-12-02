"use client";

import { useEffect, useState } from "react";

interface LeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  score: number;
}

export function LeaderboardModal({ onClose }: { onClose: () => void }) {
  const [category, setCategory] = useState("coins_earned");
  const [period, setPeriod] = useState("week");
  const [top, setTop] = useState<LeaderboardEntry[]>([]);
  const [self, setSelf] = useState<LeaderboardEntry | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/leaderboard?category=${category}&period=${period}`,
        );
        const data = (await res.json()) as {
          top?: LeaderboardEntry[];
          self?: LeaderboardEntry | null;
        };
        if (!cancelled && res.ok) {
          setTop(data.top ?? []);
          setSelf(data.self ?? null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [category, period]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Papan Peringkat</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            Tutup
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded border border-slate-700 bg-slate-950 px-3 py-1.5"
          >
            <option value="coins_earned">Koin Diperoleh</option>
            <option value="games_played">Game Dimainkan</option>
            <option value="games_won">Game Dimenangkan</option>
            <option value="quests_completed">Misi Selesai</option>
          </select>

          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded border border-slate-700 bg-slate-950 px-3 py-1.5"
          >
            <option value="week">Minggu Ini</option>
            <option value="month">Bulan Ini</option>
            <option value="all">Sepanjang Waktu</option>
          </select>
        </div>

        {self ? (
          <div className="mt-4 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-4 py-2 text-sm text-emerald-200">
            Peringkat Anda: <strong>#{self.rank}</strong> ({self.score})
          </div>
        ) : null}

        {loading ? (
          <p className="mt-4 text-sm text-slate-400">Memuat peringkat...</p>
        ) : top.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">Belum ada data peringkat.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-800 rounded-lg border border-slate-800 bg-slate-950">
            {top.map((entry) => (
              <div
                key={entry.userId}
                className="flex items-center justify-between px-4 py-2.5 text-sm"
              >
                <span>
                  <span className="mr-3 font-bold text-slate-400">
                    #{entry.rank}
                  </span>
                  {entry.displayName}
                </span>
                <span className="font-semibold text-emerald-400">
                  {entry.score}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
