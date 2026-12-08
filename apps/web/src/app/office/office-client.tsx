"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import {
  Armchair,
  Award,
  Building2,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Crosshair,
  Eye,
  Gamepad2,
  Ghost,
  Hammer,
  Hand,
  Home,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Map as MapIcon,
  Maximize2,
  Megaphone,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  MoreHorizontal,
  Music,
  Palette,
  PanelLeftClose,
  PenTool,
  Plus,
  Search,
  Shield,
  ShoppingBag,
  Smile,
  Sparkles,
  Sprout,
  Unlock,
  UserCheck,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  evaluateProximityConnection,
  findPrivateZoneAt,
  findTeamZoneAt,
  isSpotlightTile,
} from "@virtual-office/domain";
import { OfficeMediaController } from "@/lib/office-media";
import { officeLocationPath } from "@/lib/office-link";
import { fitOfficeZoom, MAX_OFFICE_ZOOM, MIN_OFFICE_ZOOM } from "@/lib/office-camera";
import {
  DEFAULT_AVATAR_CONFIG,
  type AppStatus,
  type AvatarConfigInput,
  type BackgroundMusicTrack,
  type ChatMessagePayload,
  type ChatScope,
  type Direction,
  type EmoteKey,
  type PlayerSnapshot,
  type PlayerStatus,
  type RoomData,
  type SocialRequestType,
  type ThemePreference,
  type ViewMode,
} from "@virtual-office/shared";
import { AvatarModal } from "@/components/avatar-modal";
import { CalendarIntegrationsModal } from "@/components/calendar-integrations-modal";
import { CommandPalette } from "@/components/command-palette";
import { DeskProfileModal } from "@/components/desk-profile-modal";
import {
  InteractiveObjectsModal,
  type InteractiveObjectKind,
} from "@/components/interactive-objects-modal";
import { LeaderboardModal } from "@/components/leaderboard-modal";
import { MiniAvatar } from "@/components/mini-avatar";
import type {
  ConfettiEvent,
  DeskOverlayInfo,
  EmoteEvent,
  OfficeCanvasProps,
  ProximityBubbleEvent,
} from "@/components/office-canvas";
import { OfficeMinimap } from "@/components/office-minimap";
import { QuestsModal } from "@/components/quests-modal";
import { QuizModal } from "@/components/quiz-modal";
import { RichChatDrawer } from "@/components/rich-chat-drawer";
import { ShopModal } from "@/components/shop-modal";
import {
  playChimeSound,
  playClapSound,
  playConfettiSound,
  startBackgroundMusic,
  stopBackgroundMusic,
} from "@/lib/sound-fx";
import styles from "./office-shell.module.css";

const OfficeCanvas = dynamic<OfficeCanvasProps>(
  () => import("@/components/office-canvas").then((m) => m.OfficeCanvas),
  {
    ssr: false,
    loading: () => (
      <div role="status" className="flex h-full w-full items-center justify-center text-sm font-medium text-[#385649]">
        Menyiapkan denah kantor…
      </div>
    ),
  },
);

interface OfficeClientProps {
  user: {
    id: string;
    displayName: string;
    role: "MEMBER" | "ADMIN" | "MAPMAKER" | "MODERATOR";
  };
  initialRoomId: string;
  initialLocationId?: string;
}

type ActiveModal =
  | "avatar"
  | "quests"
  | "quiz"
  | "leaderboard"
  | "shop"
  | "profile"
  | "desk"
  | "notes"
  | "calendar"
  | "whiteboard"
  | "board_game"
  | "info_board"
  | "custom_embed"
  | null;

interface IncomingSocialRequest {
  id: string;
  fromUserId: string;
  fromDisplayName: string;
  fromRoomId: string;
  fromX: number;
  fromY: number;
  type: SocialRequestType;
  note?: string;
}

const STATUS_DOT: Record<PlayerStatus, string> = {
  available: "bg-emerald-400",
  busy: "bg-rose-500",
  in_focus: "bg-indigo-400",
  dnd: "bg-red-600",
  away: "bg-amber-400",
  in_meeting: "bg-purple-400",
};

const DEFAULT_EMOTES: Array<{ key: EmoteKey; icon: string; label: string }> = [
  { key: "wave", icon: "👋", label: "Sapa" },
  { key: "fire", icon: "🔥", label: "Semangat" },
  { key: "coffee", icon: "☕", label: "Ngopi" },
  { key: "party", icon: "🎉", label: "Keren" },
  { key: "idea", icon: "💡", label: "Ide" },
  { key: "clap", icon: "👏", label: "Tepuk" },
  { key: "heart", icon: "❤️", label: "Suka" },
  { key: "thumbsup", icon: "👍", label: "Setuju" },
  { key: "laugh", icon: "😂", label: "Ketawa" },
];

export function OfficeClient({ user, initialRoomId, initialLocationId }: OfficeClientProps) {
  const router = useRouter();
  const [roomId, setRoomId] = useState(initialRoomId);
  const [activeRoomDbId, setActiveRoomDbId] = useState(initialRoomId);
  const [roomName, setRoomName] = useState("Kantor Utama");
  const [rooms, setRooms] = useState<Array<{ id: string; slug: string; name: string }>>([]);
  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [players, setPlayers] = useState<PlayerSnapshot[]>([]);
  const [serverCorrection, setServerCorrection] = useState<{
    x: number;
    y: number;
    seq: number;
  } | null>(null);

  // Status & Profil
  const [status, setStatus] = useState<PlayerStatus>("available");
  const [avatar, setAvatar] = useState<AvatarConfigInput>(DEFAULT_AVATAR_CONFIG);
  const [coins, setCoins] = useState<number>(0);
  const [theme, setTheme] = useState<ThemePreference>("dark");
  const [appStatus, setAppStatus] = useState<AppStatus>("none");
  const [spotifyTrack, setSpotifyTrack] = useState<string | null>(null);
  const [smartSuggestion, setSmartSuggestion] = useState<string | null>(null);
  const [upcomingReminder, setUpcomingReminder] = useState<{
    id: string;
    title: string;
    roomId?: string | null;
    meetingCode?: string | null;
  } | null>(null);

  // Mekanik Dunia & Sosial
  const [viewMode, setViewMode] = useState<ViewMode>("auto");
  const [miniMode, setMiniMode] = useState(false);
  const [officeCallView, setOfficeCallView] = useState<"office" | "meeting">("office");
  const [ghostMode, setGhostMode] = useState(false);
  const [goKart, setGoKart] = useState(false);
  const [dancing, setDancing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [followUserId, setFollowUserId] = useState<string | null>(null);
  const [walkToTarget, setWalkToTarget] = useState<{ x: number; y: number; seq: number } | null>(
    null,
  );
  const [locateTarget, setLocateTarget] = useState<{ x: number; y: number; seq: number } | null>(
    null,
  );
  const [snapToSelfSeq, setSnapToSelfSeq] = useState(0);
  const [photoSeq, setPhotoSeq] = useState(0);

  // Audio, Proximity & Spotlight
  const [quietMode, setQuietMode] = useState(false);
  const [autoListen, setAutoListen] = useState(true);
  const [listeningIn, setListeningIn] = useState(false);
  const [smartStatusEnabled, setSmartStatusEnabled] = useState(true);
  const smartStatusEnabledRef = useRef(smartStatusEnabled);
  smartStatusEnabledRef.current = smartStatusEnabled;
  const [joinedPrivatePeers, setJoinedPrivatePeers] = useState<Set<string>>(new Set());
  const [officeSettings, setOfficeSettings] = useState<{
    guestPolicy: "REQUEST" | "LINK_ONLY" | "CLOSED";
    teamAreaAllHear: boolean;
    autoLockDesks: boolean;
  }>({
    guestPolicy: "REQUEST",
    teamAreaAllHear: false,
    autoLockDesks: false,
  });
  const [liveKitActive, setLiveKitActive] = useState(false);
  const mediaControllerRef = useRef<OfficeMediaController | null>(null);
  const [mutedConversations, setMutedConversations] = useState<Set<string>>(new Set());
  const [lockedZones, setLockedZones] = useState<
    Array<{ zoneId: string; lockedBy: string; admitted: string[] }>
  >([]);
  const [spotlightUsers, setSpotlightUsers] = useState<string[]>([]);
  const [bgMusic, setBgMusic] = useState<BackgroundMusicTrack>("none");

  // UI & Modals
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [selectedDeskId, setSelectedDeskId] = useState<string | null>(null);
  const [embedUrl, setEmbedUrl] = useState<string | undefined>(undefined);
  const [showSearch, setShowSearch] = useState(false);
  const [leftPanel, setLeftPanel] = useState<"none" | "space" | "people" | "chat" | "tools">("none");
  const [peopleSearch, setPeopleSearch] = useState("");
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const [nearbyObject, setNearbyObject] = useState<{ id: string; type: string; label: string } | null>(null);
  const [seatedSeat, setSeatedSeat] = useState<{
    id: string;
    type: string;
    label: string;
    x: number;
    y: number;
  } | null>(null);
  const [selectedZoneCard, setSelectedZoneCard] = useState<{
    id: string;
    name: string;
    category: string;
    description: string;
    targetX: number;
    targetY: number;
  } | null>(null);
  const [chatScope, setChatScope] = useState<ChatScope>("room");
  const [chatMessages, setChatMessages] = useState<ChatMessagePayload[]>([]);
  const [proximityLog, setProximityLog] = useState<ChatMessagePayload[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [quickChatOpen, setQuickChatOpen] = useState(false);
  const [quickChatInput, setQuickChatInput] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [unreadChat, setUnreadChat] = useState(0);
  const [showMinimap, setShowMinimap] = useState(false);
  const [showEmotes, setShowEmotes] = useState(false);
  const [emoteList] = useState(DEFAULT_EMOTES);
  const [latestEmote, setLatestEmote] = useState<EmoteEvent | null>(null);
  const [latestConfetti, setLatestConfetti] = useState<ConfettiEvent | null>(null);
  const [latestBubble, setLatestBubble] = useState<ProximityBubbleEvent | null>(null);
  const [zoom, setZoom] = useState(1.2);
  const [mapOverview, setMapOverview] = useState<boolean>();
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [creatingMeeting, setCreatingMeeting] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [roomLoadError, setRoomLoadError] = useState<string | null>(null);
  const [roomRetry, setRoomRetry] = useState(0);

  // Desk overlays & Social requests
  const [deskOverlays, setDeskOverlays] = useState<DeskOverlayInfo[]>([]);
  const [myDeskCoord, setMyDeskCoord] = useState<{ x: number; y: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    player: PlayerSnapshot;
    x: number;
    y: number;
  } | null>(null);
  const [selfProfileCard, setSelfProfileCard] = useState<{ x: number; y: number } | null>(null);
  const selfProfileDialogRef = useRef<HTMLDialogElement>(null);
  const selfProfileTriggerRef = useRef<HTMLButtonElement>(null);
  const [socialRequests, setSocialRequests] = useState<IncomingSocialRequest[]>([]);

  useEffect(() => {
    const dialog = selfProfileDialogRef.current;
    if (selfProfileCard && dialog && !dialog.open) dialog.showModal();
  }, [selfProfileCard]);

  const connectedPeersRef = useRef<Set<string>>(new Set());
  const recentWaversRef = useRef<Map<string, number>>(new Map());
  const showChatRef = useRef(leftPanel === "chat");
  useEffect(() => {
    const open = leftPanel === "chat";
    showChatRef.current = open;
    if (open) setUnreadChat(0);
  }, [leftPanel]);

  const socketRef = useRef<Socket | null>(null);
  const seqRef = useRef(0);
  const emoteCounterRef = useRef(0);
  const confettiCounterRef = useRef(0);
  const correctionCounterRef = useRef(0);
  const walkCounterRef = useRef(0);
  const locateCounterRef = useRef(0);
  const stageRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !roomData || !(mapOverview ?? window.matchMedia("(min-width: 768px)").matches)) return;
    const { w, h } = roomData.size;
    function fitRoom(width: number, height: number) {
      setZoom(fitOfficeZoom(width, height, { w, h }));
      locateCounterRef.current += 1;
      setLocateTarget({ x: (w - 1) / 2, y: (h - 1) / 2, seq: locateCounterRef.current });
    }
    fitRoom(stage.clientWidth, stage.clientHeight);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) fitRoom(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [mapOverview, roomData]);

  const focusOnSelf = useCallback(() => {
    setMapOverview(false);
    setZoom((current) => Math.max(1.05, current));
    setSnapToSelfSeq((sequence) => sequence + 1);
  }, []);

  function changeZoom(delta: number) {
    setMapOverview(false);
    setZoom((current) => Math.max(MIN_OFFICE_ZOOM, Math.min(MAX_OFFICE_ZOOM, Number((current + delta).toFixed(2)))));
  }

  const refreshCoins = useCallback(async () => {
    try {
      const res = await fetch("/api/me/coins");
      if (!res.ok) return;
      const data = (await res.json()) as { balance?: number };
      if (typeof data.balance === "number") setCoins(data.balance);
    } catch {
      // ignore
    }
  }, []);

  const refreshDesks = useCallback(async (rId: string, rData: RoomData | null) => {
    try {
      const res = await fetch(`/api/desks?roomId=${rId}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        desks?: Array<{
          deskId: string;
          userId: string;
          color: string;
          user: { displayName: string };
        }>;
        unreadNotes?: Array<{ deskId: string }>;
      };
      const unreadSet = new Set((data.unreadNotes ?? []).map((n) => n.deskId));
      const overlays: DeskOverlayInfo[] = (data.desks ?? []).map((d) => ({
        deskId: d.deskId,
        userId: d.userId,
        displayName: d.user.displayName,
        color: d.color,
        hasUnreadNote: unreadSet.has(d.deskId),
      }));
      setDeskOverlays(overlays);

      const mine = (data.desks ?? []).find((d) => d.userId === user.id);
      if (mine && rData) {
        const obj = rData.objects.find((o) => o.id === mine.deskId);
        if (obj) setMyDeskCoord({ x: obj.x, y: obj.y + 1 });
      } else {
        setMyDeskCoord(null);
      }
    } catch {
      // ignore
    }
  }, [user.id]);

  // Initial load: coins, avatar, profile, rooms, calendar reminders
  useEffect(() => {
    void refreshCoins();
    void fetch("/api/me/avatar")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { avatar?: AvatarConfigInput } | null) => {
        if (d?.avatar) setAvatar(d.avatar);
      })
      .catch(() => {});
    void fetch("/api/me/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          d: {
            profile?: {
              themePreference?: ThemePreference;
              appStatus?: AppStatus;
              spotifyTrack?: string | null;
            };
          } | null,
        ) => {
          if (d?.profile?.themePreference) setTheme(d.profile.themePreference);
          if (d?.profile?.appStatus) setAppStatus(d.profile.appStatus);
          if (d?.profile?.spotifyTrack) setSpotifyTrack(d.profile.spotifyTrack);
        },
      )
      .catch(() => {});
    void fetch("/api/rooms")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { rooms?: Array<{ id: string; slug: string; name: string }> } | null) => {
        if (d?.rooms) setRooms(d.rooms);
      })
      .catch(() => {});
    void fetch("/api/calendar")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          d: {
            events?: Array<{
              id: string;
              title: string;
              roomId?: string | null;
              meetingCode?: string | null;
              startsAt: string;
              endsAt?: string;
            }>;
          } | null,
        ) => {
          const now = Date.now();
          const activeNow = (d?.events ?? []).find((ev) => {
            const startMs = new Date(ev.startsAt).getTime();
            const endMs = ev.endsAt ? new Date(ev.endsAt).getTime() : startMs + 60 * 60_000;
            return now >= startMs && now <= endMs;
          });
          if (activeNow && smartStatusEnabledRef.current) {
            const emoji = /lunch|makan/i.test(activeNow.title)
              ? "🍱"
              : /focus|fokus|deep/i.test(activeNow.title)
                ? "🎯"
                : "📅";
            setStatus("busy");
            socketRef.current?.emit("player:status", {
              status: "busy",
              customStatusEmoji: emoji,
              customStatusText: activeNow.title.slice(0, 40),
            });
          }
          const soon = (d?.events ?? []).find((ev) => {
            const diff = new Date(ev.startsAt).getTime() - now;
            return diff > -60_000 && diff <= 10 * 60_000;
          });
          if (soon) {
            setUpcomingReminder(soon);
            if (/lunch|makan/i.test(soon.title)) setSmartSuggestion("🍱 Lunch");
            else if (/focus|fokus|deep/i.test(soon.title)) setSmartSuggestion("🎯 Focus time");
            else setSmartSuggestion("📅 Appointment");
          }
        },
      )
      .catch(() => {});
  }, [refreshCoins]);

  // Background Music effect
  useEffect(() => {
    startBackgroundMusic(bgMusic);
    return () => stopBackgroundMusic();
  }, [bgMusic]);

  // Load room data
  useEffect(() => {
    let cancelled = false;
    async function loadRoom() {
      setLoading(true);
      setRoomData(null);
      setRoomLoadError(null);
      setPlayers([]);
      setSelectedZoneCard(null);
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`);
        const data = (await res.json()) as {
          room?: { id: string; name: string; data: RoomData };
          error?: string;
        };
        if (!cancelled && res.ok && data.room) {
          setActiveRoomDbId(data.room.id);
          setRoomName(data.room.name);
          setRoomData(data.room.data);
          void refreshDesks(data.room.id, data.room.data);
          socketRef.current?.emit("room:join", { roomId: data.room.id });
        } else if (!cancelled && res.status === 404 && roomId !== "lobby") {
          setRoomId("lobby");
        } else if (!cancelled) {
          setRoomLoadError(data.error ?? "Gagal memuat ruangan.");
        }
      } catch {
        if (!cancelled) setRoomLoadError("Gagal terhubung ke server web.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadRoom();
    return () => {
      cancelled = true;
    };
  }, [roomId, roomRetry, refreshDesks]);

  // Connect Socket.IO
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

      socket.on(
        "room:snapshot",
        (payload: {
          players: PlayerSnapshot[];
          lockedZones?: Array<{ zoneId: string; lockedBy: string; admitted: string[] }>;
          spotlightUsers?: string[];
        }) => {
          setPlayers(payload.players);
          if (payload.lockedZones) setLockedZones(payload.lockedZones);
          if (payload.spotlightUsers) setSpotlightUsers(payload.spotlightUsers);
          const selfSnap = payload.players.find((p) => p.userId === user.id);
          if (selfSnap) {
            correctionCounterRef.current += 1;
            setServerCorrection({
              x: selfSnap.x,
              y: selfSnap.y,
              seq: correctionCounterRef.current,
            });
          }
        },
      );

      socket.on("player:correct", (payload: { x: number; y: number }) => {
        correctionCounterRef.current += 1;
        setServerCorrection({
          x: payload.x,
          y: payload.y,
          seq: correctionCounterRef.current,
        });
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
            goKart?: boolean;
            ghostMode?: boolean;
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
                    goKart: upd.goKart ?? existing.goKart,
                    ghostMode: upd.ghostMode ?? existing.ghostMode,
                  }
                : existing;
            }),
          );
        },
      );

      socket.on(
        "player:status",
        (payload: {
          userId: string;
          status: PlayerStatus;
          customStatusEmoji?: string | null;
          customStatusText?: string | null;
          appStatus?: AppStatus;
          spotifyTrack?: string | null;
        }) => {
          setPlayers((prev) =>
            prev.map((p) =>
              p.userId === payload.userId
                ? {
                    ...p,
                    status: payload.status,
                    customStatusEmoji:
                      payload.customStatusEmoji !== undefined
                        ? payload.customStatusEmoji
                        : p.customStatusEmoji,
                    customStatusText:
                      payload.customStatusText !== undefined
                        ? payload.customStatusText
                        : p.customStatusText,
                    appStatus: payload.appStatus ?? p.appStatus,
                    spotifyTrack:
                      payload.spotifyTrack !== undefined
                        ? payload.spotifyTrack
                        : p.spotifyTrack,
                  }
                : p,
            ),
          );
          if (payload.userId === user.id) {
            setStatus(payload.status);
          }
        },
      );

      socket.on(
        "player:state",
        (payload: {
          userId: string;
          dancing?: boolean;
          handRaised?: boolean;
          ghostMode?: boolean;
          goKart?: boolean;
        }) => {
          setPlayers((prev) =>
            prev.map((p) =>
              p.userId === payload.userId ? { ...p, ...payload } : p,
            ),
          );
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

      socket.on("player:emote", (payload: { userId: string; emote: EmoteKey }) => {
        emoteCounterRef.current += 1;
        setLatestEmote({
          id: emoteCounterRef.current,
          userId: payload.userId,
          emote: payload.emote,
        });
        if (payload.emote === "wave" && payload.userId !== user.id) {
          recentWaversRef.current.set(payload.userId, Date.now());
        }
      });

      socket.on("player:confetti", (payload: { x: number; y: number }) => {
        confettiCounterRef.current += 1;
        setLatestConfetti({
          id: confettiCounterRef.current,
          x: payload.x,
          y: payload.y,
        });
        playConfettiSound();
      });

      socket.on("player:high_five", () => {
        playClapSound();
        setBanner("🙌 High Five! Tepuk tangan terdengar!");
        setTimeout(() => setBanner(null), 2500);
      });

      socket.on("social:request", (req: IncomingSocialRequest) => {
        playChimeSound();
        setSocialRequests((prev) => [...prev.slice(-3), req]);
      });

      socket.on("social:expired", ({ requestId }: { requestId: string }) => {
        setSocialRequests((prev) => prev.filter((r) => r.id !== requestId));
      });

      socket.on(
        "social:respond",
        (resp: {
          fromUserId: string;
          fromDisplayName: string;
          fromX: number;
          fromY: number;
          type: string;
          accepted: boolean;
        }) => {
          if (!resp.accepted) {
            setBanner(`${resp.fromDisplayName} menolak ajakan.`);
            return;
          }
          if (resp.type === "meet_invite") {
            setBanner(`${resp.fromDisplayName} menerima ajakan Meet! Berjalan ke ruang rapat...`);
            walkCounterRef.current += 1;
            setWalkToTarget({ x: 7, y: 4, seq: walkCounterRef.current });
          } else {
            setBanner(`${resp.fromDisplayName} menerima ajakan Anda!`);
          }
        },
      );

      socket.on(
        "zone:locks",
        (payload: {
          lockedZones: Array<{ zoneId: string; lockedBy: string; admitted: string[] }>;
        }) => {
          setLockedZones(payload.lockedZones);
        },
      );

      socket.on("spotlight:update", (payload: { spotlightUsers: string[] }) => {
        setSpotlightUsers(payload.spotlightUsers);
      });

      socket.on("music:set", (payload: { track: BackgroundMusicTrack }) => {
        setBgMusic(payload.track);
      });

      socket.on("chat:message", (msg: ChatMessagePayload) => {
        setChatMessages((prev) => [...prev.slice(-99), msg]);
        if (msg.scope === "nearby") {
          setProximityLog((prev) => [...prev.slice(-9), msg]);
          setLatestBubble({ id: msg.id, userId: msg.userId, text: msg.text });
        }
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

  // Proximity & Spotlight & Lock evaluation
  const { currentZoneId, nearbyPlayers, selfOnSpotlight } = useMemo(() => {
    const self = players.find((p) => p.userId === user.id);
    if (!self || !roomData) {
      return {
        currentZoneId: null as string | null,
        nearbyPlayers: [] as Array<PlayerSnapshot & { volume: number; inPrivateZone: boolean }>,
        selfOnSpotlight: false,
      };
    }

    const selfZone = findPrivateZoneAt(roomData, self.x, self.y);
    const selfTeamZone = findTeamZoneAt(roomData, self.x, self.y);
    const selfSpot =
      spotlightUsers.includes(user.id) || isSpotlightTile(roomData, self.x, self.y);
    const nextConnected = new Set<string>();
    const list: Array<PlayerSnapshot & { volume: number; inPrivateZone: boolean }> = [];

    for (const peer of players) {
      if (peer.userId === user.id) continue;
      if (mutedConversations.has(peer.userId)) continue;
      const peerZone = findPrivateZoneAt(roomData, peer.x, peer.y);
      const peerTeamZone = findTeamZoneAt(roomData, peer.x, peer.y);
      const peerSpot =
        spotlightUsers.includes(peer.userId) || isSpotlightTile(roomData, peer.x, peer.y);
      const lockInfo = peerZone
        ? lockedZones.find((l) => l.zoneId === peerZone)
        : undefined;
      const distance = Math.hypot(peer.x - self.x, peer.y - self.y);

      const result = evaluateProximityConnection({
        distance,
        currentlyConnected: connectedPeersRef.current.has(peer.userId),
        selfStatus: status,
        peerStatus: peer.status,
        selfZoneId: selfZone,
        peerZoneId: peerZone,
        selfTeamZoneId: selfTeamZone,
        peerTeamZoneId: peerTeamZone,
        teamAreaAllHear: officeSettings.teamAreaAllHear,
        quietMode,
        classicRadius: true,
        selfSpotlight: selfSpot,
        peerSpotlight: peerSpot,
        zoneLocked: Boolean(lockInfo),
        admittedToLockedZone: lockInfo?.admitted.includes(user.id) ?? false,
        privateDeskLocked: officeSettings.autoLockDesks && !joinedPrivatePeers.has(peer.userId),
        joinedPrivateDesk: joinedPrivatePeers.has(peer.userId),
      });

      if (result.connected) {
        nextConnected.add(peer.userId);
        list.push({
          ...peer,
          volume: result.volume,
          inPrivateZone: selfZone !== null && selfZone === peerZone,
        });
      }
    }

    if (list.length > 0 && connectedPeersRef.current.size === 0 && !autoListen && !listeningIn) {
      playChimeSound();
    }

    connectedPeersRef.current = nextConnected;
    return { currentZoneId: selfZone, nearbyPlayers: list, selfOnSpotlight: selfSpot };
  }, [
    players,
    roomData,
    status,
    user.id,
    quietMode,
    spotlightUsers,
    lockedZones,
    mutedConversations,
    autoListen,
    listeningIn,
    officeSettings.teamAreaAllHear,
    officeSettings.autoLockDesks,
    joinedPrivatePeers,
  ]);

  useEffect(() => {
    void fetch("/api/office/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { settings?: typeof officeSettings } | null) => {
        if (data?.settings) {
          setOfficeSettings(data.settings);
        }
      })
      .catch(() => {});
  }, []);

  const updateOfficeSettings = async (patch: Partial<typeof officeSettings>) => {
    setOfficeSettings((prev) => ({ ...prev, ...patch }));
    const res = await fetch("/api/office/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (res?.ok) {
      const data = (await res.json()) as { settings?: typeof officeSettings };
      if (data.settings) setOfficeSettings(data.settings);
    }
  };

  // Sinkronisasi LiveKit untuk panggilan proximity di kantor
  useEffect(() => {
    if (!mediaControllerRef.current) {
      mediaControllerRef.current = new OfficeMediaController();
    }
    const controller = mediaControllerRef.current;
    const shouldConnect = micOn || camOn || nearbyPlayers.length > 0;
    if (!shouldConnect) {
      setLiveKitActive(false);
      void controller.disconnect();
      return;
    }

    let cancelled = false;
    const self = players.find((p) => p.userId === user.id);
    void fetch("/api/media-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId,
        zoneId: currentZoneId,
        x: self?.x,
        y: self?.y,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        async (
          data: {
            roomName?: string;
            token?: string | null;
            liveKitConfigured?: boolean;
            liveKitUrl?: string | null;
          } | null,
        ) => {
          if (cancelled || !data?.roomName) return;
          const ok = await controller.ensureConnected({
            roomName: data.roomName,
            token: data.token ?? null,
            liveKitUrl: data.liveKitUrl ?? null,
            liveKitConfigured: Boolean(data.liveKitConfigured),
          });
          if (cancelled) return;
          setLiveKitActive(ok);
          if (ok) {
            await controller.setLocalPublishState(micOn, camOn);
            controller.syncProximitySubscriptions(
              nearbyPlayers.map((p) => ({ userId: p.userId, volume: p.volume })),
            );
          }
        },
      )
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [micOn, camOn, roomId, currentZoneId, nearbyPlayers, players, user.id]);

  useEffect(() => {
    return () => {
      void mediaControllerRef.current?.disconnect();
    };
  }, []);

  const handleToggleMedia = useCallback(
    async (kind: "mic" | "cam" | "both") => {
      const targetOn = kind === "both" ? !(micOn && camOn) : kind === "mic" ? !micOn : !camOn;
      if (targetOn) {
        const self = players.find((p) => p.userId === user.id);
        await fetch("/api/media-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roomId,
            zoneId: currentZoneId,
            x: self?.x,
            y: self?.y,
          }),
        }).catch(() => {});
      }
      if (kind === "both") {
        setMicOn(targetOn);
        setCamOn(targetOn);
      } else if (kind === "mic") {
        setMicOn(targetOn);
      } else {
        setCamOn(targetOn);
      }
    },
    [micOn, camOn, players, user.id, roomId, currentZoneId],
  );

  // Global keyboard shortcuts (Ctrl/Cmd + L/D/G/K/M/Shift+D, `/`, `1-9`)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selfProfileDialogRef.current?.open) return;
      if (e.key === "Escape") {
        setShowStatusMenu(false);
        setShowMoreMenu(false);
        setShowEmotes(false);
        setQuickChatOpen(false);
        setLeftPanel("none");
        return;
      }
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        void handleToggleMedia("both");
        return;
      }
      if (mod && e.key.toLowerCase() === "l") {
        e.preventDefault();
        focusOnSelf();
        return;
      }
      if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        if (myDeskCoord) {
          walkCounterRef.current += 1;
          setWalkToTarget({ ...myDeskCoord, seq: walkCounterRef.current });
          setBanner("Berjalan otomatis ke meja Anda...");
        } else {
          setBanner("Anda belum mengklaim meja. Klik meja lalu pilih Klaim.");
          setActiveModal("desk");
        }
        return;
      }
      if (mod && e.key.toLowerCase() === "g") {
        e.preventDefault();
        setGhostMode((g) => {
          const next = !g;
          socketRef.current?.emit("player:state", { ghostMode: next });
          return next;
        });
        return;
      }
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowSearch((s) => !s);
        return;
      }
      if (mod && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setShowSearch(true);
        return;
      }
      if (mod && e.key.toLowerCase() === "o") {
        e.preventDefault();
        handleStatusChange("available");
        setBanner("Status: Available");
        return;
      }
      if (mod && e.key.toLowerCase() === "i") {
        e.preventDefault();
        handleStatusChange("busy");
        setBanner("Status: Busy");
        return;
      }
      if (mod && e.key.toLowerCase() === "u") {
        e.preventDefault();
        handleStatusChange("away");
        setBanner("Status: Away");
        return;
      }
      if (mod && e.key.toLowerCase() === "m") {
        e.preventDefault();
        setMiniMode((m) => !m);
        return;
      }

      if (inInput) return;

      if (!mod && e.key.toLowerCase() === "l") {
        e.preventDefault();
        focusOnSelf();
        return;
      }

      if (e.key === "/") {
        e.preventDefault();
        setQuickChatOpen(true);
        return;
      }

      if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        const em = emoteList[idx];
        if (em) {
          triggerEmote(em.key);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleCreateMeeting = async () => {
    setCreatingMeeting(true);
    try {
      const res = await fetch("/api/meetings", { method: "POST" });
      const data = (await res.json()) as { meetPath?: string; error?: string };
      if (!res.ok || !data.meetPath) {
        setBanner(data.error ?? "Gagal membuat rapat.");
        return;
      }
      router.push(data.meetPath);
    } finally {
      setCreatingMeeting(false);
    }
  };

  const handleMove = useCallback(
    (
      x: number,
      y: number,
      direction: Direction,
      meta?: { goKart?: boolean; ghostMode?: boolean },
    ) => {
      if (dancing) setDancing(false);
      seqRef.current += 1;
      socketRef.current?.emit("player:move", {
        x,
        y,
        direction,
        seq: seqRef.current,
        goKart: meta?.goKart,
        ghostMode: meta?.ghostMode,
      });
    },
    [dancing],
  );

  const handleInteract = useCallback((objectType: string, objectId: string) => {
    if (objectType === "quest_board") setActiveModal("quests");
    else if (objectType === "quiz_machine") setActiveModal("quiz");
    else if (objectType === "leaderboard") setActiveModal("leaderboard");
    else if (objectType === "whiteboard") setActiveModal("whiteboard");
    else if (objectType === "board_game") setActiveModal("board_game");
    else if (objectType === "info_board") setActiveModal("info_board");
    else if (objectType === "custom_embed") {
      const obj = roomData?.objects.find((o) => o.id === objectId);
      setEmbedUrl(obj?.customUrl);
      setActiveModal("custom_embed");
    } else if (
      objectType === "desk_dual" ||
      objectType === "desk_monitor" ||
      objectType === "desk_clean" ||
      objectType === "desk_reception"
    ) {
      setSelectedDeskId(objectId);
      setActiveModal("desk");
    } else if (objectType === "coffee_bar") {
      socketRef.current?.emit("player:emote", { emote: "coffee" });
      setBanner("☕ Sedang menyeduh kopi di Pantry...");
    } else if (objectType === "water_cooler") {
      socketRef.current?.emit("player:emote", { emote: "coffee" });
      setBanner("💧 Mengambil air minum di dispenser...");
    } else if (objectType === "arcade_console") {
      socketRef.current?.emit("player:emote", { emote: "fire" });
      setActiveModal("board_game");
    } else if (objectType === "pingpong") {
      socketRef.current?.emit("player:emote", { emote: "party" });
      setBanner("🏓 Bermain pingpong sejenak!");
    } else if (objectType === "aquarium") {
      socketRef.current?.emit("player:emote", { emote: "idea" });
      setBanner("🐠 Menikmati pemandangan akuarium kantor.");
    }
  }, [roomData]);

  const handleStatusChange = (nextStatus: PlayerStatus) => {
    setStatus(nextStatus);
    socketRef.current?.emit("player:status", { status: nextStatus });
  };

  const triggerEmote = (emote: EmoteKey) => {
    socketRef.current?.emit("player:emote", { emote });
    setShowEmotes(false);

    // High Five detection: bila melambai dekat rekan yang baru saja melambai
    if (emote === "wave") {
      const self = players.find((p) => p.userId === user.id);
      if (self) {
        const now = Date.now();
        for (const [peerId, wavedAt] of recentWaversRef.current.entries()) {
          if (now - wavedAt < 6000) {
            const peer = players.find((p) => p.userId === peerId);
            if (peer && Math.hypot(peer.x - self.x, peer.y - self.y) <= 2.3) {
              socketRef.current?.emit("player:high_five", { targetUserId: peerId });
              break;
            }
          }
        }
      }
    }
  };

  const handleSendRoomChat = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatError(null);
    socketRef.current?.emit("chat:send", { text: trimmed, scope: chatScope });
    setChatInput("");
  };

  const handleSendQuickProximityChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickChatInput.trim();
    if (!trimmed) {
      setQuickChatOpen(false);
      return;
    }
    socketRef.current?.emit("chat:send", { text: trimmed, scope: "nearby" });
    setQuickChatInput("");
    setQuickChatOpen(false);
  };

  const sendSocialRequest = (targetUserId: string, type: SocialRequestType) => {
    socketRef.current?.emit("social:request", { targetUserId, type });
    setBanner(`Permintaan ${type.replace("_", " ")} dikirim!`);
    setContextMenu(null);
  };

  const availableDeskIds = useMemo(
    () =>
      (roomData?.objects ?? [])
        .filter(
          (o) =>
            o.type === "desk_dual" ||
            o.type === "desk_monitor" ||
            o.type === "desk_clean" ||
            o.type === "desk_reception",
        )
        .map((o) => o.id),
    [roomData],
  );

  const currentZoneLocked = currentZoneId
    ? lockedZones.some((l) => l.zoneId === currentZoneId)
    : false;
  const filteredPlayers = useMemo(() => {
    const q = peopleSearch.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        (p.jobTitle ?? "").toLowerCase().includes(q) ||
        (p.customStatusText ?? "").toLowerCase().includes(q),
    );
  }, [players, peopleSearch]);

  async function handleCopyInviteLink() {
    const url = new URL(officeLocationPath(roomId), window.location.origin);
    try {
      await navigator.clipboard.writeText(url.href);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      setBanner("Tautan undangan tidak dapat disalin.");
    }
  }

  async function copyLocationLink() {
    if (!selectedZoneCard) return;
    const url = new URL(officeLocationPath(roomId, selectedZoneCard.id), window.location.origin);
    try {
      await navigator.clipboard.writeText(url.href);
      const notice = `Tautan ${selectedZoneCard.name} disalin.`;
      setBanner(notice);
      setTimeout(() => setBanner((current) => current === notice ? null : current), 2600);
    } catch {
      setBanner("Tautan lokasi tidak dapat disalin.");
    }
  }

  // Mini mode view (PRD Seksi 11)
  if (miniMode) {
    return (
      <div className="fixed right-4 bottom-4 z-50 flex w-80 flex-col gap-2.5 rounded-2xl border border-[#E7E9ED] bg-[#fbfaf6] p-3.5 text-[#20262E] shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[status]}`} />
            <span className="text-xs font-semibold">{roomName} · Mini Mode</span>
          </div>
          <button
            type="button"
            onClick={() => setMiniMode(false)}
            className="rounded-lg bg-[#27624F] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors duration-150 hover:bg-[#194937]"
          >
            Perbesar
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleMedia("mic")}
            className={`flex-1 rounded-xl py-1.5 text-xs font-semibold transition-colors duration-150 ${
              micOn
                ? "bg-[#20A46B] text-white"
                : "border border-[#E7E9ED] bg-[#F1F3F5] text-[#20262E]"
            }`}
          >
            {micOn ? "Mic On" : "Mic Off"}
          </button>
          <button
            type="button"
            onClick={() => void handleToggleMedia("cam")}
            className={`flex-1 rounded-xl py-1.5 text-xs font-semibold transition-colors duration-150 ${
              camOn
                ? "bg-[#20A46B] text-white"
                : "border border-[#E7E9ED] bg-[#F1F3F5] text-[#20262E]"
            }`}
          >
            {camOn ? "Cam On" : "Cam Off"}
          </button>
          <span className="text-[11px] font-medium text-[#527063] tabular-nums">
            {nearbyPlayers.length} dekat
          </span>
        </div>
      </div>
    );
  }

  const toggleLeftPanel = (tab: "space" | "people" | "chat" | "tools") => {
    setLeftPanel((prev) => (prev === tab ? "none" : tab));
  };

  const STATUS_OPTIONS: Array<{ value: PlayerStatus; label: string; dot: string }> = [
    { value: "available", label: "Active", dot: "bg-[#20A46B]" },
    { value: "busy", label: "Busy", dot: "bg-[#E25C65]" },
    { value: "in_focus", label: "In Focus", dot: "bg-[#27624F]" },
    { value: "dnd", label: "Do Not Disturb", dot: "bg-red-600" },
    { value: "away", label: "Away", dot: "bg-amber-400" },
    { value: "in_meeting", label: "In Meeting", dot: "bg-purple-500" },
  ];

  const activeStatusLabel =
    STATUS_OPTIONS.find((s) => s.value === status)?.label ?? "Active";

  return (
    <div
      className={styles.shell}
      onClick={() => {
        setContextMenu(null);
        setShowStatusMenu(false);
        setShowMoreMenu(false);
      }}
    >
      <nav
        aria-label="Navigasi utama kantor"
        className={styles.rail}
      >
        <div className="flex flex-col items-center gap-1.5">
          {/* Workspace / Brand Switcher */}
          <button
            type="button"
            onClick={() => toggleLeftPanel("space")}
            title={`Workspace: ${roomName}`}
            aria-label="Workspace dan Ruangan"
            data-brand=""
            aria-pressed={leftPanel === "space"}
            className={styles.railAction}
          >
            <Building2 className="h-5 w-5" strokeWidth={1.85} />
          </button>

          <div className="my-2 h-px w-6 bg-white/18" />

          {/* People & Workspace Sidebar */}
          <button
            type="button"
            onClick={() => toggleLeftPanel("people")}
            title="Rekan Kerja & Ruang"
            aria-label="Rekan Kerja dan Ruang"
            aria-pressed={leftPanel === "people"}
            className={styles.railAction}
          >
            <Users className="h-5 w-5" strokeWidth={1.75} />
          </button>

          {/* Search */}
          <button
            type="button"
            onClick={() => setShowSearch(true)}
            title="Cari Rekan & Ruangan (Ctrl/Cmd + K)"
            aria-label="Cari Cepat"
            className={styles.railAction}
          >
            <Search className="h-5 w-5" strokeWidth={1.75} />
          </button>

          {/* Conversations / Chat */}
          <button
            type="button"
            onClick={() => toggleLeftPanel("chat")}
            title="Obrolan (Channel, DM, Sekitar)"
            aria-label="Obrolan"
            aria-pressed={leftPanel === "chat"}
            className={styles.railAction}
          >
            <MessageSquare className="h-5 w-5" strokeWidth={1.75} />
            {unreadChat > 0 && (
              <span className={styles.railCount}>
                {unreadChat}
              </span>
            )}
          </button>

          {/* Calendar & Meetings */}
          <button
            type="button"
            onClick={() => setActiveModal("calendar")}
            title="Kalender & Integrasi"
            aria-label="Kalender"
            className={styles.railAction}
          >
            <Calendar className="h-5 w-5" strokeWidth={1.75} />
          </button>

          {/* Objects & Workspace Tools */}
          <button
            type="button"
            onClick={() => toggleLeftPanel("tools")}
            title="Meja, Objek & Aktivitas"
            aria-label="Objek dan Aktivitas"
            aria-pressed={leftPanel === "tools"}
            className={styles.railAction}
          >
            <LayoutGrid className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Utility Navigation (Bawah) */}
        <div className="flex flex-col items-center gap-1.5 border-t border-white/18 pt-2.5">
          <button
            type="button"
            onClick={() => {
              if (myDeskCoord) {
                walkCounterRef.current += 1;
                setWalkToTarget({
                  x: myDeskCoord.x,
                  y: myDeskCoord.y,
                  seq: walkCounterRef.current,
                });
              } else {
                setActiveModal("desk");
              }
            }}
            title="Meja Saya (Ctrl/Cmd + D)"
            aria-label="Meja Saya"
            className={styles.railAction}
          >
            <Armchair className="h-5 w-5" strokeWidth={1.75} />
          </button>

          {(user.role === "ADMIN" || user.role === "MAPMAKER") && (
            <Link
              href="/studio"
              title="Studio Editor Ruangan"
              aria-label="Studio Editor Ruangan"
              className={styles.railAction}
            >
              <Hammer className="h-5 w-5" strokeWidth={1.75} />
            </Link>
          )}

          <button
            type="button"
            onClick={() => setActiveModal("avatar")}
            title="Avatar & Pengaturan Tampilan"
            aria-label="Avatar"
            className={styles.railAction}
          >
            <Palette className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>
      </nav>

      {leftPanel !== "none" && (
        <aside className={styles.sidebar}>
          {leftPanel === "space" && (
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-[#E7E9ED] px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[var(--office-muted)]">Workspace</p>
                  <h2 className="truncate text-[15px] font-semibold text-[#20262E]">
                    Virtual Office
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setLeftPanel("none")}
                  title="Tutup panel"
                  aria-label="Tutup panel"
                  className="rounded-lg p-1.5 text-[var(--office-muted)] transition-colors duration-150 hover:bg-[#F1F3F5] hover:text-[#20262E]"
                >
                  <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>

              <div className="vo-scroll flex-1 space-y-4 overflow-y-auto p-3.5 text-[13px]">
                {/* Saldo Koin Ringkas */}
                <div className="flex items-center justify-between rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] px-3 py-2">
                  <span className="flex items-center gap-2 text-xs font-medium text-[var(--office-muted)]">
                    <Coins className="h-4 w-4 text-amber-500" strokeWidth={1.75} />
                    Saldo Koin
                  </span>
                  <span className="text-xs font-semibold text-[#20262E] tabular-nums">
                    {coins}
                  </span>
                </div>

                {/* Daftar Ruangan */}
                <div>
                  <p className="mb-2 px-1 text-[11px] font-semibold text-[var(--office-muted)]">
                    Lantai &amp; Ruangan
                  </p>
                  <div className="space-y-1">
                    {rooms.map((r) => {
                      const active = r.slug === roomId || r.id === roomId;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setChatMessages([]);
                            setRoomId(r.slug);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] transition-colors duration-150 ${
                            active
                              ? "bg-[var(--office-primary)]/10 font-semibold text-[var(--office-primary)]"
                              : "text-[#20262E] hover:bg-[#F1F3F5]"
                          }`}
                        >
                          <span className="truncate">{r.name}</span>
                          {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Aksi Cepat Ruang */}
                <div className="space-y-1.5 border-t border-[#E7E9ED] pt-3">
                  <p className="mb-1 px-1 text-[11px] font-semibold text-[var(--office-muted)]">
                    Aksi Cepat
                  </p>
                  <button
                    type="button"
                    disabled={creatingMeeting}
                    onClick={() => void handleCreateMeeting()}
                    className="flex w-full items-center gap-2 rounded-xl bg-[var(--office-primary)] px-3 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#194937] disabled:opacity-60"
                  >
                    <Video className="h-4 w-4" strokeWidth={1.75} />
                    {creatingMeeting ? "Membuat Rapat..." : "Buat Rapat Instan"}
                  </button>
                  <Link
                    href="/events"
                    className="flex w-full items-center gap-2 rounded-xl border border-[#E7E9ED] bg-white px-3 py-2 text-xs font-medium text-[#20262E] transition-colors duration-150 hover:bg-[#F1F3F5]"
                  >
                    <Calendar className="h-4 w-4 text-[var(--office-muted)]" strokeWidth={1.75} />
                    Acara &amp; Agenda Kantor
                  </Link>
                  {user.role === "ADMIN" && (
                    <Link
                      href="/admin/users"
                      className="flex w-full items-center gap-2 rounded-xl border border-[#E7E9ED] bg-white px-3 py-2 text-xs font-medium text-[#20262E] transition-colors duration-150 hover:bg-[#F1F3F5]"
                    >
                      <UserCheck className="h-4 w-4 text-[#20A46B]" strokeWidth={1.75} />
                      Panel Admin
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}

          {leftPanel === "people" && (
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-[#e0e4d9] px-4 py-3">
                <h2 className="text-sm font-semibold text-[#222e29]">Rekan kerja</h2>
                <button
                  type="button"
                  onClick={() => setLeftPanel("none")}
                  title="Tutup panel"
                  aria-label="Tutup panel"
                  className={styles.utilityAction}
                >
                  <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>

              <div className="vo-scroll flex-1 space-y-3 overflow-y-auto p-3.5">
                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  aria-label="Salin tautan ruangan"
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[var(--office-primary)] px-3 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#194937] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#27624F]"
                >
                  {copiedInvite ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                  {copiedInvite ? "Tautan tersalin" : "Salin tautan undangan"}
                </button>

                {/* People Search */}
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#68796E]" />
                  <input
                    value={peopleSearch}
                    onChange={(e) => setPeopleSearch(e.target.value)}
                    placeholder="Cari rekan kerja..."
                    className="h-8 w-full rounded-lg border border-transparent bg-[#F1F3F5] pr-7 pl-8 text-xs text-[#20262E] placeholder-[#68796E] transition-colors duration-150 focus:border-[var(--office-primary)] focus:bg-white focus:outline-none"
                  />
                  {peopleSearch && (
                    <button
                      type="button"
                      onClick={() => setPeopleSearch("")}
                      aria-label="Hapus pencarian"
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-[#68796E] hover:text-[#20262E]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* Nearby / Conversation Group */}
                {nearbyPlayers.length > 0 && (
                  <div>
                    <p className="mb-1.5 px-1 text-[11px] font-semibold text-[#20A46B]">
                      Dalam Percakapan ({nearbyPlayers.length})
                    </p>
                    <div className="space-y-1">
                      {nearbyPlayers.map((p) => (
                        <div
                          key={`near-${p.userId}`}
                          className="flex items-center justify-between rounded-xl border border-[#20A46B]/25 bg-[#20A46B]/5 px-2.5 py-1.5"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <MiniAvatar avatar={p.avatar} size={24} />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-[#20262E]">
                                {p.displayName}
                              </p>
                              <p className="text-[10px] text-[#20A46B]">
                                {p.inPrivateZone
                                  ? "Area Privat"
                                  : `Volume ${Math.round(p.volume * 100)}%`}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Online Members List */}
                <div>
                  <p className="mb-1.5 px-1 text-[11px] font-semibold text-[var(--office-muted)] tabular-nums">
                    Online ({filteredPlayers.length})
                  </p>
                  <ul className="space-y-0.5">
                    {filteredPlayers.map((p) => (
                      <li
                        key={p.userId}
                        className="group rounded-xl px-2 py-2 transition-colors duration-150 hover:bg-[#F1F3F5]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="relative shrink-0">
                              <MiniAvatar avatar={p.avatar} size={28} />
                              <span
                                className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${STATUS_DOT[p.status]}`}
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-medium text-[#20262E]">
                                {p.customStatusEmoji ? `${p.customStatusEmoji} ` : ""}
                                {p.userId === user.id ? `${p.displayName} (Kamu)` : p.displayName}
                              </p>
                              <p className="truncate text-[11px] text-[var(--office-muted)]">
                                {p.jobTitle ||
                                  p.customStatusText ||
                                  (p.spotifyTrack ? `🎵 ${p.spotifyTrack}` : p.status.replace("_", " "))}
                              </p>
                            </div>
                          </div>
                        </div>

                        {p.userId !== user.id && (
                          <div className="mt-1.5 hidden flex-wrap gap-1 pl-9 group-hover:flex">
                            <button
                              type="button"
                              onClick={() => {
                                locateCounterRef.current += 1;
                                setLocateTarget({ x: p.x, y: p.y, seq: locateCounterRef.current });
                              }}
                              className="rounded-md border border-[#E7E9ED] bg-white px-2 py-0.5 text-[10px] font-medium text-[#20262E] hover:border-[var(--office-primary)] hover:text-[var(--office-primary)]"
                            >
                              Locate
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                walkCounterRef.current += 1;
                                setWalkToTarget({
                                  x: Math.round(p.x),
                                  y: Math.round(p.y),
                                  seq: walkCounterRef.current,
                                });
                              }}
                              className="rounded-md border border-[#E7E9ED] bg-white px-2 py-0.5 text-[10px] font-medium text-[#20262E] hover:border-[#20A46B] hover:text-[#20A46B]"
                            >
                              Walk Over
                            </button>
                            <button
                              type="button"
                              onClick={() => setFollowUserId(p.userId)}
                              className="rounded-md border border-[#E7E9ED] bg-white px-2 py-0.5 text-[10px] font-medium text-[#20262E] hover:border-[var(--office-primary)] hover:text-[var(--office-primary)]"
                            >
                              Follow
                            </button>
                            <button
                              type="button"
                              onClick={() => sendSocialRequest(p.userId, "wave")}
                              className="rounded-md border border-[#E7E9ED] bg-white px-2 py-0.5 text-[10px] font-medium text-[#20262E] hover:border-amber-500 hover:text-amber-600"
                            >
                              Wave
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Compact Announcement / Tips Panel (Tidak mendominasi sidebar) */}
              {showAnnouncement && (
                <div className="border-t border-[#E7E9ED] bg-[#F7F8FA] px-3.5 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#20262E]">
                        Pintasan Ruang Kerja
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[var(--office-muted)]">
                        Klik kursi untuk duduk, tekan <kbd className="rounded border border-[#E7E9ED] bg-white px-1 text-[10px]">X</kbd> di dekat objek, atau <kbd className="rounded border border-[#E7E9ED] bg-white px-1 text-[10px]">/</kbd> untuk chat sekitar.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAnnouncement(false)}
                      aria-label="Tutup pengumuman"
                      className="shrink-0 rounded p-0.5 text-[#68796E] hover:bg-[#E7E9ED] hover:text-[#20262E]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {leftPanel === "chat" && (
            <RichChatDrawer
              embedded
              selfUserId={user.id}
              roomMessages={chatMessages}
              proximityLog={proximityLog}
              chatScope={chatScope}
              onScopeChange={setChatScope}
              chatInput={chatInput}
              onChatInputChange={setChatInput}
              onSendRoomChat={handleSendRoomChat}
              chatError={chatError}
              onClose={() => setLeftPanel("none")}
            />
          )}

          {leftPanel === "tools" && (
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-[#E7E9ED] px-4 py-3">
                <h2 className="text-[14px] font-semibold text-[#20262E]">
                  Meja &amp; Objek Kantor
                </h2>
                <button
                  type="button"
                  onClick={() => setLeftPanel("none")}
                  title="Tutup panel"
                  aria-label="Tutup panel"
                  className="rounded-lg p-1.5 text-[var(--office-muted)] transition-colors duration-150 hover:bg-[#F1F3F5] hover:text-[#20262E]"
                >
                  <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
              <div className="vo-scroll flex-1 space-y-1.5 overflow-y-auto p-3 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveModal("desk")}
                  className="flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-left transition-colors duration-150 hover:border-[#E7E9ED] hover:bg-[#F7F8FA]"
                >
                  <Armchair className="h-4 w-4 text-[#20A46B]" strokeWidth={1.75} />
                  <div>
                    <p className="font-semibold text-[#20262E]">Meja Pribadi</p>
                    <p className="text-[11px] text-[var(--office-muted)]">Klaim, hias, dan atur privasi</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal("whiteboard")}
                  className="flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-left transition-colors duration-150 hover:border-[#E7E9ED] hover:bg-[#F7F8FA]"
                >
                  <PenTool className="h-4 w-4 text-[var(--office-primary)]" strokeWidth={1.75} />
                  <div>
                    <p className="font-semibold text-[#20262E]">Whiteboard Kolaboratif</p>
                    <p className="text-[11px] text-[var(--office-muted)]">Catatan &amp; sketsa tim realtime</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal("board_game")}
                  className="flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-left transition-colors duration-150 hover:border-[#E7E9ED] hover:bg-[#F7F8FA]"
                >
                  <Gamepad2 className="h-4 w-4 text-amber-500" strokeWidth={1.75} />
                  <div>
                    <p className="font-semibold text-[#20262E]">Gim Papan Kantor</p>
                    <p className="text-[11px] text-[var(--office-muted)]">Codenames, Draw Battle, Golf</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal("info_board")}
                  className="flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-left transition-colors duration-150 hover:border-[#E7E9ED] hover:bg-[#F7F8FA]"
                >
                  <Megaphone className="h-4 w-4 text-sky-500" strokeWidth={1.75} />
                  <div>
                    <p className="font-semibold text-[#20262E]">Papan Informasi</p>
                    <p className="text-[11px] text-[var(--office-muted)]">Pengumuman &amp; tautan penting</p>
                  </div>
                </button>

                <div className="my-2 h-px bg-[#E7E9ED]" />

                <button
                  type="button"
                  onClick={() => setActiveModal("quests")}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[#F1F3F5]"
                >
                  <Sparkles className="h-4 w-4 text-amber-500" strokeWidth={1.75} />
                  <span className="font-medium text-[#20262E]">Misi Harian (Quests)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal("quiz")}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[#F1F3F5]"
                >
                  <Compass className="h-4 w-4 text-[#20A46B]" strokeWidth={1.75} />
                  <span className="font-medium text-[#20262E]">Kuis Kantor</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal("leaderboard")}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[#F1F3F5]"
                >
                  <Award className="h-4 w-4 text-[var(--office-primary)]" strokeWidth={1.75} />
                  <span className="font-medium text-[#20262E]">Papan Peringkat</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal("shop")}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[#F1F3F5]"
                >
                  <ShoppingBag className="h-4 w-4 text-rose-500" strokeWidth={1.75} />
                  <span className="font-medium text-[#20262E]">Toko Item Avatar</span>
                </button>
              </div>
            </div>
          )}
        </aside>
      )}

      <div className={styles.workspace}>
        <header className={styles.header}>
          <div className="flex min-w-0 items-center gap-3">
            <h1 className={`sr-only sm:not-sr-only ${styles.heading}`}>Virtual Office</h1>
            <span aria-hidden="true" className="hidden h-5 w-px bg-[#dce2d8] sm:block" />
            <div className="relative min-w-0">
              <select
                aria-label="Ganti ruangan"
                className={styles.roomSelect}
                value={rooms.find((room) => room.slug === roomId || room.id === roomId)?.slug ?? roomId}
                onChange={(event) => {
                  setChatMessages([]);
                  setRoomId(event.target.value);
                }}
              >
                {rooms.length ? rooms.map((room) => (
                  <option key={room.id} value={room.slug}>{room.name}</option>
                )) : <option value={roomId}>{roomName}</option>}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-[#527063]" />
            </div>
          </div>
          <button
            type="button"
            aria-pressed={leftPanel === "people"}
            aria-label={`Rekan di ruangan, ${players.length} online`}
            onClick={() => toggleLeftPanel("people")}
            className={`${styles.utilityAction} text-xs font-semibold whitespace-nowrap`}
          >
            <Users aria-hidden="true" className="h-4 w-4 text-[#27624f]" />
            <span className="tabular-nums">{players.length}</span>
            <span className="hidden lg:inline">di ruangan</span>
          </button>
        </header>
      <main ref={stageRef} className={styles.stage}>
        {officeCallView === "meeting" && nearbyPlayers.length > 0 ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#F7F8FA] p-8 pb-24">
            <div className="mb-4 flex items-center gap-3">
              <span className="text-sm font-semibold text-[#20262E]">
                Meeting View ({nearbyPlayers.length + 1} peserta)
              </span>
              <button
                type="button"
                onClick={() => setOfficeCallView("office")}
                className="rounded-xl bg-[#27624F] px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#194937]"
              >
                Kembali ke Office View
              </button>
            </div>
            <div className="grid w-full max-w-4xl grid-cols-2 gap-4 sm:grid-cols-3">
              <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border-2 border-[#20A46B] bg-white shadow-sm">
                <MiniAvatar avatar={avatar} size={56} />
                <span className="mt-2 text-xs font-semibold text-[#20262E]">
                  {user.displayName} (Kamu)
                </span>
              </div>
              {nearbyPlayers.map((p) => (
                <div
                  key={p.userId}
                  className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-[#E7E9ED] bg-white shadow-sm"
                >
                  <MiniAvatar avatar={p.avatar} size={56} />
                  <span className="mt-2 text-xs font-semibold text-[#20262E]">{p.displayName}</span>
                  <span className="text-[11px] font-medium text-[#20A46B] tabular-nums">
                    Vol {Math.round(p.volume * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : roomLoadError ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
            <p role="alert" className="text-sm font-semibold">{roomLoadError}</p>
            <button
              type="button"
              className={styles.utilityAction}
              onClick={() => setRoomRetry((attempt) => attempt + 1)}
            >
              Muat ulang ruangan
            </button>
          </div>
        ) : loading || !roomData ? (
          <div role="status" className="flex h-full items-center justify-center text-sm font-medium text-[#385649]">
            Memuat denah kantor…
          </div>
        ) : (
          <OfficeCanvas
            roomId={activeRoomDbId}
            roomData={roomData}
            initialLocationId={roomId === initialRoomId ? initialLocationId : undefined}
            selfUserId={user.id}
            players={players}
            zoom={zoom}
            viewMode={viewMode}
            ghostMode={ghostMode}
            goKart={goKart}
            dancing={dancing}
            handRaised={handRaised}
            latestEmote={latestEmote}
            latestConfetti={latestConfetti}
            latestBubble={latestBubble}
            serverCorrection={serverCorrection}
            walkToTarget={walkToTarget}
            locateTarget={locateTarget}
            snapToSelfSeq={snapToSelfSeq}
            followUserId={followUserId}
            photoSeq={photoSeq}
            deskOverlays={deskOverlays}
            spotlightUsers={spotlightUsers}
            lockedZones={lockedZones}
            onMove={handleMove}
            onInteract={handleInteract}
            onDoorKnock={(zoneId, zoneName) => {
              const lock = lockedZones.find((l) => l.zoneId === zoneId);
              if (lock?.lockedBy) {
                socketRef.current?.emit("social:request", {
                  targetUserId: lock.lockedBy,
                  type: "join_request",
                });
              }
              setBanner(`Mengetuk pintu ${zoneName}... Menunggu izin masuk.`);
            }}
            onDoorEvent={(ev) => {
              if (ev.closed && ev.reason === "enter") {
                setBanner(`Pintu ${ev.zoneName} tertutup otomatis.`);
              }
            }}
            onPortalEnter={(nextRoomId) => {
              setChatMessages([]);
              setRoomId(nextRoomId);
            }}
            onToggleGoKart={() => {
              setGoKart((k) => {
                const next = !k;
                socketRef.current?.emit("player:state", { goKart: next });
                return next;
              });
            }}
            onToggleDance={() => {
              setDancing((d) => {
                const next = !d;
                socketRef.current?.emit("player:state", { dancing: next });
                return next;
              });
            }}
            onTriggerConfetti={() => socketRef.current?.emit("player:confetti")}
            onAvatarContextMenu={(p, cx, cy) => {
              setSelfProfileCard(null);
              setContextMenu({ player: p, x: cx, y: cy });
            }}
            onSelfProfileClick={(cx, cy) => {
              setContextMenu(null);
              setSelfProfileCard({ x: cx, y: cy });
            }}
            onZoomChange={(nextZoom) => {
              setMapOverview(false);
              setZoom(nextZoom);
            }}
            onNearbyObjectChange={setNearbyObject}
            onSeatedChange={setSeatedSeat}
            onZoneCardSelect={setSelectedZoneCard}
          />
        )}

        <div className="pointer-events-auto absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
          {selfOnSpotlight && (
            <span className="flex h-8 items-center gap-1.5 rounded-xl bg-amber-500 px-3 text-[11px] font-semibold text-white shadow-sm">
              <Megaphone className="h-3.5 w-3.5" />
              Spotlight Aktif
            </span>
          )}

          {currentZoneId && (
            <button
              type="button"
              onClick={() =>
                socketRef.current?.emit("zone:lock", {
                  zoneId: currentZoneId,
                  locked: !currentZoneLocked,
                })
              }
              className={`flex h-8 items-center gap-1.5 rounded-xl px-3 text-[11px] font-semibold shadow-sm transition-colors duration-150 ${
                currentZoneLocked
                  ? "bg-[#E25C65] text-white"
                  : "border border-[#E7E9ED] bg-[#fbfaf6] text-[#20262E] hover:bg-[#F1F3F5]"
              }`}
            >
              {currentZoneLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5 text-[#527063]" />}
              {currentZoneLocked ? "Area Terkunci" : "Area Privat"}
            </button>
          )}
        </div>

        {/* Top-Center Proximity Call Bar (Floating Light) */}
        {nearbyPlayers.length > 0 && (
          <div className="pointer-events-auto absolute top-3 left-1/2 z-10 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 overflow-x-auto rounded-xl">
            {!autoListen && !listeningIn ? (
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#E7E9ED] bg-[#fbfaf6] px-3.5 py-2 text-xs text-[#20262E] shadow-md">
                <span>Percakapan dekat Anda ({nearbyPlayers.length} orang)</span>
                <button
                  type="button"
                  onClick={() => setListeningIn(true)}
                  className="rounded-lg bg-[#20A46B] px-2.5 py-1 font-semibold text-white hover:bg-[#1B8E5C]"
                >
                  Listen in
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-2xl border border-[#E7E9ED] bg-[#fbfaf6] p-1.5 shadow-md">
                {nearbyPlayers.slice(0, 4).map((peer) => (
                  <div
                    key={peer.userId}
                    className="flex items-center gap-2 rounded-xl border border-[#20A46B]/30 bg-[#F7F8FA] px-2.5 py-1 text-[#20262E]"
                  >
                    <MiniAvatar avatar={peer.avatar} size={24} />
                    <div className="leading-tight">
                      <p className="max-w-[90px] truncate text-[11px] font-semibold">
                        {peer.displayName}
                      </p>
                      <p className="text-[10px] font-medium text-[#20A46B] tabular-nums">
                        {peer.inPrivateZone ? "Privat" : `${Math.round(peer.volume * 100)}%`}
                      </p>
                    </div>
                    <button
                      type="button"
                      title="Bisukan sementara"
                      onClick={() =>
                        setMutedConversations((prev) => new Set(prev).add(peer.userId))
                      }
                      className="rounded-lg p-1 text-[#527063] hover:bg-[#E25C65]/15 hover:text-[#E25C65]"
                    >
                      <VolumeX className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {officeSettings.autoLockDesks &&
                  players
                    .filter(
                      (p) =>
                        p.userId !== user.id &&
                        !joinedPrivatePeers.has(p.userId) &&
                        Math.hypot(
                          p.x - (players.find((s) => s.userId === user.id)?.x ?? 0),
                          p.y - (players.find((s) => s.userId === user.id)?.y ?? 0),
                        ) <= 5,
                    )
                    .slice(0, 2)
                    .map((p) => (
                      <button
                        key={`join-${p.userId}`}
                        type="button"
                        onClick={() =>
                          setJoinedPrivatePeers((prev) => new Set(prev).add(p.userId))
                        }
                        className="rounded-xl border border-[#27624F]/30 bg-[#27624F]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#27624F] hover:bg-[#27624F]/20"
                      >
                        Gabung {p.displayName.split(" ")[0]}
                      </button>
                    ))}
                {mutedConversations.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setMutedConversations(new Set())}
                    className="rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#527063] hover:text-[#20262E]"
                  >
                    Bunyikan ({mutedConversations.size})
                  </button>
                )}
                {liveKitActive && (
                  <span className="rounded-lg bg-[#20A46B]/12 px-2 py-1 text-[10px] font-semibold text-[#20A46B]">
                    LiveKit
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setOfficeCallView((v) => (v === "office" ? "meeting" : "office"))
                  }
                  className="rounded-xl bg-[#27624F] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors duration-150 hover:bg-[#194937]"
                >
                  {officeCallView === "office" ? "Meeting View" : "Office View"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Top-Right Area Info Card (Clean Light, Compact) */}
        {selectedZoneCard && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto fixed top-3.5 right-3.5 z-40 w-72 max-w-[calc(100vw-1.75rem)] rounded-xl border border-[#E7E9ED] bg-white p-3.5 text-[#20262E] shadow-lg sm:absolute sm:z-20 sm:max-w-[calc(100%-1.75rem)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F1F3F5] text-[#475569]">
                  <Armchair className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <div>
                  <h3 className="text-[13px] font-semibold leading-tight text-[#20262E]">
                    {selectedZoneCard.name}
                  </h3>
                  <p className="text-[11px] text-[#475569]">
                    {selectedZoneCard.category}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedZoneCard(null)}
                aria-label="Tutup kartu area"
                className="rounded-lg p-1 text-[#475569] hover:bg-[#F1F3F5] focus-visible:outline-2 focus-visible:outline-[#27624F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-[#475569]">
              {selectedZoneCard.description}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  walkCounterRef.current += 1;
                  setWalkToTarget({
                    x: selectedZoneCard.targetX,
                    y: selectedZoneCard.targetY,
                    seq: walkCounterRef.current,
                  });
                  setBanner(`Berjalan menuju ${selectedZoneCard.name}...`);
                }}
                className="flex h-8 grow items-center justify-center rounded-lg bg-[#27624F] px-3 text-xs font-semibold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[#194937] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#27624F]"
              >
                Jalan ke sini
              </button>
              <button
                type="button"
                title="Salin tautan lokasi"
                aria-label="Salin tautan lokasi"
                onClick={() => void copyLocationLink()}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] text-[#20262E] hover:bg-[#EEF1F5] focus-visible:outline-2 focus-visible:outline-[#27624F]"
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Hias meja saya"
                aria-label="Hias meja saya"
                onClick={() => setActiveModal("desk")}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] text-[#20262E] hover:bg-[#EEF1F5] focus-visible:outline-2 focus-visible:outline-[#27624F]"
              >
                <Sprout className="h-3.5 w-3.5" />
              </button>
              {(user.role === "ADMIN" || user.role === "MAPMAKER") && (
                <Link
                  href="/studio"
                  title="Edit denah kantor"
                  aria-label="Edit denah kantor"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] text-[#20262E] hover:bg-[#EEF1F5] focus-visible:outline-2 focus-visible:outline-[#27624F]"
                >
                  <PenTool className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Reminder Kalender 5 Menit Sebelum Acara */}
        {upcomingReminder && (
          <div className="pointer-events-auto absolute top-14 right-3.5 z-20 flex items-center gap-2 rounded-2xl border border-[#E7E9ED] bg-[#fbfaf6] px-3.5 py-2.5 text-xs text-[#20262E] shadow-lg">
            <span>Sebentar lagi: <strong>{upcomingReminder.title}</strong></span>
            {upcomingReminder.roomId && (
              <button
                type="button"
                onClick={() => {
                  setRoomId(upcomingReminder.roomId!);
                  setUpcomingReminder(null);
                }}
                className="rounded-lg bg-[#20A46B] px-2.5 py-1 font-semibold text-white"
              >
                Masuk
              </button>
            )}
            {upcomingReminder.meetingCode && (
              <button
                type="button"
                onClick={() => router.push(`/meet/${upcomingReminder.meetingCode}`)}
                className="rounded-lg bg-[#27624F] px-2.5 py-1 font-semibold text-white"
              >
                Join
              </button>
            )}
            <button
              type="button"
              onClick={() => setUpcomingReminder(null)}
              className="text-[#68796E] hover:text-[#20262E]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Incoming Social Request Toasts */}
        {socialRequests.length > 0 && (
          <div className="pointer-events-auto absolute top-14 left-3.5 z-20 space-y-2">
            {socialRequests.map((req) => (
              <div
                key={req.id}
                className="flex items-center gap-2.5 rounded-2xl border border-[#E7E9ED] bg-[#fbfaf6] px-3.5 py-2.5 text-xs text-[#20262E] shadow-lg"
              >
                <span>
                  <strong>{req.fromDisplayName}</strong>{" "}
                  {req.type === "wave" && "melambai kepada Anda"}
                  {req.type === "request_lead" && "mengajak Anda mengikutinya"}
                  {req.type === "request_join" && "mengundang Anda ke area privat"}
                  {req.type === "meet_invite" && "mengajak rapat instan"}
                  {req.type === "invite_join" && "mengundang bergabung ke obrolan"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    socketRef.current?.emit("social:respond", {
                      requestId: req.id,
                      targetUserId: req.fromUserId,
                      type: req.type,
                      accepted: true,
                    });
                    if (req.type === "request_lead") {
                      setFollowUserId(req.fromUserId);
                    } else if (req.type === "meet_invite") {
                      walkCounterRef.current += 1;
                      setWalkToTarget({ x: 7, y: 4, seq: walkCounterRef.current });
                    } else {
                      walkCounterRef.current += 1;
                      setWalkToTarget({
                        x: Math.round(req.fromX),
                        y: Math.round(req.fromY),
                        seq: walkCounterRef.current,
                      });
                    }
                    setSocialRequests((prev) => prev.filter((r) => r.id !== req.id));
                  }}
                  className="rounded-lg bg-[#20A46B] px-2.5 py-1 font-semibold text-white"
                >
                  {req.type === "wave" ? "Datangi" : "Terima"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    socketRef.current?.emit("social:respond", {
                      requestId: req.id,
                      targetUserId: req.fromUserId,
                      type: req.type,
                      accepted: false,
                    });
                    setSocialRequests((prev) => prev.filter((r) => r.id !== req.id));
                  }}
                  className="rounded-lg bg-[#F1F3F5] px-2 py-1 text-[#527063] hover:text-[#20262E]"
                >
                  Tutup
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Banner Peringatan */}
        {banner && (
          <div
            role="alert"
            className="absolute top-14 left-1/2 z-20 -translate-x-1/2 rounded-xl border border-[#E7E9ED] bg-[#fbfaf6] px-4 py-2 text-xs font-medium text-[#20262E] shadow-md"
          >
            {banner}
          </div>
        )}

        {/* Contextual "Tekan X" Interaction Prompt & Seated Status Pill */}
        {(nearbyObject || seatedSeat) ? (
          <div className="pointer-events-auto absolute bottom-20 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
            {seatedSeat ? (
              <div className="flex items-center gap-2 rounded-full border border-[#E7E9ED] bg-[#fbfaf6] px-3.5 py-1.5 text-xs text-[#20262E] shadow-md">
                <span className="h-2 w-2 rounded-full bg-[#20A46B]" />
                <span className="font-medium">Duduk di {seatedSeat.label}</span>
                <button
                  type="button"
                  onClick={() => {
                    walkCounterRef.current += 1;
                    setWalkToTarget({
                      x: seatedSeat.x,
                      y: Math.min((roomData?.size.h ?? 24) - 2, seatedSeat.y + 1),
                      seq: walkCounterRef.current,
                    });
                  }}
                  className="rounded-full bg-[#F1F3F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#27624F] hover:bg-[#E7E9ED]"
                >
                  Berdiri
                </button>
              </div>
            ) : null}

            {nearbyObject ? (
              <button
                type="button"
                onClick={() => handleInteract(nearbyObject.type, nearbyObject.id)}
                className="flex items-center gap-2 rounded-full border border-[#E7E9ED] bg-[#fbfaf6] px-4 py-1.5 text-xs font-semibold text-[#20262E] shadow-md transition-colors duration-150 hover:bg-[#F1F3F5]"
              >
                <kbd className="rounded bg-[#27624F] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  X
                </kbd>
                <span>Buka {nearbyObject.label}</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Quick `/` Proximity Chat Input */}
        {quickChatOpen && (
          <form
            onSubmit={handleSendQuickProximityChat}
            className={styles.popover + " left-1/2 flex w-96 -translate-x-1/2 items-center gap-2 p-2"}
          >
            <span className="pl-2 text-xs font-bold text-[#20A46B]">/</span>
            <input
              autoFocus
              value={quickChatInput}
              onChange={(e) => setQuickChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setQuickChatOpen(false);
              }}
              placeholder="Chat sekitar (muncul di atas avatar)..."
              className="min-w-0 flex-1 bg-transparent text-xs text-[#20262E] placeholder-[#68796E] focus-visible:outline-2 focus-visible:outline-[#27624F]"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#27624F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#194937]"
            >
              Kirim
            </button>
          </form>
        )}

        {/* Emote Bar Popover */}
        {showEmotes && (
          <div className={styles.popover + " left-1/2 flex -translate-x-1/2 flex-wrap items-center gap-1 p-2"}>
            {emoteList.map((opt, idx) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  triggerEmote(opt.key);
                  setShowEmotes(false);
                }}
                className="flex flex-col items-center rounded-xl px-2 py-1 transition-colors duration-150 hover:bg-[#F1F3F5]"
              >
                <span className="text-lg">{opt.icon}</span>
                <span className="text-[9px] text-[#527063] tabular-nums">[{idx + 1}]</span>
              </button>
            ))}
            <div className="mx-1 h-7 w-px bg-[#E7E9ED]" />
            <button
              type="button"
              onClick={() => {
                setDancing((d) => {
                  const next = !d;
                  socketRef.current?.emit("player:state", { dancing: next });
                  return next;
                });
              }}
              className={`rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
                dancing ? "bg-[#27624F] text-white" : "hover:bg-[#F1F3F5]"
              }`}
              title="Dance (Z)"
            >
              💃 Dance
            </button>
            <button
              type="button"
              onClick={() => socketRef.current?.emit("player:confetti")}
              className="rounded-xl px-2.5 py-1.5 text-xs font-medium hover:bg-[#F1F3F5]"
              title="Confetti (F)"
            >
              🎉 Confetti
            </button>
          </div>
        )}

        {/* Status & Profile Popover */}
        {showStatusMenu && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={styles.popover + " " + styles.statusPopover + " w-60 p-2.5 text-xs"}
          >
            <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#527063]">
              Status Kehadiran
            </p>
            <div className="space-y-0.5">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    handleStatusChange(opt.value);
                    setShowStatusMenu(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left transition-colors duration-150 ${
                    status === opt.value
                      ? "bg-[#27624F]/10 font-semibold text-[#27624F]"
                      : "hover:bg-[#F1F3F5]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${opt.dot}`} />
                    {opt.label}
                  </span>
                  {status === opt.value && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
            <div className="mt-2 space-y-0.5 border-t border-[#E7E9ED] pt-2">
              <button
                type="button"
                onClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  setShowStatusMenu(false);
                  setSelfProfileCard({ x: rect.left + rect.width / 2, y: rect.top });
                }}
                className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left text-[#20262E] hover:bg-[#F1F3F5] focus-visible:outline-2 focus-visible:outline-[#27624F]"
              >
                Ringkasan profil
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowStatusMenu(false);
                  setActiveModal("profile");
                }}
                className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left text-[#20262E] hover:bg-[#F1F3F5]"
              >
                Edit Profil &amp; Status Kustom
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowStatusMenu(false);
                  setActiveModal("avatar");
                }}
                className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left text-[#20262E] hover:bg-[#F1F3F5]"
              >
                Edit Avatar &amp; Skin 16×16
              </button>
            </div>
          </div>
        )}

        {/* More Menu Popover */}
        {showMoreMenu && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={styles.popover + " " + styles.morePopover + " w-64 p-2.5 text-xs"}
          >
            <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#527063]">
              Opsi Ruang &amp; Utilitas
            </p>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => setQuietMode((q) => !q)}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 hover:bg-[#F1F3F5]"
              >
                <span className="flex items-center gap-2">
                  <Volume2 className="h-3.5 w-3.5 text-[#27624F]" />
                  Quiet Mode (1 tile)
                </span>
                <span className="text-[10px] text-[#527063]">{quietMode ? "Aktif" : "Mati"}</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoListen((a) => !a)}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 hover:bg-[#F1F3F5]"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-[#20A46B]" />
                  Auto-listen Percakapan
                </span>
                <span className="text-[10px] text-[#527063]">{autoListen ? "Aktif" : "Chime"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setGhostMode((g) => {
                    const next = !g;
                    socketRef.current?.emit("player:state", { ghostMode: next });
                    return next;
                  });
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 hover:bg-[#F1F3F5]"
              >
                <span className="flex items-center gap-2">
                  <Ghost className="h-3.5 w-3.5 text-[#527063]" />
                  Ghost Mode (Ctrl+G)
                </span>
                <span className="text-[10px] text-[#527063]">{ghostMode ? "Aktif" : "Mati"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setGoKart((k) => {
                    const next = !k;
                    socketRef.current?.emit("player:state", { goKart: next });
                    return next;
                  });
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 hover:bg-[#F1F3F5]"
              >
                <span className="flex items-center gap-2">
                  <Compass className="h-3.5 w-3.5 text-amber-500" />
                  Go-kart (Shift)
                </span>
                <span className="text-[10px] text-[#527063]">{goKart ? "Aktif" : "Mati"}</span>
              </button>

              <div className="my-1.5 h-px bg-[#E7E9ED]" />

              <button
                type="button"
                onClick={() => setSmartStatusEnabled((s) => !s)}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 hover:bg-[#F1F3F5]"
              >
                <span className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-[#27624F]" />
                  Smart Status (Kalender)
                </span>
                <span className="text-[10px] text-[#527063]">
                  {smartStatusEnabled ? "Aktif" : "Mati"}
                </span>
              </button>

              {user.role === "ADMIN" && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      void updateOfficeSettings({
                        teamAreaAllHear: !officeSettings.teamAreaAllHear,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 hover:bg-[#F1F3F5]"
                  >
                    <span className="flex items-center gap-2">
                      <Users className="h-3.5 w-3.5 text-[#20A46B]" />
                      Area Tim Saling Mendengar
                    </span>
                    <span className="text-[10px] text-[#527063]">
                      {officeSettings.teamAreaAllHear ? "Aktif" : "Mati"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void updateOfficeSettings({
                        autoLockDesks: !officeSettings.autoLockDesks,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 hover:bg-[#F1F3F5]"
                  >
                    <span className="flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5 text-amber-500" />
                      Kunci Otomatis Meja
                    </span>
                    <span className="text-[10px] text-[#527063]">
                      {officeSettings.autoLockDesks ? "Aktif" : "Mati"}
                    </span>
                  </button>

                  <div className="flex items-center justify-between px-2.5 py-1">
                    <span className="flex items-center gap-2 text-[#527063]">
                      <Shield className="h-3.5 w-3.5" />
                      Akses Tamu
                    </span>
                    <select
                      aria-label="Kebijakan akses tamu"
                      value={officeSettings.guestPolicy}
                      onChange={(e) =>
                        void updateOfficeSettings({
                          guestPolicy: e.target.value as "REQUEST" | "LINK_ONLY" | "CLOSED",
                        })
                      }
                      className="rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] px-2 py-1 text-[11px] text-[#20262E] focus:outline-none"
                    >
                      <option value="REQUEST">Minta Izin</option>
                      <option value="LINK_ONLY">Tautan Rapat</option>
                      <option value="CLOSED">Ditutup</option>
                    </select>
                  </div>
                </>
              )}

              <div className="my-1.5 h-px bg-[#E7E9ED]" />

              <div className="flex items-center justify-between px-2.5 py-1">
                <span className="flex items-center gap-2 text-[#527063]">
                  <Eye className="h-3.5 w-3.5" />
                  Tampilan
                </span>
                <select
                  aria-label="Mode tampilan"
                  value={viewMode}
                  onChange={(e) => setViewMode(e.target.value as ViewMode)}
                  className="rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] px-2 py-1 text-[11px] text-[#20262E] focus:outline-none"
                >
                  <option value="auto">Auto</option>
                  <option value="immersive">Immersive</option>
                  <option value="simplified">Simplified</option>
                </select>
              </div>

              <div className="flex items-center justify-between px-2.5 py-1">
                <span className="flex items-center gap-2 text-[#527063]">
                  <Music className="h-3.5 w-3.5" />
                  Musik
                </span>
                <select
                  aria-label="Musik latar"
                  value={bgMusic}
                  onChange={(e) => {
                    const track = e.target.value as BackgroundMusicTrack;
                    setBgMusic(track);
                    socketRef.current?.emit("music:set", { track });
                  }}
                  className="rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] px-2 py-1 text-[11px] text-[#20262E] focus:outline-none"
                >
                  <option value="none">Mati</option>
                  <option value="soft_ambience">Soft Ambience</option>
                  <option value="lofi_chill">Lofi Chill</option>
                  <option value="simple_energy">Simple Energy</option>
                </select>
              </div>

              <div className="my-1.5 h-px bg-[#E7E9ED]" />

              <button
                type="button"
                onClick={() => {
                  setPhotoSeq((s) => s + 1);
                  setShowMoreMenu(false);
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-[#F1F3F5]"
              >
                <Camera className="h-3.5 w-3.5 text-[#527063]" />
                Photo Mode (Unduh PNG)
              </button>

              <button
                type="button"
                onClick={() => {
                  setMiniMode(true);
                  setShowMoreMenu(false);
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-[#F1F3F5]"
              >
                <Minimize2 className="h-3.5 w-3.5 text-[#527063]" />
                Mini Mode (Ctrl+M)
              </button>

              <button
                type="button"
                onClick={() => {
                  setRoomId("lobby");
                  setSnapToSelfSeq((s) => s + 1);
                  setFollowUserId(null);
                  setShowMoreMenu(false);
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-[#F1F3F5]"
              >
                <Home className="h-3.5 w-3.5 text-[#527063]" />
                Kembali ke Lobby
              </button>
            </div>
          </div>
        )}

        <footer
          aria-label="Kontrol komunikasi kantor"
          onClick={(event) => event.stopPropagation()}
          className={styles.dock}
        >
          <button
            ref={selfProfileTriggerRef}
            type="button"
            onClick={() => {
              setShowStatusMenu((visible) => !visible);
              setShowMoreMenu(false);
            }}
            aria-label={`${user.displayName} · ${activeStatusLabel}`}
            aria-expanded={showStatusMenu}
            title="Ubah status dan profil"
            className={styles.dockAction}
          >
            <div className="relative shrink-0">
              <MiniAvatar avatar={avatar} size={25} />
              <span aria-hidden="true" className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#fbfaf6] ${STATUS_DOT[status]}`} />
            </div>
            <span className="hidden min-w-0 text-left text-[11px] font-semibold leading-none sm:block">
              <span className="block max-w-28 truncate">{user.displayName}</span>
              <span className="mt-1 block text-[10px] font-medium text-[#527063]">{activeStatusLabel}</span>
            </span>
            <ChevronUp aria-hidden="true" className="hidden h-3.5 w-3.5 text-[#527063] sm:block" />
          </button>

          <div className={styles.mediaGroup} role="group" aria-label="Mikrofon dan kamera">
            <button
              type="button"
              onClick={() => void handleToggleMedia("mic")}
              aria-label={micOn ? "Bisukan mikrofon" : "Nyalakan mikrofon"}
              aria-pressed={micOn}
              title={micOn ? "Bisukan mikrofon" : "Nyalakan mikrofon"}
              data-muted={!micOn ? "" : undefined}
              className={styles.dockAction}
            >
              {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              <span className="hidden text-xs font-semibold lg:inline">Mikrofon</span>
            </button>
            <button
              type="button"
              onClick={() => void handleToggleMedia("cam")}
              aria-label={camOn ? "Matikan kamera" : "Nyalakan kamera"}
              aria-pressed={camOn}
              title={camOn ? "Matikan kamera" : "Nyalakan kamera"}
              className={styles.dockAction}
            >
              {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
              <span className="hidden text-xs font-semibold lg:inline">Kamera</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setHandRaised((raised) => {
                const next = !raised;
                socketRef.current?.emit("player:state", { handRaised: next });
                return next;
              });
            }}
            aria-label="Angkat tangan"
            aria-pressed={handRaised}
            title="Angkat tangan"
            className={styles.dockAction}
          >
            <Hand className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowEmotes((visible) => !visible)}
            aria-label="Ekspresi avatar"
            aria-expanded={showEmotes}
            title="Ekspresi avatar"
            className={styles.dockAction}
          >
            <Smile className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setQuickChatOpen((visible) => !visible)}
            aria-label="Obrolan sekitar"
            aria-expanded={quickChatOpen}
            title="Obrolan sekitar (/)"
            className={styles.dockAction}
          >
            <MessageSquare className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowMoreMenu((visible) => !visible);
              setShowStatusMenu(false);
            }}
            aria-expanded={showMoreMenu}
            aria-label="Opsi lainnya"
            title="Opsi lainnya"
            className={styles.dockAction}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
          <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-[#e0e4d9]" />
          <Link
            href="/"
            title="Kembali ke peluncur ruang"
            aria-label="Kembali ke peluncur ruang"
            className={`${styles.dockAction} text-[#9c443d]`}
          >
            <LogOut className="h-4 w-4" />
          </Link>
        </footer>

        {smartSuggestion && (
          <button
            type="button"
            onClick={() => {
              handleStatusChange("in_focus");
              setSmartSuggestion(null);
            }}
            className={`${styles.utilityAction} absolute bottom-18 left-3 z-20 bg-[#fbfaf6] text-[11px] font-semibold text-[#27624f]`}
            title="Status pintar dari kalender"
          >
            {smartSuggestion}
          </button>
        )}

        <div className={styles.mapControls} role="group" aria-label="Kontrol denah">
          <button
            type="button"
            onClick={() => setShowMinimap((visible) => !visible)}
            aria-label="Peta mini"
            aria-pressed={showMinimap}
            title="Peta mini"
            className={styles.utilityAction}
          >
            <MapIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={focusOnSelf}
            aria-label="Fokus ke lokasi saya"
            title="Fokus ke lokasi saya"
            className={styles.utilityAction}
          >
            <Crosshair className="h-4 w-4" />
          </button>
          <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-[#e0e4d9]" />
          <button
            type="button"
            aria-label="Perkecil denah"
            title="Perkecil denah"
            disabled={zoom <= MIN_OFFICE_ZOOM}
            onClick={() => changeZoom(-0.15)}
            className={styles.utilityAction}
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={`Muat seluruh denah, skala ${Math.round(zoom * 100)} persen`}
            aria-pressed={mapOverview === true}
            title="Muat seluruh denah"
            disabled={!roomData}
            onClick={() => setMapOverview(true)}
            className={`${styles.utilityAction} text-[11px] font-semibold tabular-nums`}
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{Math.round(zoom * 100)}%</span>
          </button>
          <button
            type="button"
            aria-label="Perbesar denah"
            title="Perbesar denah"
            disabled={zoom >= MAX_OFFICE_ZOOM}
            onClick={() => changeZoom(0.15)}
            className={styles.utilityAction}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {showMinimap && roomData && (
          <div className={styles.mapPosition}>
            <OfficeMinimap
              roomData={roomData}
              players={players}
              selfUserId={user.id}
              proximityRadius={quietMode ? 1 : 5}
              nearbyUserIds={nearbyPlayers.map((player) => player.userId)}
              onClose={() => setShowMinimap(false)}
            />
          </div>
        )}

        {followUserId && (
          <div className="pointer-events-auto absolute bottom-20 left-4 z-20 flex items-center gap-2 rounded-xl border border-[#E7E9ED] bg-[#fbfaf6] px-3 py-1.5 text-xs font-semibold text-[#20262E] shadow-md">
            <span>Sedang mengikuti rekan</span>
            <button
              type="button"
              onClick={() => setFollowUserId(null)}
              className="rounded-lg bg-[#27624F] px-2 py-0.5 text-[10px] text-white"
            >
              Berhenti
            </button>
          </div>
        )}
      </main>
      </div>

      {selfProfileCard && (
        <dialog
          ref={selfProfileDialogRef}
          aria-labelledby="self-profile-title"
          onClose={() => {
            setSelfProfileCard(null);
            selfProfileTriggerRef.current?.focus();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
          style={{
            left: `clamp(8px, ${selfProfileCard.x - 140}px, calc(100vw - min(20rem, 100vw - 16px) - 8px))`,
            top: `clamp(8px, ${selfProfileCard.y + 12}px, max(8px, calc(100dvh - 17rem)))`,
          }}
          className="fixed m-0 max-h-[calc(100dvh-1rem)] w-[min(20rem,calc(100vw-1rem))] max-w-none overflow-auto rounded-xl border border-[#E7E9ED] bg-white text-[#20262E] shadow-xl backdrop:bg-slate-950/15"
        >
          <div className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <MiniAvatar avatar={avatar} size={42} />
                <div className="min-w-0">
                  <h2 id="self-profile-title" className="break-words text-sm font-semibold">
                    {user.displayName}
                  </h2>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-[#475569]">
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${STATUS_DOT[status]}`} />
                      {activeStatusLabel}
                    </span>
                    <span>
                      {new Intl.DateTimeFormat("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date())} waktu lokal
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => selfProfileDialogRef.current?.close()}
                aria-label="Tutup kartu profil"
                className="rounded-lg p-1 text-[#475569] hover:bg-[#F1F3F5] focus-visible:outline-2 focus-visible:outline-[#27624F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E7E9ED] pt-3">
              <button
                type="button"
                onClick={() => {
                  selfProfileDialogRef.current?.close();
                  setActiveModal("profile");
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#27624F] px-3 text-xs font-semibold text-white hover:bg-[#194937] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#27624F]"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Edit profil
              </button>
              <button
                type="button"
                onClick={() => {
                  selfProfileDialogRef.current?.close();
                  setActiveModal("desk");
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E7E9ED] px-2 text-xs font-medium hover:bg-[#F1F3F5] focus-visible:outline-2 focus-visible:outline-[#27624F]"
              >
                <Sprout className="h-3.5 w-3.5" />
                Meja saya
              </button>
              <button
                type="button"
                onClick={() => {
                  selfProfileDialogRef.current?.close();
                  setShowStatusMenu(true);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E7E9ED] px-2 text-xs font-medium hover:bg-[#F1F3F5] focus-visible:outline-2 focus-visible:outline-[#27624F]"
              >
                Status
              </button>
              <button
                type="button"
                onClick={() => {
                  selfProfileDialogRef.current?.close();
                  setActiveModal("calendar");
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#475569] hover:bg-[#F1F3F5] focus-visible:outline-2 focus-visible:outline-[#27624F]"
              >
                <Calendar className="h-3.5 w-3.5" />
                Kalender dan integrasi
              </button>
            </div>
          </div>
        </dialog>
      )}

      {/* Right-click Avatar Context Menu */}
      {contextMenu && (
        <div
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="fixed z-50 w-52 rounded-2xl border border-[#E7E9ED] bg-white p-1.5 text-xs text-[#20262E] shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="border-b border-[#E7E9ED] px-2.5 py-1.5 font-semibold text-[#27624F]">
            {contextMenu.player.displayName}
          </div>
          <button
            type="button"
            onClick={() => {
              setFollowUserId(contextMenu.player.userId);
              setContextMenu(null);
            }}
            className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-[#F1F3F5]"
          >
            Ikuti (Follow)
          </button>
          <button
            type="button"
            onClick={() => {
              walkCounterRef.current += 1;
              setWalkToTarget({
                x: Math.round(contextMenu.player.x),
                y: Math.round(contextMenu.player.y),
                seq: walkCounterRef.current,
              });
              setMicOn(true);
              setContextMenu(null);
            }}
            className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-[#F1F3F5]"
          >
            Go To (Dekati &amp; Unmute)
          </button>
          <button
            type="button"
            onClick={() => sendSocialRequest(contextMenu.player.userId, "wave")}
            className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-[#F1F3F5]"
          >
            Wave (Sapa)
          </button>
          <button
            type="button"
            onClick={() => sendSocialRequest(contextMenu.player.userId, "meet_invite")}
            className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-[#F1F3F5]"
          >
            Meet (Ajak Rapat Instan)
          </button>
          <button
            type="button"
            onClick={() =>
              sendSocialRequest(
                contextMenu.player.userId,
                currentZoneId ? "request_join" : "request_lead",
              )
            }
            className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-[#F1F3F5]"
          >
            {currentZoneId ? "Request to join me" : "Request to lead"}
          </button>
          <button
            type="button"
            onClick={() => sendSocialRequest(contextMenu.player.userId, "invite_join")}
            className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-[#F1F3F5]"
          >
            Invite to join me
          </button>
          {(user.role === "ADMIN" || user.role === "MODERATOR") && (
            <button
              type="button"
              onClick={() => {
                const isSpot = spotlightUsers.includes(contextMenu.player.userId);
                socketRef.current?.emit("spotlight:toggle", {
                  targetUserId: contextMenu.player.userId,
                  active: !isSpot,
                });
                setContextMenu(null);
              }}
              className="block w-full rounded-lg px-2.5 py-1.5 text-left text-amber-600 hover:bg-[#F1F3F5]"
            >
              {spotlightUsers.includes(contextMenu.player.userId)
                ? "Hapus Spotlight"
                : "Sorot Spotlight"}
            </button>
          )}
        </div>
      )}

      {/* Search Command Palette */}
      {showSearch && (
        <CommandPalette
          players={players}
          rooms={rooms}
          roomData={roomData}
          selfUserId={user.id}
          onLocatePlayer={(p) => {
            locateCounterRef.current += 1;
            setLocateTarget({ x: p.x, y: p.y, seq: locateCounterRef.current });
          }}
          onWalkToZone={(x, y, name) => {
            walkCounterRef.current += 1;
            setWalkToTarget({ x, y, seq: walkCounterRef.current });
            setBanner(`Berjalan ke ${name}...`);
          }}
          onSwitchRoom={(slug) => {
            setChatMessages([]);
            setRoomId(slug);
          }}
          onClose={() => setShowSearch(false)}
        />
      )}

      {/* Modals */}
      {activeModal === "avatar" && (
        <AvatarModal
          initialAvatar={avatar}
          onClose={() => setActiveModal(null)}
          onSaved={(saved) => {
            setAvatar(saved);
            socketRef.current?.emit("player:avatar:refresh");
          }}
        />
      )}

      {activeModal === "quests" && (
        <QuestsModal
          onClose={() => setActiveModal(null)}
          onCoinsUpdated={() => void refreshCoins()}
        />
      )}

      {activeModal === "quiz" && (
        <QuizModal
          onClose={() => setActiveModal(null)}
          onCoinsUpdated={() => void refreshCoins()}
        />
      )}

      {activeModal === "leaderboard" && (
        <LeaderboardModal onClose={() => setActiveModal(null)} />
      )}

      {activeModal === "shop" && (
        <ShopModal
          onClose={() => setActiveModal(null)}
          onPurchased={() => void refreshCoins()}
        />
      )}

      {(activeModal === "profile" ||
        activeModal === "desk" ||
        activeModal === "notes") && (
        <DeskProfileModal
          initialTab={activeModal}
          selfUserId={user.id}
          selfRole={user.role}
          roomId={activeRoomDbId}
          selectedDeskId={selectedDeskId}
          availableDeskIds={availableDeskIds}
          theme={theme}
          onThemeChange={setTheme}
          onProfileSaved={(prof) => {
            if (prof.appStatus) setAppStatus(prof.appStatus);
            if (prof.spotifyTrack !== undefined) setSpotifyTrack(prof.spotifyTrack);
            socketRef.current?.emit("player:status", {
              status,
              customStatusEmoji: prof.customStatusEmoji,
              customStatusText: prof.customStatusText,
              appStatus: prof.appStatus ?? appStatus,
              spotifyTrack: prof.spotifyTrack,
            });
          }}
          onDesksUpdated={() => void refreshDesks(activeRoomDbId, roomData)}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === "calendar" && (
        <CalendarIntegrationsModal
          rooms={rooms}
          spotifyTrack={spotifyTrack}
          onUpdateSpotify={(track) => {
            setSpotifyTrack(track);
            void fetch("/api/me/profile", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ spotifyTrack: track || null }),
            });
            socketRef.current?.emit("player:status", {
              status,
              spotifyTrack: track || null,
            });
          }}
          onTakeMeToRoom={(rId) => setRoomId(rId)}
          onClose={() => setActiveModal(null)}
        />
      )}

      {(activeModal === "whiteboard" ||
        activeModal === "board_game" ||
        activeModal === "info_board" ||
        activeModal === "custom_embed") && (
        <InteractiveObjectsModal
          kind={activeModal as InteractiveObjectKind}
          socket={socketRef.current}
          selfRole={user.role}
          initialCustomUrl={embedUrl}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
