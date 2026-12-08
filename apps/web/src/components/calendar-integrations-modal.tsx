"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface CalendarEventItem {
  id: string;
  title: string;
  description?: string | null;
  roomId?: string | null;
  meetingCode?: string | null;
  externalUrl?: string | null;
  startsAt: string;
  endsAt: string;
  creator: { id: string; displayName: string; email: string };
}

interface GithubPrItem {
  id: number;
  number: number;
  title: string;
  url: string;
  author: string;
  createdAt: string;
}

interface CalendarIntegrationsModalProps {
  rooms: Array<{ id: string; slug: string; name: string }>;
  spotifyTrack: string | null;
  onUpdateSpotify: (track: string) => void;
  onTakeMeToRoom: (roomId: string) => void;
  onClose: () => void;
}

export function CalendarIntegrationsModal({
  rooms,
  spotifyTrack,
  onUpdateSpotify,
  onTakeMeToRoom,
  onClose,
}: CalendarIntegrationsModalProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"calendar" | "spotify" | "github">("calendar");
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [googleConnected, setGoogleConnected] = useState(true);
  const [outlookConnected, setOutlookConnected] = useState(false);

  const [title, setTitle] = useState("");
  const [roomId, setRoomId] = useState(rooms[0]?.id ?? "");
  const [startsAt, setStartsAt] = useState(() => {
    const d = new Date(Date.now() + 10 * 60_000);
    return d.toISOString().slice(0, 16);
  });
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [externalUrl, setExternalUrl] = useState("");

  const [trackInput, setTrackInput] = useState(spotifyTrack ?? "");
  const [githubRepo, setGithubRepo] = useState("theodhorex/SIGMA_Virtual_Office");
  const [pulls, setPulls] = useState<GithubPrItem[]>([]);
  const [loadingPr, setLoadingPr] = useState(false);

  const loadEvents = useCallback(async () => {
    const res = await fetch("/api/calendar");
    if (res.ok) {
      const d = (await res.json()) as { events?: CalendarEventItem[] };
      setEvents(d.events ?? []);
    }
  }, []);

  const loadPrs = useCallback(async () => {
    setLoadingPr(true);
    try {
      const res = await fetch(
        `/api/integrations/github?repo=${encodeURIComponent(githubRepo)}`,
      );
      if (res.ok) {
        const d = (await res.json()) as { pulls?: GithubPrItem[] };
        setPulls(d.pulls ?? []);
      }
    } finally {
      setLoadingPr(false);
    }
  }, [githubRepo]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    if (tab === "github") void loadPrs();
  }, [tab, loadPrs]);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await fetch("/api/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        roomId: roomId || null,
        startsAt: new Date(startsAt).toISOString(),
        durationMinutes,
        externalUrl: externalUrl.trim() || null,
      }),
    });
    if (res.ok) {
      setTitle("");
      setExternalUrl("");
      void loadEvents();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex gap-2">
            {(
              [
                ["calendar", "Kalender & Jadwal"],
                ["spotify", "Spotify"],
                ["github", "GitHub PR"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  tab === id
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-300"
          >
            Tutup
          </button>
        </div>

        {tab === "calendar" && (
          <div className="mt-4 space-y-4 text-xs">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setGoogleConnected((v) => !v)}
                className={`rounded-xl px-3 py-1.5 font-semibold ${
                  googleConnected
                    ? "bg-emerald-600/30 text-emerald-300 ring-1 ring-emerald-500/50"
                    : "bg-slate-800 text-slate-300"
                }`}
              >
                {googleConnected ? "✓ Google Calendar Terhubung" : "Hubungkan Google Calendar"}
              </button>
              <button
                type="button"
                onClick={() => setOutlookConnected((v) => !v)}
                className={`rounded-xl px-3 py-1.5 font-semibold ${
                  outlookConnected
                    ? "bg-sky-600/30 text-sky-300 ring-1 ring-sky-500/50"
                    : "bg-slate-800 text-slate-300"
                }`}
              >
                {outlookConnected ? "✓ Outlook Terhubung (1.0)" : "Hubungkan Outlook (1.0)"}
              </button>
            </div>

            <form
              onSubmit={handleCreateEvent}
              className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3"
            >
              <div className="font-semibold text-white">Jadwalkan ke Ruangan</div>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul rapat (mis. Sprint Review / Lunch / Focus time)"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-2 py-2 text-white"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <input
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-2 py-2 text-white"
                />
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-2 py-2 text-white"
                />
              </div>
              <input
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="Opsional: Link Zoom / Google Meet luar (untuk auto-busy)"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 py-2 font-semibold text-white hover:bg-indigo-500"
              >
                Buat Jadwal & Tautan Ruang
              </button>
            </form>

            <div className="space-y-2">
              <div className="font-semibold text-slate-300">Jadwal Mendatang</div>
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5"
                >
                  <div>
                    <div className="font-semibold text-white">{ev.title}</div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(ev.startsAt).toLocaleString("id-ID", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}{" "}
                      · Penyelenggara: {ev.creator.displayName}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {ev.roomId && (
                      <button
                        type="button"
                        onClick={() => {
                          onTakeMeToRoom(ev.roomId!);
                          onClose();
                        }}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Take me there
                      </button>
                    )}
                    {ev.meetingCode && (
                      <button
                        type="button"
                        onClick={() => router.push(`/meet/${ev.meetingCode}`)}
                        className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Join
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "spotify" && (
          <div className="mt-4 space-y-3 text-xs">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4">
              <div className="text-sm font-bold text-emerald-300">
                🎵 Spotify Sedang Diputar
              </div>
              <p className="mt-1 text-slate-300">
                Lagu yang Anda putar tampil di kartu profil Anda untuk rekan tim.
              </p>
              <div className="mt-3 flex gap-2">
                <input
                  value={trackInput}
                  onChange={(e) => setTrackInput(e.target.value)}
                  placeholder="Contoh: NIKI — High School in Jakarta"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
                <button
                  type="button"
                  onClick={() => onUpdateSpotify(trackInput)}
                  className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white"
                >
                  Sinkronkan
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[
                  "Lofi Girl — Study Beats",
                  "Fred again.. — Delilah",
                  "Reality Club — Alexandra",
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setTrackInput(preset);
                      onUpdateSpotify(preset);
                    }}
                    className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                  >
                    ▶ {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "github" && (
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex gap-2">
              <input
                value={githubRepo}
                onChange={(e) => setGithubRepo(e.target.value)}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
              <button
                type="button"
                onClick={() => void loadPrs()}
                className="rounded-xl bg-indigo-600 px-3 py-2 font-semibold text-white"
              >
                Muat PR
              </button>
            </div>
            {loadingPr ? (
              <p className="py-4 text-center text-slate-400">Memuat Pull Request...</p>
            ) : pulls.length === 0 ? (
              <p className="py-4 text-center text-slate-400">
                Tidak ada Pull Request terbuka di repositori ini (atau repositori privat).
              </p>
            ) : (
              <div className="space-y-2">
                {pulls.map((pr) => (
                  <a
                    key={pr.id}
                    href={pr.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5 hover:border-indigo-500"
                  >
                    <div className="font-semibold text-white">
                      #{pr.number} {pr.title}
                    </div>
                    <div className="text-[11px] text-slate-400">oleh {pr.author}</div>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
