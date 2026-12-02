"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import {
  DEFAULT_AVATAR_CONFIG,
  type AvatarConfigInput,
  type ChatMessagePayload,
  type Direction,
  type EmoteKey,
  type PlayerSnapshot,
  type PlayerStatus,
  type RoomData,
} from "@virtual-office/shared";
import { AvatarModal } from "@/components/avatar-modal";
import { LeaderboardModal } from "@/components/leaderboard-modal";
import { MiniAvatar } from "@/components/mini-avatar";
import type { EmoteEvent } from "@/components/office-canvas";
import { OfficeMinimap } from "@/components/office-minimap";
import { QuestsModal } from "@/components/quests-modal";
import { QuizModal } from "@/components/quiz-modal";
import { ShopModal } from "@/components/shop-modal";

const OfficeCanvas = dynamic(
  () => import("@/components/office-canvas").then((m) => m.OfficeCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#d8f2db] text-sm font-medium text-slate-700">
        Memuat kantor virtual 2D...
      </div>
    ),
  },
);

interface OfficeClientProps {
  user: {
    id: string;
    displayName: string;
    role: "MEMBER" | "ADMIN";
  };
  initialRoomId: string;
}

type ActiveModal = "avatar" | "quests" | "quiz" | "leaderboard" | "shop" | null;

const STATUS_DOT: Record<PlayerStatus, string> = {
  available: "bg-emerald-400",
  busy: "bg-rose-500",
  away: "bg-amber-400",
  in_meeting: "bg-purple-400",
};

const EMOTE_OPTIONS: Array<{ key: EmoteKey; icon: string; label: string }> = [
  { key: "wave", icon: "👋", label: "Sapa" },
  { key: "fire", icon: "🔥", label: "Semangat" },
  { key: "coffee", icon: "☕", label: "Ngopi" },
  { key: "party", icon: "🎉", label: "Keren" },
  { key: "idea", icon: "💡", label: "Ide" },
];

export function OfficeClient({ user, initialRoomId }: OfficeClientProps) {
  const [roomId, setRoomId] = useState(initialRoomId);
  const [roomName, setRoomName] = useState("Kantor Utama");
  const [rooms, setRooms] = useState<Array<{ id: string; slug: string; name: string }>>([]);
  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [players, setPlayers] = useState<PlayerSnapshot[]>([]);
  const [status, setStatus] = useState<PlayerStatus>("available");
  const [avatar, setAvatar] = useState<AvatarConfigInput>(DEFAULT_AVATAR_CONFIG);
  const [coins, setCoins] = useState<number>(0);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [showParticipants, setShowParticipants] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessagePayload[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [unreadChat, setUnreadChat] = useState(0);
  const [showMinimap, setShowMinimap] = useState(false);
  const [showEmotes, setShowEmotes] = useState(false);
  const [latestEmote, setLatestEmote] = useState<EmoteEvent | null>(null);
  const [zoom, setZoom] = useState(1.25);
  const [banner, setBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const showChatRef = useRef(showChat);
  useEffect(() => {
    showChatRef.current = showChat;
    if (showChat) setUnreadChat(0);
  }, [showChat]);

  const socketRef = useRef<Socket | null>(null);
  const seqRef = useRef(0);
  const emoteCounterRef = useRef(0);

  const refreshCoins = useCallback(async () => {
    try {
      const res = await fetch("/api/me/coins");
      if (!res.ok) return;
      const data = (await res.json()) as { balance?: number };
      if (typeof data.balance === "number") setCoins(data.balance);
    } catch {
      // Abaikan error sementara
    }
  }, []);

  useEffect(() => {
    void refreshCoins();
    void fetch("/api/me/avatar")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { avatar?: AvatarConfigInput } | null) => {
        if (d?.avatar) setAvatar(d.avatar);
      })
      .catch(() => {});
    void fetch("/api/rooms")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { rooms?: Array<{ id: string; slug: string; name: string }> } | null) => {
        if (d?.rooms) setRooms(d.rooms);
      })
      .catch(() => {});
  }, [refreshCoins]);

  useEffect(() => {
    let cancelled = false;
    async function loadRoom() {
      setLoading(true);
      try {
        const res = await fetch(`/api/rooms/${roomId}`);
        const data = (await res.json()) as {
          room?: { id: string; name: string; data: RoomData };
          error?: string;
        };
        if (!cancelled && res.ok && data.room) {
          setRoomName(data.room.name);
          setRoomData(data.room.data);
          socketRef.current?.emit("room:join", { roomId: data.room.id });
        } else if (!cancelled) {
          setBanner(data.error ?? "Gagal memuat ruangan.");
        }
      } catch {
        if (!cancelled) setBanner("Gagal terhubung ke server web.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadRoom();
    return () => {
      cancelled = true;
    };
  }, [roomId]);

  useEffect(() => {
    let active = true;
    async function connectSocket() {
      const tokenRes = await fetch("/api/realtime-token", { method: "POST" });
      if (!tokenRes.ok) {
        if (active) setBanner("Gagal mendapatkan token realtime.");
        return;
      }
      const { token } = (await tokenRes.json()) as { token: string };
      if (!active) return;

      const realtimeUrl =
        process.env.NEXT_PUBLIC_REALTIME_URL ?? "http://localhost:3001";
      const socket = io(realtimeUrl, {
        auth: { token },
        reconnection: true,
        reconnectionAttempts: 10,
      });
      socketRef.current = socket;

      socket.on("connect", () => {
        setBanner(null);
        socket.emit("room:join", { roomId });
      });

      socket.on("room:snapshot", (payload: { players: PlayerSnapshot[] }) => {
        setPlayers(payload.players);
      });

      socket.on("player:joined", (joined: PlayerSnapshot) => {
        setPlayers((prev) => [
          ...prev.filter((p) => p.userId !== joined.userId),
          joined,
        ]);
      });

      socket.on("player:left", (payload: { userId: string }) => {
        setPlayers((prev) => prev.filter((p) => p.userId !== payload.userId));
      });

      socket.on(
        "players:update",
        (payload: {
          players: Array<{
            userId: string;
            x: number;
            y: number;
            direction: Direction;
          }>;
        }) => {
          const map = new Map(payload.players.map((p) => [p.userId, p]));
          setPlayers((prev) =>
            prev.map((existing) => {
              const upd = map.get(existing.userId);
              return upd
                ? {
                    ...existing,
                    x: upd.x,
                    y: upd.y,
                    direction: upd.direction,
                  }
                : existing;
            }),
          );
        },
      );

      socket.on(
        "player:status",
        (payload: { userId: string; status: PlayerStatus }) => {
          setPlayers((prev) =>
            prev.map((p) =>
              p.userId === payload.userId ? { ...p, status: payload.status } : p,
            ),
          );
          if (payload.userId === user.id) {
            setStatus(payload.status);
          }
        },
      );

      socket.on(
        "player:avatar",
        (payload: { userId: string; avatar: AvatarConfigInput }) => {
          setPlayers((prev) =>
            prev.map((p) =>
              p.userId === payload.userId ? { ...p, avatar: payload.avatar } : p,
            ),
          );
        },
      );

      socket.on(
        "player:emote",
        (payload: { userId: string; emote: EmoteKey }) => {
          emoteCounterRef.current += 1;
          setLatestEmote({
            id: emoteCounterRef.current,
            userId: payload.userId,
            emote: payload.emote,
          });
        },
      );

      socket.on("chat:message", (msg: ChatMessagePayload) => {
        setChatMessages((prev) => [...prev.slice(-99), msg]);
        if (!showChatRef.current) {
          setUnreadChat((n) => n + 1);
        }
      });

      socket.on("chat:error", (payload: { message: string }) => {
        setChatError(payload.message);
      });

      socket.on("session:replaced", (payload: { reason: string }) => {
        setBanner(payload.reason);
      });

      socket.on("session:revoked", (payload: { reason: string }) => {
        setBanner(payload.reason);
      });
    }

    void connectSocket();
    return () => {
      active = false;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  // Daftar rekan dalam radius kedekatan <= 4 tile (kartu profil melayang di atas)
  const nearbyPlayers = useMemo(() => {
    const self = players.find((p) => p.userId === user.id);
    if (!self) return [];
    return players.filter(
      (p) =>
        p.userId !== user.id && Math.hypot(p.x - self.x, p.y - self.y) <= 4,
    );
  }, [players, user.id]);

  const handleMove = useCallback((x: number, y: number, direction: Direction) => {
    seqRef.current += 1;
    socketRef.current?.emit("player:move", {
      x,
      y,
      direction,
      seq: seqRef.current,
    });
  }, []);

  const handleInteract = useCallback((objectType: string) => {
    if (objectType === "quest_board") setActiveModal("quests");
    else if (objectType === "quiz_machine") setActiveModal("quiz");
    else if (objectType === "leaderboard") setActiveModal("leaderboard");
  }, []);

  const handleStatusChange = (nextStatus: PlayerStatus) => {
    setStatus(nextStatus);
    socketRef.current?.emit("player:status", { status: nextStatus });
  };

  const triggerEmote = (emote: EmoteKey) => {
    socketRef.current?.emit("player:emote", { emote });
    setShowEmotes(false);
  };

  const handleSendChat = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatError(null);
    socketRef.current?.emit("chat:send", { text: trimmed });
    setChatInput("");
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#d8f2db] text-slate-100 select-none">
      {/* Peta Layar Penuh */}
      {loading || !roomData ? (
        <div className="flex h-full w-full items-center justify-center text-sm font-medium text-slate-700">
          Memuat ruangan kantor...
        </div>
      ) : (
        <OfficeCanvas
          roomData={roomData}
          selfUserId={user.id}
          players={players}
          zoom={zoom}
          latestEmote={latestEmote}
          onMove={handleMove}
          onInteract={handleInteract}
          onPortalEnter={(nextRoomId) => setRoomId(nextRoomId)}
        />
      )}

      {/* Floating Top-Left Pill */}
      <div className="pointer-events-auto fixed top-4 left-4 z-20 flex items-center gap-3 rounded-2xl border border-slate-700/70 bg-slate-900/90 px-4 py-2 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          {rooms.length > 1 ? (
            <select
              aria-label="Pilih ruangan"
              value={rooms.find((r) => r.slug === roomId || r.id === roomId)?.slug ?? roomId}
              onChange={(e) => {
                setChatMessages([]);
                setRoomId(e.target.value);
              }}
              className="bg-transparent text-sm font-bold tracking-tight text-white focus:outline-none"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.slug} className="bg-slate-900">
                  {r.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-sm font-bold tracking-tight text-white">
              {roomName}
            </span>
          )}
        </div>
        <span className="h-4 w-px bg-slate-700" />
        <span className="text-xs font-semibold text-amber-300">
          {coins} Koin
        </span>
        {user.role === "ADMIN" ? (
          <Link
            href="/admin/users"
            className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            Admin
          </Link>
        ) : null}
        <Link
          href="/"
          className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-slate-800"
        >
          Beranda
        </Link>
      </div>

      {/* Proximity Presence Cards (tengah atas, muncul saat dekat rekan) */}
      {nearbyPlayers.length > 0 ? (
        <div className="pointer-events-auto fixed top-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
          {nearbyPlayers.slice(0, 3).map((peer) => (
            <div
              key={peer.userId}
              className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/40 bg-slate-900/92 px-3 py-2 shadow-2xl backdrop-blur-md"
            >
              <MiniAvatar avatar={peer.avatar} size={32} />
              <div className="leading-tight">
                <p className="text-xs font-semibold text-white">
                  {peer.displayName}
                </p>
                <p className="text-[10px] capitalize text-emerald-300">
                  Di dekatmu · {peer.status.replace("_", " ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerEmote("wave")}
                className="rounded-lg bg-slate-800 px-2 py-1 text-xs hover:bg-slate-700"
                title="Sapa"
              >
                👋
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {/* Kanan Atas */}
      <div className="pointer-events-auto fixed top-4 right-4 z-20 flex items-center gap-2">
        <div className="hidden rounded-xl border border-slate-700/60 bg-slate-900/85 px-3 py-1.5 text-xs text-slate-300 shadow-lg backdrop-blur-md xl:block">
          Gerak: <span className="font-semibold text-white">WASD / Panah / Klik lantai</span> · Interaksi:{" "}
          <span className="font-semibold text-amber-300">E</span>
        </div>
        <button
          type="button"
          onClick={() => setShowParticipants((v) => !v)}
          className="flex items-center gap-2 rounded-xl border border-slate-700/70 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-slate-800"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Peserta ({players.length})
        </button>
      </div>

      {/* Banner Peringatan */}
      {banner ? (
        <div
          role="alert"
          className="fixed top-20 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-amber-500/50 bg-amber-950/90 px-4 py-2 text-xs font-medium text-amber-100 shadow-xl backdrop-blur-md"
        >
          {banner}
        </div>
      ) : null}

      {/* Floating Minimap */}
      {showMinimap && roomData ? (
        <OfficeMinimap
          roomData={roomData}
          players={players}
          selfUserId={user.id}
          onClose={() => setShowMinimap(false)}
        />
      ) : null}

      {/* Floating Right Drawer: Daftar Peserta */}
      {showParticipants ? (
        <aside className="fixed top-16 right-4 z-20 flex max-h-[65vh] w-68 flex-col rounded-2xl border border-slate-700/70 bg-slate-900/95 p-4 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Online di Ruangan ({players.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowParticipants(false)}
              className="rounded px-1.5 py-0.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              Tutup
            </button>
          </div>
          <ul className="mt-3 space-y-2 overflow-y-auto text-sm">
            {players.map((p) => (
              <li
                key={p.userId}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2"
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_DOT[p.status]}`}
                  />
                  <span className="truncate text-xs font-medium text-slate-100">
                    {p.userId === user.id
                      ? `${p.displayName} (Kamu)`
                      : p.displayName}
                  </span>
                </div>
                <span className="text-[11px] capitalize text-slate-400">
                  {p.status.replace("_", " ")}
                </span>
              </li>
            ))}
          </ul>
        </aside>
      ) : null}

      {/* Floating Chat Drawer */}
      {showChat ? (
        <aside className="fixed right-4 bottom-20 z-20 flex h-80 w-80 flex-col rounded-2xl border border-slate-700/80 bg-slate-900/95 p-3 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Obrolan · {roomName}
            </h2>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="rounded px-1.5 py-0.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              Tutup
            </button>
          </div>
          <div className="mt-2 flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
            {chatMessages.length === 0 ? (
              <p className="text-slate-500">Belum ada pesan di ruangan ini.</p>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5"
                >
                  <span className="font-semibold text-emerald-400">
                    {msg.userId === user.id ? "Kamu" : msg.displayName}:{" "}
                  </span>
                  <span className="break-words text-slate-200">{msg.text}</span>
                </div>
              ))
            )}
          </div>
          {chatError ? (
            <p className="mt-1 text-[11px] text-rose-300">{chatError}</p>
          ) : null}
          <form onSubmit={handleSendChat} className="mt-2 flex gap-1.5">
            <input
              type="text"
              maxLength={500}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Tulis pesan..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Kirim
            </button>
          </form>
        </aside>
      ) : null}

      {/* Popover Pilihan Reaksi Emote */}
      {showEmotes ? (
        <div className="fixed bottom-20 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl border border-slate-700/80 bg-slate-900/95 px-3 py-2 shadow-2xl backdrop-blur-md">
          {EMOTE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => triggerEmote(opt.key)}
              className="flex flex-col items-center rounded-xl px-2.5 py-1.5 transition hover:bg-slate-800"
            >
              <span className="text-lg">{opt.icon}</span>
              <span className="text-[10px] text-slate-300">{opt.label}</span>
            </button>
          ))}
        </div>
      ) : null}

      {/* Floating Bottom Dock (desain original terinspirasi konsep bar bawah) */}
      <footer className="pointer-events-auto fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-slate-700/70 bg-slate-900/92 px-3 py-2 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-2 rounded-xl bg-slate-800/90 py-1 pr-2.5 pl-1.5">
          <div className="relative">
            <MiniAvatar avatar={avatar} size={28} />
            <span
              className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-900 ${STATUS_DOT[status]}`}
            />
          </div>
          <div className="leading-tight">
            <p className="max-w-[96px] truncate text-[11px] font-bold text-white">
              {user.displayName}
            </p>
            <select
              aria-label="Status kehadiran"
              value={status}
              onChange={(e) =>
                handleStatusChange(e.target.value as PlayerStatus)
              }
              className="bg-transparent text-[10px] font-medium text-slate-300 focus:outline-none"
            >
              <option value="available" className="bg-slate-900">
                Available
              </option>
              <option value="busy" className="bg-slate-900">
                Busy
              </option>
              <option value="away" className="bg-slate-900">
                Away
              </option>
              <option value="in_meeting" className="bg-slate-900">
                In meeting
              </option>
            </select>
          </div>
        </div>

        <span className="h-5 w-px bg-slate-700" />

        <button
          type="button"
          onClick={() => setShowMinimap((v) => !v)}
          className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
            showMinimap
              ? "bg-slate-700 text-white"
              : "text-slate-200 hover:bg-slate-800 hover:text-white"
          }`}
        >
          Peta
        </button>
        <button
          type="button"
          onClick={() => setShowEmotes((v) => !v)}
          className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
            showEmotes
              ? "bg-slate-700 text-white"
              : "text-slate-200 hover:bg-slate-800 hover:text-white"
          }`}
        >
          Reaksi
        </button>
        <button
          type="button"
          onClick={() => setShowChat((v) => !v)}
          className={`relative rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
            showChat
              ? "bg-slate-700 text-white"
              : "text-slate-200 hover:bg-slate-800 hover:text-white"
          }`}
        >
          Chat
          {unreadChat > 0 ? (
            <span className="ml-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
              {unreadChat}
            </span>
          ) : null}
        </button>

        <span className="h-5 w-px bg-slate-700" />

        <button
          type="button"
          onClick={() => setActiveModal("avatar")}
          className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 hover:text-white"
        >
          Avatar
        </button>
        <button
          type="button"
          onClick={() => setActiveModal("shop")}
          className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-slate-800 hover:text-amber-200"
        >
          Toko
        </button>
        <button
          type="button"
          onClick={() => setActiveModal("quests")}
          className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 hover:text-white"
        >
          Misi
        </button>
        <button
          type="button"
          onClick={() => setActiveModal("quiz")}
          className="rounded-xl bg-emerald-600/90 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
        >
          Kuis
        </button>
        <button
          type="button"
          onClick={() => setActiveModal("leaderboard")}
          className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 hover:text-white"
        >
          Peringkat
        </button>

        <span className="h-5 w-px bg-slate-700" />

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Perkecil tampilan"
            onClick={() =>
              setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))
            }
            className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            −
          </button>
          <span className="w-10 text-center text-[11px] font-medium text-slate-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Perbesar tampilan"
            onClick={() =>
              setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))))
            }
            className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            +
          </button>
        </div>
      </footer>

      {activeModal === "avatar" ? (
        <AvatarModal
          initialAvatar={avatar}
          onClose={() => setActiveModal(null)}
          onSaved={(saved) => {
            setAvatar(saved);
            socketRef.current?.emit("player:avatar:refresh");
          }}
        />
      ) : null}

      {activeModal === "quests" ? (
        <QuestsModal
          onClose={() => setActiveModal(null)}
          onCoinsUpdated={() => void refreshCoins()}
        />
      ) : null}

      {activeModal === "quiz" ? (
        <QuizModal
          onClose={() => setActiveModal(null)}
          onCoinsUpdated={() => void refreshCoins()}
        />
      ) : null}

      {activeModal === "leaderboard" ? (
        <LeaderboardModal onClose={() => setActiveModal(null)} />
      ) : null}

      {activeModal === "shop" ? (
        <ShopModal
          onClose={() => setActiveModal(null)}
          onPurchased={() => void refreshCoins()}
        />
      ) : null}
    </div>
  );
}
