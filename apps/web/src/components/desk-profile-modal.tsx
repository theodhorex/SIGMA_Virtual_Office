"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  AppStatus,
  DeskPrivacyMode,
  ThemePreference,
} from "@virtual-office/shared";

interface DeskInfo {
  id: string;
  roomId: string;
  deskId: string;
  userId: string;
  privacyMode: DeskPrivacyMode;
  color: string;
  decorations: string[];
  user: { id: string; displayName: string; jobTitle?: string | null };
}

interface DeskNoteItem {
  id: string;
  giftIcon: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  author: { id: string; displayName: string };
}

interface DeskProfileModalProps {
  initialTab?: "profile" | "desk" | "notes";
  selfUserId: string;
  selfRole: string;
  roomId: string;
  selectedDeskId?: string | null;
  availableDeskIds: string[];
  theme: ThemePreference;
  onThemeChange: (t: ThemePreference) => void;
  onProfileSaved: (data: {
    displayName?: string;
    jobTitle?: string | null;
    bio?: string | null;
    customStatusEmoji?: string | null;
    customStatusText?: string | null;
    appStatus?: AppStatus;
    spotifyTrack?: string | null;
  }) => void;
  onDesksUpdated: () => void;
  onClose: () => void;
}

const DECORATION_OPTIONS = [
  { id: "plant", label: "🪴 Tanaman" },
  { id: "coffee", label: "☕ Cangkir Kopi" },
  { id: "lamp", label: "💡 Lampu Meja" },
  { id: "plushie", label: "🧸 Maskot" },
  { id: "dual_screen", label: "🖥️ Monitor Ganda" },
];

export function DeskProfileModal({
  initialTab = "profile",
  selfUserId,
  selfRole,
  roomId,
  selectedDeskId,
  availableDeskIds,
  theme,
  onThemeChange,
  onProfileSaved,
  onDesksUpdated,
  onClose,
}: DeskProfileModalProps) {
  const [tab, setTab] = useState<"profile" | "desk" | "notes">(initialTab);
  const [displayName, setDisplayName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [bio, setBio] = useState("");
  const [customEmoji, setCustomEmoji] = useState("");
  const [customText, setCustomText] = useState("");
  const [appStatus, setAppStatus] = useState<AppStatus>("none");
  const [spotifyTrack, setSpotifyTrack] = useState("");
  const [desks, setDesks] = useState<DeskInfo[]>([]);
  const [notes, setNotes] = useState<DeskNoteItem[]>([]);
  const [noteMessage, setNoteMessage] = useState("");
  const [noteGift, setNoteGift] = useState("🎁");
  const [noteRecipientId, setNoteRecipientId] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [pRes, dRes, nRes] = await Promise.all([
      fetch("/api/me/profile"),
      fetch(`/api/desks?roomId=${roomId}`),
      fetch("/api/desks/notes"),
    ]);
    if (pRes.ok) {
      const pd = (await pRes.json()) as {
        profile?: {
          displayName?: string;
          jobTitle?: string | null;
          bio?: string | null;
          customStatusEmoji?: string | null;
          customStatusText?: string | null;
          appStatus?: AppStatus;
          spotifyTrack?: string | null;
        };
      };
      if (pd.profile) {
        setDisplayName(pd.profile.displayName ?? "");
        setJobTitle(pd.profile.jobTitle ?? "");
        setBio(pd.profile.bio ?? "");
        setCustomEmoji(pd.profile.customStatusEmoji ?? "");
        setCustomText(pd.profile.customStatusText ?? "");
        setAppStatus(pd.profile.appStatus ?? "none");
        setSpotifyTrack(pd.profile.spotifyTrack ?? "");
      }
    }
    if (dRes.ok) {
      const dd = (await dRes.json()) as { desks?: DeskInfo[] };
      setDesks(dd.desks ?? []);
    }
    if (nRes.ok) {
      const nd = (await nRes.json()) as { notes?: DeskNoteItem[] };
      setNotes(nd.notes ?? []);
    }
  }, [roomId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const myDesk = desks.find((d) => d.userId === selfUserId);
  const activeDeskId = selectedDeskId ?? myDesk?.deskId ?? availableDeskIds[0] ?? "prod-desk-1";
  const deskOwner = desks.find((d) => d.deskId === activeDeskId);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/me/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName,
        jobTitle: jobTitle || null,
        bio: bio || null,
        customStatusEmoji: customEmoji || null,
        customStatusText: customText || null,
        appStatus,
        themePreference: theme,
        spotifyTrack: spotifyTrack || null,
      }),
    });
    if (res.ok) {
      onProfileSaved({
        displayName,
        jobTitle: jobTitle || null,
        bio: bio || null,
        customStatusEmoji: customEmoji || null,
        customStatusText: customText || null,
        appStatus,
        spotifyTrack: spotifyTrack || null,
      });
      setNotice("Profil dan status berhasil disimpan.");
    }
  };

  const handleClaimDesk = async (deskId: string) => {
    const res = await fetch("/api/desks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId, deskId }),
    });
    if (res.ok) {
      setNotice(`Meja ${deskId} berhasil diklaim!`);
      await loadData();
      onDesksUpdated();
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      setNotice(d.error ?? "Gagal mengklaim meja.");
    }
  };

  const handleUnclaimDesk = async () => {
    await fetch("/api/desks", { method: "DELETE" });
    setNotice("Klaim meja dilepaskan.");
    await loadData();
    onDesksUpdated();
  };

  const handleUpdateDeskConfig = async (patch: {
    privacyMode?: DeskPrivacyMode;
    color?: string;
    decorations?: string[];
    enforceAllAutoLock?: boolean;
  }) => {
    const res = await fetch("/api/desks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setNotice("Pengaturan meja diperbarui.");
      await loadData();
      onDesksUpdated();
    }
  };

  const handleSendNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetDesk = desks.find((d) => d.userId === noteRecipientId) ?? deskOwner;
    if (!targetDesk || !noteMessage.trim()) return;
    const res = await fetch("/api/desks/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId,
        deskId: targetDesk.deskId,
        recipientId: targetDesk.userId,
        giftIcon: noteGift,
        message: noteMessage.trim(),
      }),
    });
    if (res.ok) {
      setNoteMessage("");
      setNotice(`Hadiah & catatan dikirim ke meja ${targetDesk.user.displayName}!`);
    }
  };

  const handleMarkNotesRead = async () => {
    await fetch("/api/desks/notes", { method: "PATCH" });
    await loadData();
    onDesksUpdated();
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
                ["profile", "Profil & Tampilan"],
                ["desk", "Meja Pribadi"],
                ["notes", `Catatan Meja (${notes.filter((n) => !n.isRead).length})`],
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
            className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
          >
            Tutup
          </button>
        </div>

        {notice && (
          <div className="mt-3 rounded-xl bg-emerald-950/70 px-3 py-2 text-xs text-emerald-300">
            {notice}
          </div>
        )}

        {tab === "profile" && (
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-slate-400">Nama Tampilan</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Peran di Tim</label>
                <input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Contoh: Product Engineer"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Bio Singkat</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ceritakan fokus kerja Anda minggu ini..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-slate-400">Emoji Status</label>
                <input
                  value={customEmoji}
                  onChange={(e) => setCustomEmoji(e.target.value)}
                  placeholder="☕"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-slate-400">Teks Status Kustom</label>
                <input
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="Sedang review PR..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-slate-400">Status Aplikasi (2.0)</label>
                <select
                  value={appStatus}
                  onChange={(e) => setAppStatus(e.target.value as AppStatus)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                >
                  <option value="none">Tidak ada</option>
                  <option value="vscode">💻 VSCode</option>
                  <option value="figma">🎨 Figma</option>
                  <option value="github">🐙 GitHub</option>
                  <option value="terminal">⌨️ Terminal</option>
                  <option value="browser">🌐 Browser</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Mode Warna (2.0)</label>
                <select
                  value={theme}
                  onChange={(e) => onThemeChange(e.target.value as ThemePreference)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                >
                  <option value="dark">Gelap</option>
                  <option value="light">Terang</option>
                  <option value="system">Ikut Sistem</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Spotify Sedang Diputar</label>
              <input
                value={spotifyTrack}
                onChange={(e) => setSpotifyTrack(e.target.value)}
                placeholder="Contoh: Lofi Beats — Chillhop"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Simpan Profil
            </button>
          </form>
        )}

        {tab === "desk" && (
          <div className="mt-4 space-y-4 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-white">
                    Meja Anda:{" "}
                    <span className="text-emerald-400">
                      {myDesk ? myDesk.deskId : "Belum diklaim"}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Ctrl/Cmd + D untuk berjalan otomatis ke meja Anda.
                  </div>
                </div>
                {myDesk ? (
                  <button
                    type="button"
                    onClick={() => void handleUnclaimDesk()}
                    className="rounded-lg bg-rose-600/80 px-3 py-1.5 font-semibold text-white hover:bg-rose-500"
                  >
                    Lepas Meja
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleClaimDesk(activeDeskId)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
                  >
                    Klaim {activeDeskId}
                  </button>
                )}
              </div>
            </div>

            {myDesk && (
              <div className="space-y-3 rounded-xl border border-slate-800 p-3">
                <div className="font-semibold text-white">Hias & Privasi Meja</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Mode Privasi Meja</label>
                    <select
                      value={myDesk.privacyMode}
                      onChange={(e) =>
                        void handleUpdateDeskConfig({
                          privacyMode: e.target.value as DeskPrivacyMode,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                    >
                      <option value="OPEN">Open Desk (Terbuka)</option>
                      <option value="PRIVATE">Private Desk (Hanya area meja)</option>
                      <option value="AUTO_LOCK">Auto-Lock Desk (Terkunci otomatis)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Warna Penanda Meja</label>
                    <input
                      type="color"
                      value={myDesk.color}
                      onChange={(e) => void handleUpdateDeskConfig({ color: e.target.value })}
                      className="h-9 w-full cursor-pointer rounded-xl border border-slate-700 bg-slate-950 p-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-slate-400">Dekorasi Meja</label>
                  <div className="flex flex-wrap gap-1.5">
                    {DECORATION_OPTIONS.map((dec) => {
                      const active = myDesk.decorations?.includes(dec.id);
                      return (
                        <button
                          key={dec.id}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? myDesk.decorations.filter((x) => x !== dec.id)
                              : [...(myDesk.decorations ?? []), dec.id];
                            void handleUpdateDeskConfig({ decorations: next });
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                            active
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          {dec.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-semibold text-slate-300">
                  Daftar Meja di Ruangan ({desks.length} terisi)
                </span>
                {selfRole === "ADMIN" && (
                  <button
                    type="button"
                    onClick={() => void handleUpdateDeskConfig({ enforceAllAutoLock: true })}
                    className="rounded-lg bg-amber-600/80 px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    Wajibkan Auto-Lock Semua (Admin)
                  </button>
                )}
              </div>
              <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto">
                {availableDeskIds.slice(0, 12).map((dId) => {
                  const owner = desks.find((d) => d.deskId === dId);
                  return (
                    <div
                      key={dId}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-2.5 py-2"
                    >
                      <div>
                        <div className="font-semibold text-slate-200">{dId}</div>
                        <div className="text-[10px] text-slate-400">
                          {owner ? owner.user.displayName : "Kosong"}
                        </div>
                      </div>
                      {!owner && (
                        <button
                          type="button"
                          onClick={() => void handleClaimDesk(dId)}
                          className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white"
                        >
                          Klaim
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === "notes" && (
          <div className="mt-4 space-y-4 text-xs">
            <form onSubmit={handleSendNote} className="space-y-2 rounded-xl border border-slate-800 p-3">
              <div className="font-semibold text-white">
                Tinggalkan Hadiah & Catatan di Meja Rekan (1.0)
              </div>
              <div className="flex gap-2">
                <select
                  value={noteRecipientId}
                  onChange={(e) => setNoteRecipientId(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                >
                  <option value="">Pilih pemilik meja...</option>
                  {desks
                    .filter((d) => d.userId !== selfUserId)
                    .map((d) => (
                      <option key={d.id} value={d.userId}>
                        {d.user.displayName} ({d.deskId})
                      </option>
                    ))}
                </select>
                <select
                  value={noteGift}
                  onChange={(e) => setNoteGift(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                >
                  <option value="🎁">🎁 Kado</option>
                  <option value="☕">☕ Kopi</option>
                  <option value="💐">💐 Bunga</option>
                  <option value="🍩">🍩 Donat</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  value={noteMessage}
                  onChange={(e) => setNoteMessage(e.target.value)}
                  placeholder="Tulis catatan hangat untuk rekan..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-3 py-1.5 font-semibold text-white"
                >
                  Kirim
                </button>
              </div>
            </form>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-semibold text-slate-300">Catatan di Meja Anda</span>
                {notes.some((n) => !n.isRead) && (
                  <button
                    type="button"
                    onClick={() => void handleMarkNotesRead()}
                    className="text-[11px] text-emerald-400 hover:underline"
                  >
                    Tandai sudah dibaca
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {notes.length === 0 ? (
                  <p className="py-4 text-center text-slate-500">Belum ada catatan meja.</p>
                ) : (
                  notes.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-xl border px-3 py-2 ${
                        n.isRead
                          ? "border-slate-800 bg-slate-950/50"
                          : "border-amber-500/50 bg-amber-950/20"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-amber-300">
                          {n.giftIcon} Dari {n.author.displayName}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(n.createdAt).toLocaleDateString("id-ID")}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-200">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
