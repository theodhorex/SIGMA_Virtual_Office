"use client";

import { useEffect, useRef } from "react";
import * as Phaser from "phaser";
import {
  TILE_SIZE,
  type AvatarConfigInput,
  type Direction,
  type EmoteKey,
  type PlayerSnapshot,
  type PlayerStatus,
  type RoomData,
  type ViewMode,
} from "@virtual-office/shared";
import { drawLayeredAvatarFrame } from "@/lib/avatar-sprites";
import { MAX_OFFICE_ZOOM, MIN_OFFICE_ZOOM } from "@/lib/office-camera";
import {
  drawDoorFrameTile,
  drawFloorTile,
  drawOfficeObject,
  drawSeatFrontOverlay,
  drawWallTile,
  getObjectSpriteSpec,
} from "@/lib/office-tiles";
import { playDoorSound, playSitSound } from "@/lib/sound-fx";

interface RemoteVisual {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  halo?: Phaser.GameObjects.Graphics;
  pillBg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  badgeText: Phaser.GameObjects.Text;
  targetX: number;
  targetY: number;
  direction: Direction;
  status: PlayerStatus;
  displayName: string;
  avatar: AvatarConfigInput;
}

export interface EmoteEvent {
  id: number;
  userId: string;
  emote: EmoteKey;
}

export interface ConfettiEvent {
  id: number;
  x: number;
  y: number;
}

export interface ProximityBubbleEvent {
  id: string;
  userId: string;
  text: string;
}

export interface DeskOverlayInfo {
  deskId: string;
  userId: string;
  displayName: string;
  color: string;
  hasUnreadNote: boolean;
}

export interface OfficeCanvasProps {
  roomId: string;
  roomData: RoomData;
  selfUserId: string;
  players: PlayerSnapshot[];
  zoom: number;
  viewMode: ViewMode;
  ghostMode: boolean;
  goKart: boolean;
  dancing: boolean;
  handRaised: boolean;
  latestEmote: EmoteEvent | null;
  latestConfetti: ConfettiEvent | null;
  latestBubble: ProximityBubbleEvent | null;
  serverCorrection: { x: number; y: number; seq: number } | null;
  walkToTarget: { x: number; y: number; seq: number } | null;
  locateTarget: { x: number; y: number; seq: number } | null;
  snapToSelfSeq: number;
  followUserId: string | null;
  photoSeq: number;
  deskOverlays: DeskOverlayInfo[];
  spotlightUsers: string[];
  lockedZones?: Array<{ zoneId: string; lockedBy: string; admitted: string[] }>;
  onMove: (
    x: number,
    y: number,
    direction: Direction,
    meta?: { goKart?: boolean; ghostMode?: boolean },
  ) => void;
  onInteract: (objectType: string, objectId: string) => void;
  onPortalEnter: (toRoomId: string) => void;
  onToggleGoKart: () => void;
  onToggleDance: () => void;
  onTriggerConfetti: () => void;
  onAvatarContextMenu: (player: PlayerSnapshot, clientX: number, clientY: number) => void;
  onSelfProfileClick?: (clientX: number, clientY: number) => void;
  initialLocationId?: string;
  onZoomChange: (nextZoom: number) => void;
  onNearbyObjectChange?: (obj: { id: string; type: string; label: string } | null) => void;
  onSeatedChange?: (seat: { id: string; type: string; label: string; x: number; y: number } | null) => void;
  onDoorKnock?: (zoneId: string, zoneName: string) => void;
  onDoorEvent?: (ev: { zoneId: string; zoneName: string; closed: boolean; reason: "enter" | "leave" | "locked" }) => void;
  onZoneCardSelect?: (zone: {
    id: string;
    name: string;
    category: string;
    description: string;
    targetX: number;
    targetY: number;
  }) => void;
}

const INTERACTIVE_TYPES = new Set([
  "quest_board",
  "quiz_machine",
  "leaderboard",
  "whiteboard",
  "board_game",
  "info_board",
  "custom_embed",
  "desk_dual",
  "desk_monitor",
  "desk_clean",
  "desk_reception",
  "coffee_bar",
  "water_cooler",
  "arcade_console",
  "pingpong",
  "aquarium",
]);

const SEAT_TYPES = new Set([
  "chair",
  "chair_red",
  "chair_green",
  "chair_blue",
  "lounge_chair_wood",
  "beanbag",
  "sofa_h",
  "sofa_orange",
  "sofa_blue",
]);
const DESK_TYPES = new Set([
  "desk_dual",
  "desk_monitor",
  "desk_clean",
  "desk_reception",
  "meeting_table",
  "round_table",
]);
const CONNECTABLE_FURNITURE = new Set([
  "desk_dual",
  "desk_monitor",
  "desk_clean",
  "desk_reception",
  "meeting_table",
  "sofa_h",
  "sofa_blue",
  "bookshelf",
]);

const EMOTE_ICON: Record<EmoteKey, string> = {
  wave: "👋",
  fire: "🔥",
  coffee: "☕",
  party: "🎉",
  idea: "💡",
  clap: "👏",
  heart: "❤️",
  thumbsup: "👍",
  laugh: "😂",
};

function getStatusIndicator(status: PlayerStatus): {
  symbol: string;
  color: string;
} {
  switch (status) {
    case "available":
      return { symbol: "●", color: "#22c55e" };
    case "busy":
      return { symbol: "■", color: "#ef4444" };
    case "in_focus":
      return { symbol: "◎", color: "#6366f1" };
    case "dnd":
      return { symbol: "⊘", color: "#dc2626" };
    case "away":
      return { symbol: "◐", color: "#f59e0b" };
    case "in_meeting":
      return { symbol: "◆", color: "#a855f7" };
  }
}

function getInteractiveLabel(type: string): string {
  if (type === "quest_board") return "Papan Misi";
  if (type === "quiz_machine") return "Mesin Kuis";
  if (type === "leaderboard") return "Peringkat";
  if (type === "whiteboard") return "Papan Tulis";
  if (type === "board_game") return "Board Game";
  if (type === "info_board") return "Papan Info";
  if (type === "custom_embed") return "Embed Web";
  if (type === "desk_dual" || type === "desk_monitor" || type === "desk_clean" || type === "desk_reception") return "Meja Kerja";
  if (type === "coffee_bar") return "Mesin Kopi";
  if (type === "water_cooler") return "Dispenser Air";
  if (type === "arcade_console") return "Mesin Arcade";
  if (type === "pingpong") return "Meja Pingpong";
  if (type === "aquarium") return "Akuarium";
  return "";
}

function getSeatLabel(type: string): string {
  if (type === "beanbag") return "Beanbag";
  if (type === "sofa_h" || type === "sofa_orange" || type === "sofa_blue") return "Sofa Lounge";
  if (type === "lounge_chair_wood") return "Kursi Taman";
  if (type === "chair_red" || type === "chair_green" || type === "chair_blue") return "Kursi Rapat";
  return "Kursi Kerja";
}

function getSeatFacingDirection(
  seat: RoomData["objects"][number],
  objects: RoomData["objects"],
): Direction {
  const adjDesk = objects.find(
    (d) =>
      DESK_TYPES.has(d.type) &&
      Math.abs(d.x - seat.x) + Math.abs(d.y - seat.y) === 1,
  );
  if (adjDesk) {
    if (adjDesk.y < seat.y) return "up";
    if (adjDesk.y > seat.y) return "down";
    if (adjDesk.x < seat.x) return "left";
    if (adjDesk.x > seat.x) return "right";
  }
  const rot = ((seat.rotation ?? 0) % 360 + 360) % 360;
  if (rot === 90) return "right";
  if (rot === 180) return "up";
  if (rot === 270) return "left";
  return "down";
}

function isTextInputFocused(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName.toUpperCase();
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    (el as HTMLElement).isContentEditable
  );
}

/**
 * BFS pathfinding pada grid tile agar klik ganda & Walk To menghindari dinding/meja.
 */
function findTilePath(
  roomData: RoomData,
  startTx: number,
  startTy: number,
  goalTx: number,
  goalTy: number,
  isBlockedExtra?: (tx: number, ty: number) => boolean,
): Array<{ x: number; y: number }> {
  const w = roomData.size.w;
  const h = roomData.size.h;
  const isWalkableTile = (tx: number, ty: number) => {
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return false;
    const idx = ty * w + tx;
    if ((roomData.tiles.wall[idx] ?? 0) !== 0) return false;
    if (roomData.effects?.impassable?.includes(idx)) return false;
    if (roomData.objects.some((o) => o.solid && o.x === tx && o.y === ty)) return false;
    if (isBlockedExtra?.(tx, ty)) return false;
    return true;
  };

  if (!isWalkableTile(goalTx, goalTy)) {
    // Cari tile terdekat yang bisa diinjak di sekitar goal
    const dirs: Array<[number, number]> = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ];
    let found = false;
    for (const [dx, dy] of dirs) {
      if (isWalkableTile(goalTx + dx, goalTy + dy)) {
        goalTx += dx;
        goalTy += dy;
        found = true;
        break;
      }
    }
    if (!found) return [];
  }

  const key = (x: number, y: number) => `${x},${y}`;
  const queue: Array<[number, number]> = [[startTx, startTy]];
  const parent = new Map<string, [number, number] | null>();
  parent.set(key(startTx, startTy), null);

  const dirs: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    if (cx === goalTx && cy === goalTy) {
      const path: Array<{ x: number; y: number }> = [];
      let cur: [number, number] | null = [goalTx, goalTy];
      while (cur) {
        path.push({
          x: cur[0] * TILE_SIZE + TILE_SIZE / 2,
          y: cur[1] * TILE_SIZE + TILE_SIZE / 2,
        });
        cur = parent.get(key(cur[0], cur[1])) ?? null;
      }
      path.reverse();
      return path.slice(1);
    }
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      const nk = key(nx, ny);
      if (!parent.has(nk) && isWalkableTile(nx, ny)) {
        parent.set(nk, [cx, cy]);
        queue.push([nx, ny]);
      }
    }
  }
  return [];
}

export function OfficeCanvas({
  roomId,
  roomData,
  selfUserId,
  players,
  zoom,
  viewMode,
  ghostMode,
  goKart,
  dancing,
  handRaised,
  latestEmote,
  latestConfetti,
  latestBubble,
  serverCorrection,
  walkToTarget,
  locateTarget,
  snapToSelfSeq,
  followUserId,
  photoSeq,
  deskOverlays,
  spotlightUsers,
  lockedZones = [],
  onMove,
  onInteract,
  onPortalEnter,
  onToggleGoKart,
  onToggleDance,
  onTriggerConfetti,
  onAvatarContextMenu,
  onSelfProfileClick,
  initialLocationId,
  onZoomChange,
  onNearbyObjectChange,
  onSeatedChange,
  onDoorKnock,
  onDoorEvent,
  onZoneCardSelect,
}: OfficeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const initialLocationRef = useRef(initialLocationId);
  const playersRef = useRef<PlayerSnapshot[]>(players);
  const zoomRef = useRef<number>(zoom);
  const viewModeRef = useRef<ViewMode>(viewMode);
  const ghostModeRef = useRef<boolean>(ghostMode);
  const goKartRef = useRef<boolean>(goKart);
  const dancingRef = useRef<boolean>(dancing);
  const handRaisedRef = useRef<boolean>(handRaised);
  const followUserIdRef = useRef<string | null>(followUserId);
  const spotlightUsersRef = useRef<string[]>(spotlightUsers);
  const deskOverlaysRef = useRef<DeskOverlayInfo[]>(deskOverlays);
  const lockedZonesRef = useRef<Array<{ zoneId: string; lockedBy: string; admitted: string[] }>>(lockedZones);

  const emoteQueueRef = useRef<EmoteEvent[]>([]);
  const lastEmoteIdRef = useRef<number>(0);
  const confettiQueueRef = useRef<ConfettiEvent[]>([]);
  const lastConfettiIdRef = useRef<number>(0);
  const bubbleQueueRef = useRef<ProximityBubbleEvent[]>([]);
  const lastBubbleIdRef = useRef<string>("");

  const correctionRef = useRef<{ x: number; y: number; seq: number } | null>(null);
  const lastCorrectionSeqRef = useRef<number>(0);
  const walkToRef = useRef<{ x: number; y: number; seq: number } | null>(null);
  const lastWalkToSeqRef = useRef<number>(0);
  const locateRef = useRef<{ x: number; y: number; seq: number } | null>(null);
  const lastLocateSeqRef = useRef<number>(0);
  const snapSelfRef = useRef<number>(snapToSelfSeq);
  const photoSeqRef = useRef<number>(photoSeq);

  const callbacksRef = useRef({
    onMove,
    onInteract,
    onPortalEnter,
    onToggleGoKart,
    onToggleDance,
    onTriggerConfetti,
    onAvatarContextMenu,
    onSelfProfileClick,
    onZoomChange,
    onNearbyObjectChange,
    onSeatedChange,
    onDoorKnock,
    onDoorEvent,
    onZoneCardSelect,
  });
  const lastNearbyObjIdRef = useRef<string | null>(null);
  const lastSeatedIdRef = useRef<string | null>(null);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    ghostModeRef.current = ghostMode;
  }, [ghostMode]);

  useEffect(() => {
    goKartRef.current = goKart;
  }, [goKart]);

  useEffect(() => {
    dancingRef.current = dancing;
  }, [dancing]);

  useEffect(() => {
    handRaisedRef.current = handRaised;
  }, [handRaised]);

  useEffect(() => {
    followUserIdRef.current = followUserId;
  }, [followUserId]);

  useEffect(() => {
    spotlightUsersRef.current = spotlightUsers;
  }, [spotlightUsers]);

  useEffect(() => {
    deskOverlaysRef.current = deskOverlays;
  }, [deskOverlays]);

  useEffect(() => {
    lockedZonesRef.current = lockedZones;
  }, [lockedZones]);

  useEffect(() => {
    if (latestEmote && latestEmote.id !== lastEmoteIdRef.current) {
      lastEmoteIdRef.current = latestEmote.id;
      emoteQueueRef.current.push(latestEmote);
    }
  }, [latestEmote]);

  useEffect(() => {
    if (latestConfetti && latestConfetti.id !== lastConfettiIdRef.current) {
      lastConfettiIdRef.current = latestConfetti.id;
      confettiQueueRef.current.push(latestConfetti);
    }
  }, [latestConfetti]);

  useEffect(() => {
    if (latestBubble && latestBubble.id !== lastBubbleIdRef.current) {
      lastBubbleIdRef.current = latestBubble.id;
      bubbleQueueRef.current.push(latestBubble);
    }
  }, [latestBubble]);

  useEffect(() => {
    if (serverCorrection && serverCorrection.seq !== lastCorrectionSeqRef.current) {
      lastCorrectionSeqRef.current = serverCorrection.seq;
      correctionRef.current = serverCorrection;
    }
  }, [serverCorrection]);

  useEffect(() => {
    if (walkToTarget && walkToTarget.seq !== lastWalkToSeqRef.current) {
      lastWalkToSeqRef.current = walkToTarget.seq;
      walkToRef.current = walkToTarget;
    }
  }, [walkToTarget]);

  useEffect(() => {
    if (locateTarget && locateTarget.seq !== lastLocateSeqRef.current) {
      lastLocateSeqRef.current = locateTarget.seq;
      locateRef.current = locateTarget;
    }
  }, [locateTarget]);

  useEffect(() => {
    snapSelfRef.current = snapToSelfSeq;
  }, [snapToSelfSeq]);

  useEffect(() => {
    photoSeqRef.current = photoSeq;
  }, [photoSeq]);

  useEffect(() => {
    callbacksRef.current = {
      onMove,
      onInteract,
      onPortalEnter,
      onToggleGoKart,
      onToggleDance,
      onTriggerConfetti,
      onAvatarContextMenu,
      onSelfProfileClick,
      onZoomChange,
      onNearbyObjectChange,
      onSeatedChange,
      onDoorKnock,
      onDoorEvent,
      onZoneCardSelect,
    };
  }, [
    onMove,
    onInteract,
    onPortalEnter,
    onToggleGoKart,
    onToggleDance,
    onTriggerConfetti,
    onAvatarContextMenu,
    onSelfProfileClick,
    onZoomChange,
    onNearbyObjectChange,
    onSeatedChange,
    onDoorKnock,
    onDoorEvent,
    onZoneCardSelect,
  ]);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    let game: Phaser.Game | null = null;
    const visuals = new Map<string, RemoteVisual>();
    function getObjectCard(object: RoomData["objects"][number]) {
      const { x, y, type } = object;
      const zone = roomData.zones.find((z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h);
      const isSeat = SEAT_TYPES.has(type);
      const name = zone?.name ?? object.label ?? (isSeat ? getSeatLabel(type) : type.replaceAll("_", " "));
      const category = isSeat
        ? type.startsWith("sofa") || type === "beanbag"
          ? "Coworking Area"
          : zone?.type === "meeting_room" ? "Meeting Room" : "Seating & Lounge"
        : zone ? "Workspace Area" : "Office Element";
      return {
        id: `object:${object.id}`,
        name,
        category,
        description: isSeat
          ? `Menuju ke ${name} untuk duduk dan berkolaborasi.`
          : `Menuju ke ${name} di area kantor.`,
        targetX: x,
        targetY: isSeat ? y : Math.min(roomData.size.h - 1, y + 1),
      };
    }
    const spawnTile = roomData.spawns[0] ?? { x: 2, y: 2 };
    let selfPos = {
      x: spawnTile.x * TILE_SIZE + TILE_SIZE / 2,
      y: spawnTile.y * TILE_SIZE + TILE_SIZE / 2,
      direction: "down" as Direction,
    };

    interface PrivateDoorState {
      zoneId: string;
      zoneName: string;
      zone: { x: number; y: number; w: number; h: number };
      tiles: Array<{ x: number; y: number }>;
      orientation: "horizontal" | "vertical";
      openProgress: number;
      isClosed: boolean;
      isLocked: boolean;
      selfWasInside: boolean;
      leaves: Array<{
        gfx: Phaser.GameObjects.Graphics;
        baseX: number;
        baseY: number;
        slideDir: -1 | 1;
      }>;
      lockBadge?: Phaser.GameObjects.Text;
    }

    function detectPrivateDoors(): PrivateDoorState[] {
      const rw = roomData.size.w;
      const rh = roomData.size.h;
      const wallAt = (tx: number, ty: number) =>
        tx < 0 || ty < 0 || tx >= rw || ty >= rh
          ? 1
          : (roomData.tiles.wall[ty * rw + tx] ?? 0);
      const floorAt = (tx: number, ty: number) =>
        tx < 0 || ty < 0 || tx >= rw || ty >= rh
          ? 0
          : (roomData.tiles.floor[ty * rw + tx] ?? 1);

      const doors: PrivateDoorState[] = [];
      for (const z of roomData.zones) {
        if (z.type !== "private") continue;
        const horizTiles: Array<{ x: number; y: number }> = [];
        const vertTiles: Array<{ x: number; y: number }> = [];

        const minX = Math.max(0, z.x - 1);
        const maxX = Math.min(rw - 1, z.x + z.w);
        const minY = Math.max(0, z.y - 1);
        const maxY = Math.min(rh - 1, z.y + z.h);

        for (let ty = minY; ty <= maxY; ty++) {
          for (let tx = minX; tx <= maxX; tx++) {
            if (wallAt(tx, ty) !== 0 || floorAt(tx, ty) === 2) continue;

            const onHorizBoundary =
              (ty === z.y - 1 || ty === z.y + z.h || ty === z.y || ty === z.y + z.h - 1) &&
              tx >= z.x &&
              tx < z.x + z.w;
            const onVertBoundary =
              (tx === z.x - 1 || tx === z.x + z.w || tx === z.x || tx === z.x + z.w - 1) &&
              ty >= z.y &&
              ty < z.y + z.h;

            const isHorizDoorTile =
              onHorizBoundary &&
              wallAt(tx, ty - 1) === 0 &&
              wallAt(tx, ty + 1) === 0 &&
              ((wallAt(tx - 1, ty) > 0 && wallAt(tx + 1, ty) > 0) ||
                (wallAt(tx - 1, ty) > 0 && wallAt(tx + 1, ty) === 0 && wallAt(tx + 2, ty) > 0) ||
                (wallAt(tx + 1, ty) > 0 && wallAt(tx - 1, ty) === 0 && wallAt(tx - 2, ty) > 0));

            const isVertDoorTile =
              onVertBoundary &&
              wallAt(tx - 1, ty) === 0 &&
              wallAt(tx + 1, ty) === 0 &&
              ((wallAt(tx, ty - 1) > 0 && wallAt(tx, ty + 1) > 0) ||
                (wallAt(tx, ty - 1) > 0 && wallAt(tx, ty + 1) === 0 && wallAt(tx, ty + 2) > 0) ||
                (wallAt(tx, ty + 1) > 0 && wallAt(tx, ty - 1) === 0 && wallAt(tx, ty - 2) > 0));

            if (isHorizDoorTile) {
              horizTiles.push({ x: tx, y: ty });
            } else if (isVertDoorTile) {
              vertTiles.push({ x: tx, y: ty });
            }
          }
        }

        if (horizTiles.length > 0) {
          doors.push({
            zoneId: z.id,
            zoneName: z.name ?? z.id,
            zone: { x: z.x, y: z.y, w: z.w, h: z.h },
            tiles: horizTiles,
            orientation: "horizontal",
            openProgress: 1,
            isClosed: false,
            isLocked: false,
            selfWasInside: false,
            leaves: [],
          });
        } else if (vertTiles.length > 0) {
          doors.push({
            zoneId: z.id,
            zoneName: z.name ?? z.id,
            zone: { x: z.x, y: z.y, w: z.w, h: z.h },
            tiles: vertTiles,
            orientation: "vertical",
            openProgress: 1,
            isClosed: false,
            isLocked: false,
            selfWasInside: false,
            leaves: [],
          });
        }
      }
      return doors;
    }

    const privateDoors = detectPrivateDoors();

    function isPlayerInsideZone(
      px: number,
      py: number,
      zone: { x: number; y: number; w: number; h: number },
      doorTiles: Array<{ x: number; y: number }>,
    ): boolean {
      const rtx = Math.round(px);
      const rty = Math.round(py);
      if (doorTiles.some((dt) => dt.x === rtx && dt.y === rty)) return false;
      return (
        px >= zone.x - 0.15 &&
        px <= zone.x + zone.w - 0.85 &&
        py >= zone.y - 0.15 &&
        py <= zone.y + zone.h - 0.85
      );
    }

    function isDoorTileBlocked(tx: number, ty: number): boolean {
      const selfTileX = (selfPos.x - TILE_SIZE / 2) / TILE_SIZE;
      const selfTileY = (selfPos.y - TILE_SIZE / 2) / TILE_SIZE;
      for (const door of privateDoors) {
        if (!door.tiles.some((dt) => dt.x === tx && dt.y === ty)) continue;
        const lockInfo = lockedZonesRef.current.find((l) => l.zoneId === door.zoneId);
        if (!lockInfo) continue;
        const admitted = lockInfo.admitted.includes(selfUserId);
        const inside = isPlayerInsideZone(selfTileX, selfTileY, door.zone, door.tiles);
        if (!admitted && !inside) {
          return true;
        }
      }
      return false;
    }

    const existingSelf = playersRef.current.find(
      (p) => p.userId === selfUserId && p.roomId === roomId,
    );
    if (existingSelf) {
      const candidateX = existingSelf.x * TILE_SIZE + TILE_SIZE / 2;
      const candidateY = existingSelf.y * TILE_SIZE + TILE_SIZE / 2;
      if (isPixelWalkable(candidateX, candidateY)) {
        selfPos = {
          x: candidateX,
          y: candidateY,
          direction: existingSelf.direction,
        };
      }
    }

    function ensureAvatarTexture(
      scene: Phaser.Scene,
      avatar: AvatarConfigInput,
      direction: Direction,
      walkFrame: number,
      seated = false,
    ): string {
      const skinSig = avatar.customSkin ? `cs${avatar.customSkin.length}:${avatar.customSkin.slice(0, 12)}` : "std";
      const textureKey = `av:${direction}:${walkFrame}:${seated ? 1 : 0}:${avatar.body}:${avatar.hair}:${avatar.top}:${avatar.bottom}:${avatar.accessory}:${skinSig}`;
      if (!scene.textures.exists(textureKey)) {
        const canvasTex = scene.textures.createCanvas(
          textureKey,
          TILE_SIZE,
          TILE_SIZE,
        );
        if (canvasTex) {
          const ctx = canvasTex.getContext();
          ctx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
          drawLayeredAvatarFrame(ctx, avatar, direction, walkFrame, 0, 0, seated);
          canvasTex.refresh();
        }
      }
      return textureKey;
    }

    function ensureSeatFrontTexture(
      scene: Phaser.Scene,
      seatType: string,
      direction: Direction,
    ): string {
      const textureKey = `seat-front-hd2:${seatType}:${direction}`;
      if (!scene.textures.exists(textureKey)) {
        const HD = 2;
        const canvasTex = scene.textures.createCanvas(
          textureKey,
          TILE_SIZE * HD,
          TILE_SIZE * HD,
        );
        if (canvasTex) {
          const ctx = canvasTex.getContext();
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, TILE_SIZE * HD, TILE_SIZE * HD);
          ctx.save();
          ctx.scale(HD, HD);
          drawSeatFrontOverlay(ctx, seatType, direction);
          ctx.restore();
          canvasTex.refresh();
        }
      }
      return textureKey;
    }

    function isPixelWalkable(px: number, py: number): boolean {
      const radius = TILE_SIZE * 0.28;
      const points = [
        [px - radius, py - radius],
        [px + radius, py - radius],
        [px - radius, py + radius],
        [px + radius, py + radius],
      ] as const;

      for (const [cx, cy] of points) {
        const tx = Math.floor(cx / TILE_SIZE);
        const ty = Math.floor(cy / TILE_SIZE);
        if (tx < 0 || ty < 0 || tx >= roomData.size.w || ty >= roomData.size.h) {
          return false;
        }
        const idx = ty * roomData.size.w + tx;
        if ((roomData.tiles.wall[idx] ?? 0) !== 0) {
          return false;
        }
        if (roomData.effects?.impassable?.includes(idx)) {
          return false;
        }
        if (roomData.objects.some((o) => o.solid && o.x === tx && o.y === ty)) {
          return false;
        }
        if (isDoorTileBlocked(tx, ty)) {
          return false;
        }
      }
      return true;
    }

    function drawNameplatePill(
      bg: Phaser.GameObjects.Graphics,
      width: number,
      height: number,
      isSelf: boolean,
    ) {
      bg.clear();
      const padX = 8;
      const padY = 4;
      const w = Math.max(46, width + padX * 2);
      const h = height + padY * 2;
      const topY = -28 - h / 2;

      bg.fillStyle(isSelf ? 0x27624f : 0x2c3c38, 0.97);
      bg.fillRoundedRect(-w / 2, topY, w, h, 9);
      bg.fillTriangle(-4, topY + h - 1, 4, topY + h - 1, 0, topY + h + 4);
    }

    interface KoiFish {
      x: number;
      y: number;
      baseX: number;
      baseY: number;
      phase: number;
      speed: number;
      color: number;
      radiusX: number;
      radiusY: number;
    }

    const worldW = roomData.size.w * TILE_SIZE;
    const worldH = roomData.size.h * TILE_SIZE;

    class OfficeScene extends Phaser.Scene {
      private keys!: {
        w: Phaser.Input.Keyboard.Key;
        a: Phaser.Input.Keyboard.Key;
        s: Phaser.Input.Keyboard.Key;
        d: Phaser.Input.Keyboard.Key;
        e: Phaser.Input.Keyboard.Key;
        x: Phaser.Input.Keyboard.Key;
        z: Phaser.Input.Keyboard.Key;
        f: Phaser.Input.Keyboard.Key;
        shift: Phaser.Input.Keyboard.Key;
        up: Phaser.Input.Keyboard.Key;
        down: Phaser.Input.Keyboard.Key;
        left: Phaser.Input.Keyboard.Key;
        right: Phaser.Input.Keyboard.Key;
      };
      private lastEmitAt = 0;
      private interactPrompt!: Phaser.GameObjects.Container;
      private interactPromptBg!: Phaser.GameObjects.Graphics;
      private interactPromptText!: Phaser.GameObjects.Text;
      private objectHighlight!: Phaser.GameObjects.Graphics;
      private waterOverlay!: Phaser.GameObjects.Graphics;
      private simplifiedOverlay!: Phaser.GameObjects.Graphics;
      private deskOverlayGfx!: Phaser.GameObjects.Graphics;
      private mapImage!: Phaser.GameObjects.Image;
      private waterTiles: Array<{ x: number; y: number }> = [];
      private fishes: KoiFish[] = [];
      private pathQueue: Array<{ x: number; y: number }> = [];
      private clickMarker!: Phaser.GameObjects.Graphics;
      private selfSeatOverlay!: Phaser.GameObjects.Image;
      private walkTick = 0;
      private portalLockUntil = 0;
      private isPanning = false;
      private panStart = { x: 0, y: 0, camX: 0, camY: 0 };
      private lastClickAt = 0;
      private lastClickTile = { x: -1, y: -1 };
      private cameraDetached = false;
      private boundedViewport = { width: 0, height: 0 };

      private updateMapBounds() {
        const camera = this.cameras.main;
        const width = camera.displayWidth;
        const height = camera.displayHeight;
        if (width === this.boundedViewport.width && height === this.boundedViewport.height) return;
        this.boundedViewport = { width, height };

        const padX = Math.max(0, (width - worldW) / 2);
        const padY = Math.max(0, (height - worldH) / 2);
        camera.setBounds(-padX, -padY, worldW + 2 * padX, worldH + 2 * padY);
      }
      private lastSnapSeq = snapSelfRef.current;
      private lastPhotoSeq = photoSeqRef.current;
      private pendingSeatObj: RoomData["objects"][number] | null = null;
      private seatCooldownUntil = 0;
      private seatLockUntil = 0;
      private virtualSeat: {
        obj: RoomData["objects"][number];
        returnX: number;
        returnY: number;
      } | null = null;

      create() {

        // Nonaktifkan context menu browser di kanvas agar klik kanan avatar mulus
        this.input.mouse?.disableContextMenu();

        const HD = 2;
        const mapTexKey = `office-map-hd-${roomData.size.w}x${roomData.size.h}-${roomData.objects.length}`;
        if (this.textures.exists(mapTexKey)) {
          this.textures.remove(mapTexKey);
        }
        const mapTex = this.textures.createCanvas(mapTexKey, worldW * HD, worldH * HD);
        if (mapTex) {
          const ctx = mapTex.getContext();
          ctx.imageSmoothingEnabled = false;
          ctx.save();
          ctx.scale(HD, HD);
          for (let y = 0; y < roomData.size.h; y++) {
            for (let x = 0; x < roomData.size.w; x++) {
              const idx = y * roomData.size.w + x;
              const floorId = roomData.tiles.floor[idx] ?? 1;
              if (floorId > 0) {
                drawFloorTile(ctx, floorId, x, y);
                const customColor = roomData.customTileColors?.[`${x},${y}`];
                if (customColor) {
                  ctx.save();
                  ctx.globalAlpha = 0.48;
                  ctx.fillStyle = customColor;
                  ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
                  ctx.restore();
                }
              }
              if (floorId === 6) {
                this.waterTiles.push({ x, y });
              }
              if (floorId === 3 || floorId === 5) {
                const px = x * TILE_SIZE;
                const py = y * TILE_SIZE;
                const w = roomData.size.w;
                const h = roomData.size.h;
                ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
                if (y === 0 || roomData.tiles.floor[(y - 1) * w + x] !== floorId) {
                  ctx.fillRect(px, py, TILE_SIZE, 1.5);
                }
                if (y === h - 1 || roomData.tiles.floor[(y + 1) * w + x] !== floorId) {
                  ctx.fillRect(px, py + TILE_SIZE - 1.5, TILE_SIZE, 1.5);
                }
                if (x === 0 || roomData.tiles.floor[y * w + (x - 1)] !== floorId) {
                  ctx.fillRect(px, py, 1.5, TILE_SIZE);
                }
                if (x === w - 1 || roomData.tiles.floor[y * w + (x + 1)] !== floorId) {
                  ctx.fillRect(px + TILE_SIZE - 1.5, py, 1.5, TILE_SIZE);
                }
              }
            }
          }

          const rw = roomData.size.w;
          const rh = roomData.size.h;
          for (let y = 0; y < rh; y++) {
            for (let x = 0; x < rw; x++) {
              const idx = y * rw + x;
              const wallId = roomData.tiles.wall[idx] ?? 0;
              if (wallId > 0) {
                const leftW = x > 0 ? (roomData.tiles.wall[y * rw + (x - 1)] ?? 0) : 0;
                const rightW = x < rw - 1 ? (roomData.tiles.wall[y * rw + (x + 1)] ?? 0) : 0;
                drawWallTile(ctx, wallId, x, y, leftW === 2 && wallId === 2, rightW === 2 && wallId === 2);
              } else {
                const up = y > 0 ? (roomData.tiles.wall[(y - 1) * rw + x] ?? 0) : 0;
                const down = y < rh - 1 ? (roomData.tiles.wall[(y + 1) * rw + x] ?? 0) : 0;
                const left = x > 0 ? (roomData.tiles.wall[y * rw + (x - 1)] ?? 0) : 0;
                const right = x < rw - 1 ? (roomData.tiles.wall[y * rw + (x + 1)] ?? 0) : 0;
                if ((up > 0 || down > 0) && (up > 0 && down > 0)) {
                  drawDoorFrameTile(ctx, x, y, { up: true, down: true });
                } else if (left > 0 || right > 0) {
                  // Hanya gambar kusen pada sisi yang benar-benar menempel dinding (tidak membelah pintu 2-ubin)
                  const nearWall = (up === 0 && down === 0) && (left > 0 || right > 0);
                  if (nearWall) {
                    const rowFloor = roomData.tiles.floor[idx] ?? 1;
                    if (rowFloor !== 2) {
                      drawDoorFrameTile(ctx, x, y, { left: left > 0, right: right > 0 });
                    }
                  }
                }
              }
            }
          }
          ctx.restore();

          mapTex.refresh();
          this.mapImage = this.add
            .image(0, 0, mapTexKey)
            .setOrigin(0, 0)
            .setDisplaySize(worldW, worldH)
            .setDepth(0);
        }

        // Render furnitur & objek secara terpisah dengan resolusi HD 2x + sambungan mulus + Y-based depth sorting
        const isDeskLike = (t: string) =>
          t === "desk_clean" || t === "desk_dual" || t === "desk_monitor" || t === "desk_reception";
        for (const obj of roomData.objects) {
          const canJoin = CONNECTABLE_FURNITURE.has(obj.type);
          const joinLeft =
            canJoin &&
            roomData.objects.some(
              (o) =>
                o.y === obj.y &&
                o.x === obj.x - 1 &&
                (o.type === obj.type || (isDeskLike(obj.type) && isDeskLike(o.type))),
            );
          const joinRight =
            canJoin &&
            roomData.objects.some(
              (o) =>
                o.y === obj.y &&
                o.x === obj.x + 1 &&
                (o.type === obj.type || (isDeskLike(obj.type) && isDeskLike(o.type))),
            );
          const variantValue =
            obj.type === "beanbag"
              ? (obj.x + obj.y) % 3
              : obj.type === "desk_clean" ||
                  obj.type === "desk_dual" ||
                  obj.type === "desk_monitor" ||
                  obj.type === "plant_pot"
                ? (obj.x * 7 + obj.y * 13) % 4
                : 0;
          const hasVariant =
            obj.type === "beanbag" ||
            obj.type === "desk_clean" ||
            obj.type === "desk_dual" ||
            obj.type === "desk_monitor" ||
            obj.type === "plant_pot";
          const variant = hasVariant ? `-${variantValue}` : "";
          const joinKey = canJoin ? `-${joinLeft ? "L" : ""}${joinRight ? "R" : ""}` : "";
          const colorKey = obj.color ? `-${obj.color}` : "";
          const objTexKey = `obj-hd3-${obj.type}${variant}${joinKey}${colorKey}`;
          const spec = getObjectSpriteSpec(obj.type);
          if (!this.textures.exists(objTexKey)) {
            const objTex = this.textures.createCanvas(objTexKey, spec.w * HD, spec.h * HD);
            if (objTex) {
              const octx = objTex.getContext();
              octx.imageSmoothingEnabled = false;
              octx.clearRect(0, 0, spec.w * HD, spec.h * HD);
              octx.save();
              octx.scale(HD, HD);
              drawOfficeObject(octx, obj.type, 0, 0, {
                variant: variantValue,
                joinLeft,
                joinRight,
                color: obj.color,
              });
              octx.restore();
              objTex.refresh();
            }
          }
          const isFloorSeat =
            SEAT_TYPES.has(obj.type) || obj.type === "speed_boost" || obj.type === "koi_pond";
          const objDepth =
            obj.type === "koi_pond"
              ? 1
              : isFloorSeat
                ? 2
                : 10 + Math.floor((obj.y * TILE_SIZE + TILE_SIZE * 0.65) / 8);
          this.add
            .image(obj.x * TILE_SIZE + spec.ox, obj.y * TILE_SIZE + spec.oy, objTexKey)
            .setOrigin(0, 0)
            .setDisplaySize(spec.w, spec.h)
            .setDepth(objDepth);
        }

        // Simplified view layer (tampil saat Simplified View atau Auto View zoom jauh)
        this.simplifiedOverlay = this.add.graphics().setDepth(1).setVisible(false);
        this.simplifiedOverlay.fillStyle(0xf8fafc, 1);
        this.simplifiedOverlay.fillRect(0, 0, worldW, worldH);
        for (const z of roomData.zones) {
          this.simplifiedOverlay.fillStyle(
            z.type === "spotlight" ? 0xfdba74 : 0xc7d2fe,
            0.55,
          );
          this.simplifiedOverlay.fillRoundedRect(
            z.x * TILE_SIZE,
            z.y * TILE_SIZE,
            z.w * TILE_SIZE,
            z.h * TILE_SIZE,
            8,
          );
        }

        // Lapisan animasi air kolam & ikan koi
        this.waterOverlay = this.add.graphics().setDepth(1);
        if (this.waterTiles.length > 0) {
          const fishColors = [0xf97316, 0xfacc15, 0xfb7185, 0xffffff];
          const sampleStep = Math.max(1, Math.floor(this.waterTiles.length / 4));
          for (let i = 0; i < 4; i++) {
            const tile = this.waterTiles[(i * sampleStep) % this.waterTiles.length];
            if (!tile) continue;
            const bx = tile.x * TILE_SIZE + TILE_SIZE / 2;
            const by = tile.y * TILE_SIZE + TILE_SIZE / 2;
            this.fishes.push({
              x: bx,
              y: by,
              baseX: bx,
              baseY: by,
              phase: i * 1.6,
              speed: 0.0014 + i * 0.0003,
              color: fishColors[i % fishColors.length] ?? 0xf97316,
              radiusX: 10,
              radiusY: 7,
            });
          }
        }

        // Sorotan tile Spotlight (ringkas dan tidak menutupi label Central Couches)
        const spotGfx = this.add.graphics().setDepth(2);
        for (const z of roomData.zones) {
          if (z.type === "spotlight") {
            spotGfx.lineStyle(1.5, 0xf97316, 0.7);
            spotGfx.fillStyle(0xf97316, 0.1);
            spotGfx.fillRoundedRect(
              z.x * TILE_SIZE,
              z.y * TILE_SIZE,
              z.w * TILE_SIZE,
              z.h * TILE_SIZE,
              6,
            );
            spotGfx.strokeRoundedRect(
              z.x * TILE_SIZE,
              z.y * TILE_SIZE,
              z.w * TILE_SIZE,
              z.h * TILE_SIZE,
              6,
            );
            this.add
              .text(
                (z.x + z.w / 2) * TILE_SIZE,
                z.y * TILE_SIZE - 6,
                "Spotlight",
                {
                  fontFamily: "system-ui, -apple-system, sans-serif",
                  fontSize: "9px",
                  fontStyle: "700",
                  color: "#9a3412",
                  backgroundColor: "rgba(255, 247, 237, 0.92)",
                  padding: { x: 5, y: 2 },
                },
              )
              .setOrigin(0.5)
              .setDepth(45);
          }
        }

        // Label zona interaktif: hanya tampilkan label Kantor Utama bila fitur aslinya ada di peta
        const isMainLobbyLayout = roomData.objects.some((o) => o.id === "koi-pond-main");
        const zoneLabels = isMainLobbyLayout
          ? [
              {
                id: "team-product",
                x: 13.5,
                y: 11.4,
                text: "Tim Produk",
                category: "Team Area",
                description: "Area kerja utama Tim Produk. Duduk di meja untuk berkolaborasi.",
                targetX: 13,
                targetY: 15,
              },
              {
                id: "central-couches",
                x: 22,
                y: 11.75,
                text: "Central Couches",
                category: "Coworking Area",
                description: "Menuju ke Central Couches untuk memulai sesi diskusi santai.",
                targetX: 22,
                targetY: 16,
              },
              {
                id: "team-creative",
                x: 31.5,
                y: 11.4,
                text: "Tim Kreatif",
                category: "Team Area",
                description: "Meja kerja Tim Kreatif dan desain visual.",
                targetX: 31,
                targetY: 15,
              },
              {
                id: "garden-pond",
                x: 22,
                y: 3.1,
                text: "Taman & Kolam Koi",
                category: "Quiet Zone",
                description: "Area fokus terbuka dengan suasana taman dan kolam koi.",
                targetX: 21,
                targetY: 7,
              },
              {
                id: "meeting-big",
                x: 34.5,
                y: 21.1,
                text: "Ruang Rapat Besar",
                category: "Meeting Room",
                description: "Ruang rapat privat berkapasitas besar untuk diskusi terfokus.",
                targetX: 34,
                targetY: 23,
              },
            ]
          : roomData.zones
              .filter((z) => z.name && z.type !== "spotlight")
              .map((z) => ({
                id: z.id,
                x: z.x + z.w / 2,
                y: Math.max(0.6, z.y - 0.35),
                text: z.name!,
                category:
                  z.type === "meeting_room"
                    ? "Meeting Room"
                    : z.type === "team"
                      ? "Team Area"
                      : "Private Area",
                description: `Menuju ke ${z.name} (${z.w}×${z.h} petak).`,
                targetX: Math.floor(z.x + z.w / 2),
                targetY: Math.floor(z.y + z.h / 2),
              }));
        const sharedLocationId = initialLocationRef.current;
        initialLocationRef.current = undefined;
        for (const zl of zoneLabels) {
          if (zl.x < roomData.size.w && zl.y < roomData.size.h) {
            const card = {
              id: `zone:${zl.id}`,
              name: zl.text,
              category: zl.category,
              description: zl.description,
              targetX: zl.targetX,
              targetY: zl.targetY,
            };
            const zText = this.add
              .text(zl.x * TILE_SIZE, zl.y * TILE_SIZE, zl.text, {
                fontFamily: "system-ui, -apple-system, sans-serif",
                fontSize: "11px",
                fontStyle: "600",
                color: "#2d4e41",
                backgroundColor: "#fbfaf6",
                padding: { x: 9, y: 4 },
              })
              .setOrigin(0.5)
              .setDepth(45)
              .setInteractive({ useHandCursor: true });
            zText.on("pointerdown", () => {
              callbacksRef.current.onZoneCardSelect?.(card);
            });
            if (sharedLocationId === card.id) {
              callbacksRef.current.onZoneCardSelect?.(card);
            }
          }
        }
        if (sharedLocationId?.startsWith("object:")) {
          const sharedObject = roomData.objects.find((object) => `object:${object.id}` === sharedLocationId);
          if (sharedObject) {
            callbacksRef.current.onZoneCardSelect?.(getObjectCard(sharedObject));
          }
        }

        this.deskOverlayGfx = this.add.graphics().setDepth(3);
        this.objectHighlight = this.add.graphics().setDepth(4);
        this.clickMarker = this.add.graphics().setDepth(4).setVisible(false);
        this.selfSeatOverlay = this.add
          .image(0, 0, "__DEFAULT")
          .setOrigin(0.5, 0.5)
          .setDisplaySize(TILE_SIZE, TILE_SIZE)
          .setVisible(false);

        // Render daun pintu interaktif untuk setiap zona ruang privat / rapat
        for (const door of privateDoors) {
          door.leaves = door.tiles.map((dt, idx) => {
            const baseX = dt.x * TILE_SIZE + TILE_SIZE / 2;
            const baseY = dt.y * TILE_SIZE + TILE_SIZE / 2;
            const gfx = this.add.graphics().setPosition(baseX, baseY).setDepth(18);
            const hw = TILE_SIZE / 2;
            if (door.orientation === "horizontal") {
              // Daun pintu kayu + panel kaca buram + gagang kuningan
              gfx.fillStyle(0x5c3621, 1);
              gfx.fillRect(-hw, -6, TILE_SIZE, 12);
              gfx.fillStyle(0x8a5436, 1);
              gfx.fillRect(-hw + 1, -5, TILE_SIZE - 2, 10);
              gfx.fillStyle(0xbae6fd, 0.72);
              gfx.fillRect(-hw + 4, -3, TILE_SIZE - 8, 6);
              gfx.fillStyle(0xf59e0b, 1);
              const handleX = idx === 0 && door.tiles.length > 1 ? hw - 5 : -hw + 3;
              gfx.fillRect(handleX, -2, 3, 4);
            } else {
              gfx.fillStyle(0x5c3621, 1);
              gfx.fillRect(-6, -hw, 12, TILE_SIZE);
              gfx.fillStyle(0x8a5436, 1);
              gfx.fillRect(-5, -hw + 1, 10, TILE_SIZE - 2);
              gfx.fillStyle(0xbae6fd, 0.72);
              gfx.fillRect(-3, -hw + 4, 6, TILE_SIZE - 8);
              gfx.fillStyle(0xf59e0b, 1);
              gfx.fillRect(-2, hw - 5, 4, 3);
            }
            const slideDir: -1 | 1 = idx > 0 && door.tiles.length > 1 ? 1 : -1;
            return { gfx, baseX, baseY, slideDir };
          });

          const midTile = door.tiles[Math.floor(door.tiles.length / 2)]!;
          door.lockBadge = this.add
            .text(
              midTile.x * TILE_SIZE + TILE_SIZE / 2,
              midTile.y * TILE_SIZE - 10,
              "Terkunci",
              {
                fontFamily: "system-ui, -apple-system, sans-serif",
                fontSize: "9px",
                fontStyle: "700",
                color: "#fff1f2",
                backgroundColor: "rgba(225, 29, 72, 0.92)",
                padding: { x: 5, y: 2 },
              },
            )
            .setOrigin(0.5)
            .setDepth(46)
            .setVisible(false);
        }

        if (roomData.portals.length > 0) {
          const pg = this.add.graphics().setDepth(3);
          for (const portal of roomData.portals) {
            const px = portal.x * TILE_SIZE + TILE_SIZE / 2;
            const py = portal.y * TILE_SIZE + TILE_SIZE / 2;
            pg.fillStyle(0x7c3aed, 0.35);
            pg.fillCircle(px, py, 16);
            pg.lineStyle(2, 0xa78bfa, 0.95);
            pg.strokeCircle(px, py, 12);
            pg.fillStyle(0xc4b5fd, 0.9);
            pg.fillCircle(px, py, 5);
            this.add
              .text(px, py - 20, "Portal Ruangan", {
                fontFamily: "system-ui, -apple-system, sans-serif",
                fontSize: "10px",
                fontStyle: "600",
                color: "#ede9fe",
                backgroundColor: "rgba(76, 29, 149, 0.85)",
                padding: { x: 5, y: 2 },
              })
              .setOrigin(0.5)
              .setDepth(4);
          }
        }

        this.cameras.main.setZoom(zoomRef.current);
        this.updateMapBounds();

        // Drag-to-pan kamera & klik objek / avatar / double-click walk
        this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
          if (pointer.button === 0) {
            this.isPanning = false;
            this.panStart = {
              x: pointer.x,
              y: pointer.y,
              camX: this.cameras.main.scrollX,
              camY: this.cameras.main.scrollY,
            };
          }
        });

        this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
          if (!pointer.isDown || pointer.button !== 0) return;
          const dx = pointer.x - this.panStart.x;
          const dy = pointer.y - this.panStart.y;
          if (!this.isPanning && Math.hypot(dx, dy) > 8) {
            this.isPanning = true;
            this.cameraDetached = true;
            this.cameras.main.stopFollow();
          }
          if (this.isPanning) {
            this.cameras.main.scrollX =
              this.panStart.camX - dx / this.cameras.main.zoom;
            this.cameras.main.scrollY =
              this.panStart.camY - dy / this.cameras.main.zoom;
          }
        });

        this.input.on("pointerup", (pointer: Phaser.Input.Pointer) => {
          const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
          const tx = Math.floor(worldPt.x / TILE_SIZE);
          const ty = Math.floor(worldPt.y / TILE_SIZE);

          // Klik kanan pada avatar -> Menu konteks sosial
          if (pointer.button === 2) {
            const clickedPlayer = playersRef.current.find((p) => {
              if (p.userId === selfUserId) return false;
              const px = p.x * TILE_SIZE + TILE_SIZE / 2;
              const py = p.y * TILE_SIZE + TILE_SIZE / 2;
              return Math.hypot(px - worldPt.x, py - worldPt.y) <= 22;
            });
            if (clickedPlayer) {
              const cx = "clientX" in pointer.event ? pointer.event.clientX : pointer.x;
              const cy = "clientY" in pointer.event ? pointer.event.clientY : pointer.y;
              callbacksRef.current.onAvatarContextMenu(clickedPlayer, cx, cy);
            }
            return;
          }

          if (pointer.button !== 0 || this.isPanning) {
            this.isPanning = false;
            return;
          }

          const selfVisual = visuals.get(selfUserId);
          const openProfile = callbacksRef.current.onSelfProfileClick;
          if (selfVisual && openProfile) {
            const labelBounds = selfVisual.label.getBounds();
            Phaser.Geom.Rectangle.Inflate(labelBounds, Math.max(8, (46 - labelBounds.width) / 2), 4);
            if (labelBounds.contains(worldPt.x, worldPt.y) || selfVisual.sprite.getBounds().contains(worldPt.x, worldPt.y)) {
              const rect = this.game.canvas.getBoundingClientRect();
              openProfile(rect.left + pointer.x, rect.top + pointer.y);
              return;
            }
          }

          // Cek klik langsung pada objek interaktif atau meja
          const clickedObj = roomData.objects.find(
            (o) => INTERACTIVE_TYPES.has(o.type) && o.x === tx && o.y === ty,
          );
          if (clickedObj) {
            callbacksRef.current.onInteract(clickedObj.type, clickedObj.id);
            return;
          }

          // Klik pada kursi / sofa / beanbag langsung berjalan menuju tempat duduk & duduk otomatis
          const clickedSeat = roomData.objects.find(
            (o) => SEAT_TYPES.has(o.type) && o.x === tx && o.y === ty,
          );
          if (clickedSeat) {
            callbacksRef.current.onZoneCardSelect?.(getObjectCard(clickedSeat));
            if (this.virtualSeat) {
              selfPos.x = this.virtualSeat.returnX;
              selfPos.y = this.virtualSeat.returnY;
              this.virtualSeat = null;
            }
            const startTx = Math.floor(selfPos.x / TILE_SIZE);
            const startTy = Math.floor(selfPos.y / TILE_SIZE);
            const seatPath = findTilePath(roomData, startTx, startTy, tx, ty, isDoorTileBlocked);
            if (seatPath.length > 0) {
              this.pendingSeatObj = clickedSeat;
              this.pathQueue = seatPath;
              const last = seatPath[seatPath.length - 1]!;
              this.clickMarker.clear();
              this.clickMarker.lineStyle(2, 0x22d3ee, 0.95);
              this.clickMarker.strokeCircle(last.x, last.y, 9);
              this.clickMarker.setVisible(true);
            } else if (Math.hypot(clickedSeat.x - startTx, clickedSeat.y - startTy) <= 1.45) {
              // Sudah di sebelah kursi/sofa -> langsung duduk
              this.virtualSeat = { obj: clickedSeat, returnX: selfPos.x, returnY: selfPos.y };
              selfPos.x = clickedSeat.x * TILE_SIZE + TILE_SIZE / 2;
              selfPos.y = clickedSeat.y * TILE_SIZE + TILE_SIZE / 2;
              playSitSound();
            }
            return;
          }

          // Klik pada elemen / furnitur dekoratif lainnya -> tampilkan kartu info area/elemen
          const clickedDecor = roomData.objects.find(
            (o) =>
              o.x === tx &&
              o.y === ty &&
              !INTERACTIVE_TYPES.has(o.type) &&
              !SEAT_TYPES.has(o.type),
          );
          if (clickedDecor) {
            callbacksRef.current.onZoneCardSelect?.(getObjectCard(clickedDecor));
            return;
          }

          // Klik ganda (atau klik pada tile) untuk berjalan dengan pathfinding BFS
          const now = performance.now();
          const isDoubleClick =
            now - this.lastClickAt < 380 &&
            Math.abs(tx - this.lastClickTile.x) <= 1 &&
            Math.abs(ty - this.lastClickTile.y) <= 1;
          this.lastClickAt = now;
          this.lastClickTile = { x: tx, y: ty };

          if (this.virtualSeat) {
            selfPos.x = this.virtualSeat.returnX;
            selfPos.y = this.virtualSeat.returnY;
            this.virtualSeat = null;
          }
          this.pendingSeatObj = null;
          const startTx = Math.floor(selfPos.x / TILE_SIZE);
          const startTy = Math.floor(selfPos.y / TILE_SIZE);
          const path = findTilePath(roomData, startTx, startTy, tx, ty, isDoorTileBlocked);
          if (path.length > 0 && (isDoubleClick || path.length <= 20)) {
            this.pathQueue = path;
            const last = path[path.length - 1]!;
            this.clickMarker.clear();
            this.clickMarker.lineStyle(2, 0x10b981, 0.9);
            this.clickMarker.strokeCircle(last.x, last.y, 8);
            this.clickMarker.setVisible(true);
          }
        });

        this.input.on(
          "wheel",
          (
            _pointer: Phaser.Input.Pointer,
            _currentlyOver: Phaser.GameObjects.GameObject[],
            _deltaX: number,
            deltaY: number,
          ) => {
            const nextZoom = Phaser.Math.Clamp(
              this.cameras.main.zoom + (deltaY > 0 ? -0.1 : 0.1),
              MIN_OFFICE_ZOOM,
              MAX_OFFICE_ZOOM,
            );
            zoomRef.current = nextZoom;
            this.cameras.main.setZoom(nextZoom);
            callbacksRef.current.onZoomChange(Number(nextZoom.toFixed(2)));
          },
        );

        const kb = this.input.keyboard;
        if (kb) {
          this.keys = {
            w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W, false),
            a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A, false),
            s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S, false),
            d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D, false),
            e: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E, false),
            x: kb.addKey(Phaser.Input.Keyboard.KeyCodes.X, false),
            z: kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z, false),
            f: kb.addKey(Phaser.Input.Keyboard.KeyCodes.F, false),
            shift: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT, false),
            up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP, false),
            down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN, false),
            left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT, false),
            right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT, false),
          };
        }

        this.interactPromptBg = this.add.graphics();
        this.interactPromptBg.fillStyle(0x111827, 0.94);
        this.interactPromptBg.fillRoundedRect(-86, -12, 172, 24, 12);
        this.interactPromptText = this.add
          .text(0, 0, "Tekan X / E · Interaksi", {
            fontFamily: "system-ui, -apple-system, sans-serif",
            fontSize: "11px",
            fontStyle: "600",
            color: "#fbbf24",
          })
          .setOrigin(0.5);
        this.interactPrompt = this.add
          .container(0, 0, [this.interactPromptBg, this.interactPromptText])
          .setDepth(1200)
          .setVisible(false);
      }

      setPromptLabel(label: string) {
        if (this.interactPromptText.text !== label) {
          this.interactPromptText.setText(label);
          const w = Math.max(120, Math.ceil(this.interactPromptText.width) + 22);
          this.interactPromptBg.clear();
          this.interactPromptBg.fillStyle(0x111827, 0.94);
          this.interactPromptBg.fillRoundedRect(-w / 2, -12, w, 24, 12);
        }
      }

      spawnEmoteBubble(userId: string, emote: EmoteKey) {
        const vis = visuals.get(userId);
        if (!vis) return;
        const icon = EMOTE_ICON[emote] ?? "👋";
        const bubble = this.add
          .text(0, -46, icon, {
            fontSize: "20px",
            backgroundColor: "rgba(15, 23, 42, 0.85)",
            padding: { x: 6, y: 3 },
          })
          .setOrigin(0.5);
        vis.container.add(bubble);

        this.tweens.add({
          targets: bubble,
          y: -84,
          alpha: 0,
          duration: 1800,
          ease: "Cubic.easeOut",
          onComplete: () => bubble.destroy(),
        });
      }

      spawnConfettiBurst(tileX: number, tileY: number) {
        const cx = tileX * TILE_SIZE + TILE_SIZE / 2;
        const cy = tileY * TILE_SIZE + TILE_SIZE / 2;
        const colors = [0xf43f5e, 0x3b82f6, 0x10b981, 0xf59e0b, 0xa855f7];
        for (let i = 0; i < 26; i++) {
          const rect = this.add
            .rectangle(
              cx,
              cy - 10,
              5,
              5,
              colors[i % colors.length] ?? 0x10b981,
            )
            .setDepth(90);
          const angle = Math.random() * Math.PI * 2;
          const dist = 25 + Math.random() * 55;
          this.tweens.add({
            targets: rect,
            x: cx + Math.cos(angle) * dist,
            y: cy + Math.sin(angle) * dist - 16,
            rotation: Math.random() * 6,
            alpha: 0,
            duration: 950 + Math.random() * 450,
            ease: "Cubic.easeOut",
            onComplete: () => rect.destroy(),
          });
        }
      }

      spawnProximityTextBubble(userId: string, text: string) {
        const vis = visuals.get(userId);
        if (!vis) return;
        const prevBubble = vis.container.getByName("proximity-chat-bubble");
        if (prevBubble) {
          this.tweens.killTweensOf(prevBubble);
          prevBubble.destroy();
        }
        const truncated = text.length > 44 ? `${text.slice(0, 44)}…` : text;
        const bubble = this.add
          .text(0, -54, truncated, {
            fontFamily: "system-ui, -apple-system, sans-serif",
            fontSize: "11px",
            color: "#0f172a",
            backgroundColor: "rgba(255, 255, 255, 0.96)",
            padding: { x: 8, y: 4 },
          })
          .setName("proximity-chat-bubble")
          .setOrigin(0.5);
        vis.container.add(bubble);

        this.tweens.add({
          targets: bubble,
          y: -68,
          alpha: 0,
          delay: 3200,
          duration: 1200,
          onComplete: () => bubble.destroy(),
        });
      }

      update(time: number, delta: number) {
        if (Math.abs(this.cameras.main.zoom - zoomRef.current) > 0.01) {
          this.cameras.main.setZoom(zoomRef.current);
        }
        this.updateMapBounds();

        // Simplified hanya saat pengguna memilih Simplified View (tidak menutupi peta saat zoom out di Auto View)
        const useSimplified = viewModeRef.current === "simplified";
        if (this.mapImage) this.mapImage.setVisible(!useSimplified);
        this.simplifiedOverlay.setVisible(useSimplified);

        // Photo mode snapshot
        if (photoSeqRef.current !== this.lastPhotoSeq) {
          this.lastPhotoSeq = photoSeqRef.current;
          this.game.renderer.snapshot((image) => {
            if (image instanceof HTMLImageElement) {
              const link = document.createElement("a");
              link.download = `virtual-office-${Date.now()}.png`;
              link.href = image.src;
              link.click();
            }
          });
        }

        // Desk ownership & unread gift indicator
        this.deskOverlayGfx.clear();
        for (const d of deskOverlaysRef.current) {
          const obj = roomData.objects.find((o) => o.id === d.deskId);
          if (!obj) continue;
          this.deskOverlayGfx.lineStyle(2, Number.parseInt(d.color.replace("#", ""), 16) || 0x6366f1, 0.85);
          this.deskOverlayGfx.strokeRoundedRect(
            obj.x * TILE_SIZE + 1,
            obj.y * TILE_SIZE + 1,
            TILE_SIZE - 2,
            TILE_SIZE - 2,
            4,
          );
          if (d.hasUnreadNote) {
            this.deskOverlayGfx.fillStyle(0xf43f5e, 1);
            this.deskOverlayGfx.fillCircle(
              obj.x * TILE_SIZE + TILE_SIZE - 5,
              obj.y * TILE_SIZE + 5,
              4,
            );
          }
        }

        // Animasi riak air & ikan berenang di kolam
        this.waterOverlay.clear();
        if (!useSimplified && this.waterTiles.length > 0) {
          const shimmerOffset = Math.sin(time * 0.003) * 3;
          this.waterOverlay.fillStyle(0xffffff, 0.24);
          for (let i = 0; i < this.waterTiles.length; i += 2) {
            const wt = this.waterTiles[i];
            if (!wt) continue;
            this.waterOverlay.fillRect(
              wt.x * TILE_SIZE + 8 + shimmerOffset,
              wt.y * TILE_SIZE + 14,
              10,
              2,
            );
          }
          for (const fish of this.fishes) {
            const angle = time * fish.speed + fish.phase;
            fish.x = fish.baseX + Math.cos(angle) * fish.radiusX;
            fish.y = fish.baseY + Math.sin(angle * 1.3) * fish.radiusY;
            this.waterOverlay.fillStyle(fish.color, 0.92);
            this.waterOverlay.fillEllipse(fish.x, fish.y, 7, 4);
            this.waterOverlay.fillStyle(0xffffff, 0.7);
            this.waterOverlay.fillRect(fish.x - 1, fish.y - 1, 2, 2);
          }
        }

        // Koreksi posisi server
        if (correctionRef.current) {
          const corr = correctionRef.current;
          correctionRef.current = null;
          const cx = corr.x * TILE_SIZE + TILE_SIZE / 2;
          const cy = corr.y * TILE_SIZE + TILE_SIZE / 2;
          if (isPixelWalkable(cx, cy)) {
            selfPos.x = cx;
            selfPos.y = cy;
            this.pathQueue = [];
            this.clickMarker.setVisible(false);
          }
        }

        // Walk To target (Walk to desk, Go To, Walk Over, Meet, Join, Stand up)
        if (walkToRef.current) {
          const wt = walkToRef.current;
          walkToRef.current = null;
          if (this.virtualSeat) {
            selfPos.x = this.virtualSeat.returnX;
            selfPos.y = this.virtualSeat.returnY;
            this.virtualSeat = null;
          }
          this.pendingSeatObj = null;
          const startTx = Math.floor(selfPos.x / TILE_SIZE);
          const startTy = Math.floor(selfPos.y / TILE_SIZE);
          const path = findTilePath(
            roomData,
            startTx,
            startTy,
            Math.round(wt.x),
            Math.round(wt.y),
            isDoorTileBlocked,
          );
          if (path.length > 0) {
            this.pathQueue = path;
          }
        }

        // Follow user otomatis
        if (followUserIdRef.current) {
          const target = playersRef.current.find(
            (p) => p.userId === followUserIdRef.current,
          );
          if (target) {
            const targetPx = target.x * TILE_SIZE + TILE_SIZE / 2;
            const targetPy = target.y * TILE_SIZE + TILE_SIZE / 2;
            if (Math.hypot(targetPx - selfPos.x, targetPy - selfPos.y) > TILE_SIZE * 1.6) {
              if (this.pathQueue.length === 0) {
                const startTx = Math.floor(selfPos.x / TILE_SIZE);
                const startTy = Math.floor(selfPos.y / TILE_SIZE);
                this.pathQueue = findTilePath(
                  roomData,
                  startTx,
                  startTy,
                  Math.round(target.x),
                  Math.round(target.y),
                );
              }
            }
          }
        }

        // Locate camera ke target
        if (locateRef.current) {
          const loc = locateRef.current;
          locateRef.current = null;
          this.cameraDetached = true;
          const camera = this.cameras.main.stopFollow();
          const x = loc.x * TILE_SIZE + TILE_SIZE / 2;
          const y = loc.y * TILE_SIZE + TILE_SIZE / 2;
          if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            camera.centerOn(x, y);
          } else {
            camera.pan(x, y, 350, "Power2", true);
          }
        }

        // Snap camera kembali ke diri sendiri (Ctrl/Cmd + L)
        if (snapSelfRef.current !== this.lastSnapSeq) {
          this.lastSnapSeq = snapSelfRef.current;
          this.cameraDetached = false;
          const sv = visuals.get(selfUserId);
          if (sv) {
            this.cameras.main.startFollow(sv.container, true, 0.18, 0.18);
          }
        }

        while (emoteQueueRef.current.length > 0) {
          const ev = emoteQueueRef.current.shift();
          if (ev) this.spawnEmoteBubble(ev.userId, ev.emote);
        }
        while (confettiQueueRef.current.length > 0) {
          const ev = confettiQueueRef.current.shift();
          if (ev) this.spawnConfettiBurst(ev.x, ev.y);
        }
        while (bubbleQueueRef.current.length > 0) {
          const ev = bubbleQueueRef.current.shift();
          if (ev) this.spawnProximityTextBubble(ev.userId, ev.text);
        }

        const snapshotMap = new Map<string, PlayerSnapshot>();
        for (const p of playersRef.current) {
          snapshotMap.set(p.userId, p);
        }

        for (const [uid, vis] of visuals.entries()) {
          if (!snapshotMap.has(uid)) {
            vis.container.destroy();
            visuals.delete(uid);
          }
        }

        for (const p of playersRef.current) {
          let vis = visuals.get(p.userId);
          const px = p.x * TILE_SIZE + TILE_SIZE / 2;
          const py = p.y * TILE_SIZE + TILE_SIZE / 2;
          const isSelf = p.userId === selfUserId;
          const indicator = getStatusIndicator(p.status);
          const customPrefix = p.customStatusEmoji ? `${p.customStatusEmoji} ` : "";
          const displayText = `${indicator.symbol} ${customPrefix}${p.displayName}`;

          const isSpot = spotlightUsersRef.current.includes(p.userId) || p.spotlighted;
          const isHand = isSelf ? handRaisedRef.current : Boolean(p.handRaised);
          const isKart = isSelf ? goKartRef.current : Boolean(p.goKart);
          const isGhost = isSelf ? ghostModeRef.current : Boolean(p.ghostMode);
          const badgeParts: string[] = [];
          if (isSpot) badgeParts.push("📢");
          if (isHand) badgeParts.push("✋");
          if (isKart) badgeParts.push("🏎️");
          const badgeStr = badgeParts.join(" ");

          if (!vis) {
            const texKey = ensureAvatarTexture(this, p.avatar, p.direction, 0);
            const sprite = this.add.image(0, 0, texKey);
            const pillBg = this.add.graphics();
            const label = this.add
              .text(0, -28, displayText, {
                fontFamily: "system-ui, -apple-system, sans-serif",
                fontSize: "11px",
                fontStyle: "600",
                color: "#f8fafc",
              })
              .setOrigin(0.5);
            drawNameplatePill(pillBg, label.width, label.height, isSelf);
            const badgeText = this.add
              .text(0, -45, badgeStr, { fontSize: "13px" })
              .setOrigin(0.5);

            const children: Phaser.GameObjects.GameObject[] = [];
            let halo: Phaser.GameObjects.Graphics | undefined;
            if (isSelf) {
              halo = this.add.graphics();
              halo.lineStyle(2, 0x10b981, 0.85);
              halo.strokeEllipse(0, 13, 24, 10);
              halo.fillStyle(0xffffff, 0.25);
              halo.fillEllipse(0, 13, 22, 8);
              children.push(halo);
            }
            children.push(sprite, pillBg, label, badgeText);

            const container = this.add.container(
              isSelf ? selfPos.x : px,
              isSelf ? selfPos.y : py,
              children,
            );
            container.setDepth(10);
            vis = {
              container,
              sprite,
              halo,
              pillBg,
              label,
              badgeText,
              targetX: px,
              targetY: py,
              direction: p.direction,
              status: p.status,
              displayName: p.displayName,
              avatar: p.avatar,
            };
            visuals.set(p.userId, vis);
            if (isSelf && !this.cameraDetached) {
              this.cameras.main.startFollow(container, true, 0.14, 0.14);
            }
          } else {
            vis.targetX = px;
            vis.targetY = py;
            vis.direction = p.direction;
            vis.status = p.status;
            vis.avatar = p.avatar;
            if (vis.label.text !== displayText) {
              vis.label.setText(displayText);
              drawNameplatePill(vis.pillBg, vis.label.width, vis.label.height, isSelf);
            }
            if (vis.badgeText.text !== badgeStr) {
              vis.badgeText.setText(badgeStr);
            }
            vis.container.setAlpha(isGhost ? 0.48 : p.status === "away" ? 0.65 : 1);
          }
        }

        const selfVis = visuals.get(selfUserId);
        if (selfVis && this.keys && !isTextInputFocused()) {
          if (Phaser.Input.Keyboard.JustDown(this.keys.z)) {
            callbacksRef.current.onToggleDance();
          }
          if (Phaser.Input.Keyboard.JustDown(this.keys.f)) {
            callbacksRef.current.onTriggerConfetti();
          }

          let vx = 0;
          let vy = 0;
          if (this.keys.a.isDown || this.keys.left.isDown) vx -= 1;
          if (this.keys.d.isDown || this.keys.right.isDown) vx += 1;
          if (this.keys.w.isDown || this.keys.up.isDown) vy -= 1;
          if (this.keys.s.isDown || this.keys.down.isDown) vy += 1;

          if (vx !== 0 || vy !== 0) {
            if (this.virtualSeat) {
              if (performance.now() < this.seatLockUntil) {
                vx = 0;
                vy = 0;
              } else {
                selfPos.x = this.virtualSeat.returnX;
                selfPos.y = this.virtualSeat.returnY;
                this.virtualSeat = null;
                this.seatCooldownUntil = performance.now() + 400;
              }
            }
            this.pendingSeatObj = null;
            this.pathQueue = [];
            this.clickMarker.setVisible(false);
            if (this.cameraDetached) {
              this.cameraDetached = false;
              this.cameras.main.startFollow(selfVis.container, true, 0.14, 0.14);
            }
          } else if (this.pathQueue.length > 0) {
            const nextPt = this.pathQueue[0]!;
            const dx = nextPt.x - selfPos.x;
            const dy = nextPt.y - selfPos.y;
            if (Math.hypot(dx, dy) < 6) {
              this.pathQueue.shift();
              if (this.pathQueue.length === 0) {
                this.clickMarker.setVisible(false);
                if (this.pendingSeatObj) {
                  const targetSeat = this.pendingSeatObj;
                  this.pendingSeatObj = null;
                  if (targetSeat.solid) {
                    this.virtualSeat = {
                      obj: targetSeat,
                      returnX: selfPos.x,
                      returnY: selfPos.y,
                    };
                  }
                  selfPos.x = targetSeat.x * TILE_SIZE + TILE_SIZE / 2;
                  selfPos.y = targetSeat.y * TILE_SIZE + TILE_SIZE / 2;
                  playSitSound();
                }
              }
            } else {
              vx = dx;
              vy = dy;
            }
          }

          const tileX = (selfPos.x - TILE_SIZE / 2) / TILE_SIZE;
          const tileY = (selfPos.y - TILE_SIZE / 2) / TILE_SIZE;
          const onBoostTile = roomData.objects.some(
            (o) =>
              o.type === "speed_boost" &&
              Math.round(tileX) === o.x &&
              Math.round(tileY) === o.y,
          );
          const activeKart = goKartRef.current || this.keys.shift.isDown;
          const isMoving = vx !== 0 || vy !== 0;

          if (isMoving) {
            const len = Math.hypot(vx, vy);
            let speedTiles = 5.2;
            if (activeKart) speedTiles *= 1.85;
            if (onBoostTile) speedTiles = Math.max(speedTiles, 12.5);
            const speedPx = speedTiles * TILE_SIZE;
            const step = (speedPx * delta) / 1000;
            const nextX = selfPos.x + (vx / len) * step;
            const nextY = selfPos.y + (vy / len) * step;

            let moved = false;
            const canMoveX = isPixelWalkable(nextX, selfPos.y);
            if (canMoveX) {
              selfPos.x = nextX;
              moved = true;
            }
            const canMoveY = isPixelWalkable(selfPos.x, nextY);
            if (canMoveY) {
              selfPos.y = nextY;
              moved = true;
            }

            // Jika berjalan dengan keyboard dan terhalang kursi/sofa solid di depan, langsung duduk otomatis
            let autoSeated = false;
            if (
              (!canMoveX || !canMoveY) &&
              this.pathQueue.length === 0 &&
              performance.now() > this.seatCooldownUntil
            ) {
              const probeX = selfPos.x + (vx / len) * (TILE_SIZE * 0.45);
              const probeY = selfPos.y + (vy / len) * (TILE_SIZE * 0.45);
              const probeTx = Math.floor(probeX / TILE_SIZE);
              const probeTy = Math.floor(probeY / TILE_SIZE);
              const blockedSeat = roomData.objects.find(
                (o) => o.solid && SEAT_TYPES.has(o.type) && o.x === probeTx && o.y === probeTy,
              );
              if (blockedSeat) {
                this.virtualSeat = {
                  obj: blockedSeat,
                  returnX: selfPos.x,
                  returnY: selfPos.y,
                };
                selfPos.x = blockedSeat.x * TILE_SIZE + TILE_SIZE / 2;
                selfPos.y = blockedSeat.y * TILE_SIZE + TILE_SIZE / 2;
                this.seatLockUntil = performance.now() + 300;
                vx = 0;
                vy = 0;
                autoSeated = true;
              }
            }

            if (!moved && !autoSeated && this.pathQueue.length > 0) {
              this.pathQueue = [];
              this.clickMarker.setVisible(false);
            }

            if (Math.abs(vx) >= Math.abs(vy)) {
              selfPos.direction = vx < 0 ? "left" : "right";
            } else {
              selfPos.direction = vy < 0 ? "up" : "down";
            }

            this.walkTick = (this.walkTick + 1) % 24;
            const frame = this.walkTick < 8 ? 1 : this.walkTick < 16 ? 2 : 0;
            const texKey = ensureAvatarTexture(
              this,
              selfVis.avatar,
              selfPos.direction,
              frame,
            );
            selfVis.sprite.setTexture(texKey);
            selfVis.sprite.setScale(1, 1);
            selfVis.sprite.setRotation(0);

            const now = performance.now();
            if (now - this.lastEmitAt >= 66) {
              this.lastEmitAt = now;
              callbacksRef.current.onMove(
                (selfPos.x - TILE_SIZE / 2) / TILE_SIZE,
                (selfPos.y - TILE_SIZE / 2) / TILE_SIZE,
                selfPos.direction,
                { goKart: activeKart, ghostMode: ghostModeRef.current },
              );
            }
          } else {
            const seatedObjNow = !dancingRef.current
              ? (this.virtualSeat?.obj ??
                roomData.objects.find(
                  (o) =>
                    SEAT_TYPES.has(o.type) &&
                    Math.hypot(o.x - tileX, o.y - tileY) <= 0.55,
                ))
              : undefined;
            const texKey = ensureAvatarTexture(
              this,
              selfVis.avatar,
              selfPos.direction,
              0,
              Boolean(seatedObjNow),
            );
            selfVis.sprite.setTexture(texKey);
            if (dancingRef.current) {
              const hop = Math.abs(Math.sin(time * 0.012)) * 5;
              const tilt = Math.sin(time * 0.012) * 0.14;
              selfVis.sprite.setY(-hop);
              selfVis.sprite.setRotation(tilt);
            } else {
              const breath = seatedObjNow ? 1 : 1 + Math.sin(time * 0.004) * 0.025;
              selfVis.sprite.setScale(1, breath);
              selfVis.sprite.setRotation(0);
            }
          }

          const seatedObj =
            !isMoving && !dancingRef.current
              ? (this.virtualSeat?.obj ??
                roomData.objects.find(
                  (o) =>
                    SEAT_TYPES.has(o.type) &&
                    Math.hypot(o.x - tileX, o.y - tileY) <= 0.55,
                ))
              : undefined;
          const isSeated = Boolean(seatedObj);

          if (seatedObj) {
            // Pusatkan posisi avatar tepat di kursi saat duduk agar terlihat rapi
            const seatCx = seatedObj.x * TILE_SIZE + TILE_SIZE / 2;
            const seatCy = seatedObj.y * TILE_SIZE + TILE_SIZE / 2;
            if (Math.hypot(seatCx - selfPos.x, seatCy - selfPos.y) > 1.5) {
              selfPos.x = Phaser.Math.Linear(selfPos.x, seatCx, 0.35);
              selfPos.y = Phaser.Math.Linear(selfPos.y, seatCy, 0.35);
            } else {
              selfPos.x = seatCx;
              selfPos.y = seatCy;
            }

            if (lastSeatedIdRef.current !== seatedObj.id) {
              lastSeatedIdRef.current = seatedObj.id;
              playSitSound();
              selfPos.direction = getSeatFacingDirection(seatedObj, roomData.objects);
              const seatedTex = ensureAvatarTexture(
                this,
                selfVis.avatar,
                selfPos.direction,
                0,
                true,
              );
              selfVis.sprite.setTexture(seatedTex);
              callbacksRef.current.onMove(
                seatedObj.x,
                seatedObj.y,
                selfPos.direction,
                { goKart: false, ghostMode: ghostModeRef.current },
              );
              callbacksRef.current.onSeatedChange?.({
                id: seatedObj.id,
                type: seatedObj.type,
                label: seatedObj.label ?? getSeatLabel(seatedObj.type),
                x: seatedObj.x,
                y: seatedObj.y,
              });
            }
          } else if (lastSeatedIdRef.current !== null) {
            lastSeatedIdRef.current = null;
            callbacksRef.current.onSeatedChange?.(null);
          }

          if (!dancingRef.current) {
            selfVis.sprite.setY(isSeated ? 2 : 0);
          }

          selfVis.container.setPosition(selfPos.x, selfPos.y);
          const selfDepth = 10 + Math.floor(selfPos.y / 8);
          selfVis.container.setDepth(selfDepth);

          const hasSeatOverlay =
            seatedObj &&
            selfPos.direction !== "down" &&
            (seatedObj.type.startsWith("chair") || seatedObj.type === "lounge_chair_wood");
          if (hasSeatOverlay && seatedObj) {
            const overlayKey = ensureSeatFrontTexture(
              this,
              seatedObj.type,
              selfPos.direction,
            );
            this.selfSeatOverlay
              .setTexture(overlayKey)
              .setPosition(
                seatedObj.x * TILE_SIZE + TILE_SIZE / 2,
                seatedObj.y * TILE_SIZE + TILE_SIZE / 2,
              )
              .setDisplaySize(TILE_SIZE, TILE_SIZE)
              .setDepth(selfDepth + 0.5)
              .setVisible(true);
          } else {
            this.selfSeatOverlay.setVisible(false);
          }

          // Perbarui animasi buka/tutup pintu ruangan privat otomatis
          const allRoomPositions: Array<{ userId: string; x: number; y: number }> = [
            { userId: selfUserId, x: tileX, y: tileY },
            ...playersRef.current
              .filter((p) => p.roomId === roomId && p.userId !== selfUserId)
              .map((p) => ({ userId: p.userId, x: p.x, y: p.y })),
          ];

          let nearbyLockedDoor: PrivateDoorState | null = null;
          for (const door of privateDoors) {
            const lockInfo = lockedZonesRef.current.find((l) => l.zoneId === door.zoneId);
            door.isLocked = Boolean(lockInfo);
            const selfAdmitted = !lockInfo || lockInfo.admitted.includes(selfUserId);
            const selfInside = isPlayerInsideZone(tileX, tileY, door.zone, door.tiles);

            const hasOccupantInside = allRoomPositions.some((pos) =>
              isPlayerInsideZone(pos.x, pos.y, door.zone, door.tiles),
            );
            const hasAuthorizedAtDoor = allRoomPositions.some((pos) => {
              const posInside = isPlayerInsideZone(pos.x, pos.y, door.zone, door.tiles);
              const threshold = posInside ? 0.78 : 1.15;
              const atDoor = door.tiles.some(
                (dt) => Math.hypot(pos.x - dt.x, pos.y - dt.y) <= threshold,
              );
              if (!atDoor) return false;
              if (!lockInfo) return true;
              return lockInfo.admitted.includes(pos.userId) || posInside;
            });

            // Jika terkunci, hanya buka saat orang berizin melintas; jika terbuka, tutup otomatis saat ada penghuni di dalam
            const targetOpen = door.isLocked
              ? hasAuthorizedAtDoor
                ? 1
                : 0
              : hasAuthorizedAtDoor
                ? 1
                : hasOccupantInside
                  ? 0
                  : 1;

            door.openProgress = Phaser.Math.Linear(door.openProgress, targetOpen, 0.2);
            const nowClosed = targetOpen === 0;
            if (nowClosed !== door.isClosed) {
              door.isClosed = nowClosed;
              const selfNearDoor =
                selfInside ||
                door.tiles.some((dt) => Math.hypot(tileX - dt.x, tileY - dt.y) <= 5.5);
              if (selfNearDoor) {
                playDoorSound(!nowClosed);
              }
              if (nowClosed && selfInside && !door.selfWasInside) {
                callbacksRef.current.onDoorEvent?.({
                  zoneId: door.zoneId,
                  zoneName: door.zoneName,
                  closed: true,
                  reason: "enter",
                });
              }
            }
            door.selfWasInside = selfInside;

            for (const leaf of door.leaves) {
              if (door.orientation === "horizontal") {
                leaf.gfx.setPosition(
                  leaf.baseX + leaf.slideDir * door.openProgress * 12,
                  leaf.baseY,
                );
                leaf.gfx.setScale(Math.max(0.24, 1 - door.openProgress * 0.76), 1);
                leaf.gfx.setAlpha(1 - door.openProgress * 0.25);
              } else {
                leaf.gfx.setPosition(
                  leaf.baseX,
                  leaf.baseY + leaf.slideDir * door.openProgress * 12,
                );
                leaf.gfx.setScale(1, Math.max(0.24, 1 - door.openProgress * 0.76));
                leaf.gfx.setAlpha(1 - door.openProgress * 0.25);
              }
            }
            if (door.lockBadge) {
              door.lockBadge.setVisible(door.isLocked);
            }

            if (
              door.isLocked &&
              !selfAdmitted &&
              !selfInside &&
              door.tiles.some((dt) => Math.hypot(tileX - dt.x, dt.y - dt.y) <= 1.55)
            ) {
              nearbyLockedDoor = door;
            }
          }

          // Highlight emas berdenyut pada objek interaktif terdekat + bingkai cyan kursi/meja saat duduk
          this.objectHighlight.clear();
          if (seatedObj) {
            const adjDesk = roomData.objects.find(
              (d) =>
                DESK_TYPES.has(d.type) &&
                Math.abs(d.x - seatedObj.x) + Math.abs(d.y - seatedObj.y) === 1,
            );
            const minX = adjDesk ? Math.min(seatedObj.x, adjDesk.x) : seatedObj.x;
            const minY = adjDesk ? Math.min(seatedObj.y, adjDesk.y) : seatedObj.y;
            const spanW = adjDesk ? Math.abs(seatedObj.x - adjDesk.x) + 1 : 1;
            const spanH = adjDesk ? Math.abs(seatedObj.y - adjDesk.y) + 1 : 1;
            this.objectHighlight.fillStyle(0x22d3ee, 0.1);
            this.objectHighlight.fillRoundedRect(
              minX * TILE_SIZE - 3,
              minY * TILE_SIZE - 3,
              spanW * TILE_SIZE + 6,
              spanH * TILE_SIZE + 6,
              8,
            );
            this.objectHighlight.lineStyle(2, 0x22d3ee, 0.85);
            this.objectHighlight.strokeRoundedRect(
              minX * TILE_SIZE - 3,
              minY * TILE_SIZE - 3,
              spanW * TILE_SIZE + 6,
              spanH * TILE_SIZE + 6,
              8,
            );
          }

          const nearbyObj = roomData.objects.find(
            (o) =>
              INTERACTIVE_TYPES.has(o.type) &&
              Math.hypot(o.x - tileX, o.y - tileY) <= 1.8,
          );
          const nearbySeat = !isSeated
            ? roomData.objects.find(
                (o) =>
                  SEAT_TYPES.has(o.type) &&
                  Math.hypot(o.x - tileX, o.y - tileY) <= 1.3,
              )
            : undefined;

          if (nearbyLockedDoor) {
            if (lastNearbyObjIdRef.current !== null) {
              lastNearbyObjIdRef.current = null;
              callbacksRef.current.onNearbyObjectChange?.(null);
            }
            this.setPromptLabel(
              `Tekan E · Ketuk Pintu ${nearbyLockedDoor.zoneName}`,
            );
            this.interactPrompt
              .setPosition(selfPos.x, selfPos.y + 30)
              .setVisible(true);
            if (Phaser.Input.Keyboard.JustDown(this.keys.e)) {
              callbacksRef.current.onDoorKnock?.(
                nearbyLockedDoor.zoneId,
                nearbyLockedDoor.zoneName,
              );
            }
          } else if (nearbyObj) {
            if (lastNearbyObjIdRef.current !== nearbyObj.id) {
              lastNearbyObjIdRef.current = nearbyObj.id;
              callbacksRef.current.onNearbyObjectChange?.({
                id: nearbyObj.id,
                type: nearbyObj.type,
                label: nearbyObj.label ?? getInteractiveLabel(nearbyObj.type),
              });
            }
            const pulseAlpha = 0.55 + Math.sin(time * 0.008) * 0.35;
            this.objectHighlight.lineStyle(3, 0xfbbf24, pulseAlpha);
            this.objectHighlight.strokeRoundedRect(
              nearbyObj.x * TILE_SIZE - 2,
              nearbyObj.y * TILE_SIZE - 2,
              TILE_SIZE + 4,
              TILE_SIZE + 4,
              6,
            );
            this.setPromptLabel(
              `Tekan X / E · ${nearbyObj.label ?? getInteractiveLabel(nearbyObj.type)}`,
            );
            this.interactPrompt
              .setPosition(selfPos.x, selfPos.y + 30)
              .setVisible(true);
            if (
              Phaser.Input.Keyboard.JustDown(this.keys.e) ||
              Phaser.Input.Keyboard.JustDown(this.keys.x)
            ) {
              callbacksRef.current.onInteract(nearbyObj.type, nearbyObj.id);
            }
          } else {
            if (lastNearbyObjIdRef.current !== null) {
              lastNearbyObjIdRef.current = null;
              callbacksRef.current.onNearbyObjectChange?.(null);
            }
            if (nearbySeat) {
              const pulseAlpha = 0.45 + Math.sin(time * 0.008) * 0.25;
              this.objectHighlight.lineStyle(2, 0x22d3ee, pulseAlpha);
              this.objectHighlight.strokeRoundedRect(
                nearbySeat.x * TILE_SIZE - 2,
                nearbySeat.y * TILE_SIZE - 2,
                TILE_SIZE + 4,
                TILE_SIZE + 4,
                6,
              );
            }
            this.interactPrompt.setVisible(false);
            if (Phaser.Input.Keyboard.JustDown(this.keys.x)) {
              callbacksRef.current.onToggleGoKart();
            }
          }

          const now = performance.now();
          if (now > this.portalLockUntil) {
            const portal = roomData.portals.find(
              (pt) => Math.hypot(pt.x - tileX, pt.y - tileY) <= 0.6,
            );
            if (portal) {
              this.portalLockUntil = now + 1500;
              callbacksRef.current.onPortalEnter(portal.toRoomId);
            }
          }
        }

        for (const [uid, vis] of visuals.entries()) {
          if (uid === selfUserId) continue;
          const p = snapshotMap.get(uid);
          const nx = Phaser.Math.Linear(vis.container.x, vis.targetX, 0.25);
          const ny = Phaser.Math.Linear(vis.container.y, vis.targetY, 0.25);
          vis.container.setPosition(nx, ny);
          vis.container.setDepth(10 + Math.floor(ny / 8));
          const remoteSeated = p
            ? roomData.objects.some(
                (o) =>
                  SEAT_TYPES.has(o.type) &&
                  Math.hypot(o.x - p.x, o.y - p.y) <= 0.55,
              )
            : false;
          const texKey = ensureAvatarTexture(
            this,
            vis.avatar,
            vis.direction,
            0,
            remoteSeated,
          );
          vis.sprite.setTexture(texKey);
          if (p?.dancing) {
            vis.sprite.setY(-Math.abs(Math.sin(time * 0.012)) * 5);
            vis.sprite.setRotation(Math.sin(time * 0.012) * 0.14);
          } else {
            vis.sprite.setY(remoteSeated ? 2 : 0);
            vis.sprite.setRotation(0);
          }
        }
      }
    }

    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: mount,
      width: mount.clientWidth || 1280,
      height: mount.clientHeight || 720,
      backgroundColor: "#e3ecdf",
      pixelArt: true,
      render: { preserveDrawingBuffer: true },
      scale: {
        mode: Phaser.Scale.RESIZE,
      },
      scene: [OfficeScene],
    });

    const resizeObserver = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = mount;
      if (game?.canvas && clientWidth > 0 && clientHeight > 0) {
        game.scale.setParentSize(clientWidth, clientHeight);
      }
    });
    resizeObserver.observe(mount);

    return () => {
      resizeObserver.disconnect();
      visuals.clear();
      if (game) {
        game.destroy(true);
        game = null;
      }
    };
  }, [roomId, roomData, selfUserId]);

  return <div ref={containerRef} className="absolute inset-0 overflow-hidden" />;
}
