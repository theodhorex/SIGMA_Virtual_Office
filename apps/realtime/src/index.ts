import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { jwtVerify } from "jose";
import { Server, type Socket } from "socket.io";
import { prisma } from "@virtual-office/db";
import { findPrivateZoneAt, isPositionWalkable, validatePlayerMove } from "@virtual-office/domain";
import {
  AUTO_AWAY_MS,
  AvatarConfigSchema,
  ChatSendSchema,
  DEFAULT_AVATAR_CONFIG,
  MAX_SPOTLIGHT_PER_ROOM,
  PlayerEmoteSchema,
  PlayerMoveSchema,
  PlayerStatusUpdateSchema,
  RoomDataSchema,
  RoomJoinSchema,
  SocialRequestTypeSchema,
  type AppStatus,
  type AvatarConfigInput,
  type Direction,
  type PlayerSnapshot,
  type PlayerStatus,
  type RoomData,
} from "@virtual-office/shared";

const ACTIVE_CHECK_INTERVAL_MS = 30_000;
const BROADCAST_TICK_MS = 66; // ~15 Hz batch update
const AWAY_CHECK_INTERVAL_MS = 15_000;

function getRealtimeSecret(): Uint8Array {
  const secret =
    process.env.REALTIME_TOKEN_SECRET ?? "dev-realtime-secret-ubah-di-prod";
  return new TextEncoder().encode(secret);
}

export interface RealtimeUserContext {
  userId: string;
  displayName: string;
  role: "MEMBER" | "ADMIN" | "MAPMAKER" | "MODERATOR" | "GUEST";
  meetingCode?: string;
}

interface ActivePlayerState extends PlayerSnapshot {
  socketId: string;
  lastMoveAt: number;
  lastActivityAt: number;
  moveWindowStart: number;
  moveCountInWindow: number;
  chatWindowStart: number;
  chatCountInWindow: number;
}

export async function verifyRealtimeJwt(
  token: string,
): Promise<RealtimeUserContext | null> {
  try {
    const { payload } = await jwtVerify(token, getRealtimeSecret());
    if (
      typeof payload.sub !== "string" ||
      typeof payload.displayName !== "string" ||
      (payload.role !== "MEMBER" &&
        payload.role !== "ADMIN" &&
        payload.role !== "MAPMAKER" &&
        payload.role !== "MODERATOR" &&
        payload.role !== "GUEST")
    ) {
      return null;
    }
    return {
      userId: payload.sub,
      displayName: payload.displayName,
      role: payload.role,
      meetingCode:
        typeof payload.meetingCode === "string" ? payload.meetingCode : undefined,
    };
  } catch {
    return null;
  }
}

export function createRealtimeApp(
  webOrigin: string,
  options?: {
    checkUserActive?: (userIds: string[]) => Promise<string[]>;
  },
) {
  const httpServer = createServer((req, res) => {
    if (req.url === "/health" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", service: "realtime" }));
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
  });

  const io = new Server(httpServer, {
    cors: {
      origin: webOrigin,
      credentials: true,
    },
  });

  const RECONNECT_GRACE_MS = 60_000;
  const SOCIAL_REQUEST_TTL_MS = 30_000;

  const socketByUser = new Map<string, Socket>();
  const playerByUser = new Map<string, ActivePlayerState>();
  const gracePlayersByUser = new Map<
    string,
    { state: ActivePlayerState; timer: ReturnType<typeof setTimeout> }
  >();
  const pendingSocialRequests = new Map<
    string,
    { fromUserId: string; targetUserId: string; timer: ReturnType<typeof setTimeout> }
  >();
  const roomCache = new Map<string, RoomData>();
  const dirtyRooms = new Set<string>();
  const lockedZonesByRoom = new Map<string, Map<string, { lockedBy: string; admitted: Set<string> }>>();
  const manualSpotlightByRoom = new Map<string, Set<string>>();

  function cleanupEmptyZoneLocks(roomId: string): void {
    const roomLocks = lockedZonesByRoom.get(roomId);
    const roomData = roomCache.get(roomId);
    if (!roomLocks || roomLocks.size === 0 || !roomData) return;

    let changed = false;
    for (const [zoneId] of roomLocks.entries()) {
      let hasOccupant = false;
      for (const p of playerByUser.values()) {
        if (p.roomId === roomId && findPrivateZoneAt(roomData, p.x, p.y) === zoneId) {
          hasOccupant = true;
          break;
        }
      }
      if (!hasOccupant) {
        roomLocks.delete(zoneId);
        changed = true;
      }
    }

    if (changed) {
      io.to(`room:${roomId}`).emit("zone:locks", {
        lockedZones: Array.from(roomLocks.entries()).map(([zoneId, info]) => ({
          zoneId,
          lockedBy: info.lockedBy,
          admitted: Array.from(info.admitted),
        })),
      });
    }
  }

  const findInactiveUsers =
    options?.checkUserActive ??
    (async (userIds: string[]) => {
      if (userIds.length === 0) return [];
      const rows = await prisma.user.findMany({
        where: { id: { in: userIds }, isActive: false },
        select: { id: true },
      });
      return rows.map((row) => row.id);
    });

  async function loadRoomData(roomIdOrSlug: string): Promise<{
    id: string;
    data: RoomData;
  } | null> {
    const room = await prisma.room.findFirst({
      where: {
        OR: [{ id: roomIdOrSlug }, { slug: roomIdOrSlug }],
      },
      include: {
        publishedVersion: { select: { data: true } },
      },
    });
    if (!room || !room.publishedVersion) return null;

    const parsed = RoomDataSchema.safeParse(room.publishedVersion.data);
    if (!parsed.success) return null;

    roomCache.set(room.id, parsed.data);
    return { id: room.id, data: parsed.data };
  }

  function toSnapshot(p: ActivePlayerState): PlayerSnapshot {
    return {
      userId: p.userId,
      displayName: p.displayName,
      role: p.role,
      roomId: p.roomId,
      x: p.x,
      y: p.y,
      direction: p.direction,
      status: p.status,
      avatar: p.avatar,
      customStatusEmoji: p.customStatusEmoji,
      customStatusText: p.customStatusText,
      appStatus: p.appStatus,
      spotifyTrack: p.spotifyTrack,
      ghostMode: p.ghostMode,
      goKart: p.goKart,
      dancing: p.dancing,
      handRaised: p.handRaised,
      spotlighted: p.spotlighted,
      jobTitle: p.jobTitle,
      bio: p.bio,
    };
  }

  function getRoomPlayers(roomId: string): PlayerSnapshot[] {
    const list: PlayerSnapshot[] = [];
    for (const p of playerByUser.values()) {
      if (p.roomId === roomId) {
        list.push(toSnapshot(p));
      }
    }
    return list;
  }

  io.use(async (socket, next) => {
    const token =
      typeof socket.handshake.auth?.token === "string"
        ? socket.handshake.auth.token
        : "";
    if (!token) {
      next(new Error("Token realtime wajib disertakan"));
      return;
    }

    const user = await verifyRealtimeJwt(token);
    if (!user) {
      next(new Error("Token realtime tidak valid atau kedaluwarsa"));
      return;
    }

    if (user.role !== "GUEST") {
      const inactiveIds = await findInactiveUsers([user.userId]);
      if (inactiveIds.includes(user.userId)) {
        next(new Error("Akun nonaktif"));
        return;
      }
    }

    socket.data.user = user;
    next();
  });

  io.on("connection", (socket) => {
    const user = socket.data.user as RealtimeUserContext | undefined;
    if (!user) {
      socket.disconnect(true);
      return;
    }

    // MAP-6: Satu akun satu sesi map. Putus sesi lama dengan pemberitahuan.
    const previousSocket = socketByUser.get(user.userId);
    if (previousSocket && previousSocket.id !== socket.id) {
      previousSocket.emit("session:replaced", {
        reason: "Akun masuk dari tab atau perangkat lain.",
      });
      previousSocket.disconnect(true);
    }
    socketByUser.set(user.userId, socket);

    socket.on("room:join", async (rawPayload: unknown) => {
      // Guest hanya boleh masuk meeting, tidak boleh masuk peta kantor.
      if (user.role === "GUEST") return;
      const parsed = RoomJoinSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const loaded = await loadRoomData(parsed.data.roomId);
      if (!loaded) {
        socket.emit("room:error", { message: "Ruangan tidak ditemukan." });
        return;
      }

      const dbUser = await prisma.user.findUnique({
        where: { id: user.userId },
        include: { avatarConfig: true },
      });

      const avatar: AvatarConfigInput = dbUser?.avatarConfig
        ? AvatarConfigSchema.parse({
            body: dbUser.avatarConfig.body,
            hair: dbUser.avatarConfig.hair,
            top: dbUser.avatarConfig.top,
            bottom: dbUser.avatarConfig.bottom,
            accessory: dbUser.avatarConfig.accessory ?? "none",
            customSkin: dbUser.avatarConfig.customSkin ?? null,
          })
        : DEFAULT_AVATAR_CONFIG;

      const graceEntry = gracePlayersByUser.get(user.userId);
      if (graceEntry) {
        clearTimeout(graceEntry.timer);
        gracePlayersByUser.delete(user.userId);
      }

      const existingState =
        playerByUser.get(user.userId) ??
        (graceEntry && graceEntry.state.roomId === loaded.id ? graceEntry.state : undefined);
      if (existingState && existingState.roomId !== loaded.id) {
        socket.leave(`room:${existingState.roomId}`);
        socket.to(`room:${existingState.roomId}`).emit("player:left", {
          userId: user.userId,
        });
      }

      const spawn = loaded.data.spawns[0] ?? { x: 2, y: 2 };
      let startX = spawn.x;
      let startY = spawn.y;

      if (existingState && existingState.roomId === loaded.id) {
        startX = existingState.x;
        startY = existingState.y;
      } else if (
        dbUser?.lastRoomId === loaded.id &&
        typeof dbUser.lastX === "number" &&
        typeof dbUser.lastY === "number"
      ) {
        startX = dbUser.lastX;
        startY = dbUser.lastY;
      }

      // Pastikan posisi awal selalu walkable di ruangan tujuan (tidak terjebak di dinding/luar map)
      if (!isPositionWalkable(loaded.data, startX, startY)) {
        startX = spawn.x;
        startY = spawn.y;
      }

      const now = Date.now();
      const playerState: ActivePlayerState = {
        userId: user.userId,
        displayName: dbUser?.displayName ?? user.displayName,
        role: (dbUser?.role ?? user.role) as PlayerSnapshot["role"],
        roomId: loaded.id,
        x: startX,
        y: startY,
        direction: existingState?.direction ?? "down",
        status: existingState?.status ?? "available",
        avatar,
        customStatusEmoji: dbUser?.customStatusEmoji ?? null,
        customStatusText: dbUser?.customStatusText ?? null,
        appStatus: (dbUser?.appStatus as AppStatus | undefined) ?? "none",
        spotifyTrack: dbUser?.spotifyTrack ?? null,
        jobTitle: dbUser?.jobTitle ?? null,
        bio: dbUser?.bio ?? null,
        ghostMode: existingState?.ghostMode ?? false,
        goKart: existingState?.goKart ?? false,
        dancing: false,
        handRaised: existingState?.handRaised ?? false,
        spotlighted: manualSpotlightByRoom.get(loaded.id)?.has(user.userId) ?? false,
        socketId: socket.id,
        lastMoveAt: now,
        lastActivityAt: now,
        moveWindowStart: now,
        moveCountInWindow: 0,
        chatWindowStart: now,
        chatCountInWindow: 0,
      };

      playerByUser.set(user.userId, playerState);
      await socket.join(`room:${loaded.id}`);

      const lockedMap = lockedZonesByRoom.get(loaded.id);
      const lockedZones = lockedMap
        ? Array.from(lockedMap.entries()).map(([zoneId, info]) => ({
            zoneId,
            lockedBy: info.lockedBy,
            admitted: Array.from(info.admitted),
          }))
        : [];

      socket.emit("room:snapshot", {
        roomId: loaded.id,
        selfUserId: user.userId,
        players: getRoomPlayers(loaded.id),
        lockedZones,
        spotlightUsers: Array.from(manualSpotlightByRoom.get(loaded.id) ?? []),
      });

      socket.to(`room:${loaded.id}`).emit("player:joined", toSnapshot(playerState));
    });

    socket.on("player:move", (rawPayload: unknown) => {
      const player = playerByUser.get(user.userId);
      if (!player || player.socketId !== socket.id) return;

      const parsed = PlayerMoveSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const now = Date.now();
      if (now - player.moveWindowStart >= 1000) {
        player.moveWindowStart = now;
        player.moveCountInWindow = 0;
      }
      player.moveCountInWindow += 1;
      // Beri sedikit kelonggaran rate limit di atas 15/dtk agar burst tidak drop.
      if (player.moveCountInWindow > 25) {
        socket.emit("player:correct", {
          x: player.x,
          y: player.y,
          direction: player.direction,
          seq: parsed.data.seq,
        });
        return;
      }

      const roomData = roomCache.get(player.roomId);
      if (!roomData) return;

      const elapsedMs = now - player.lastMoveAt;
      const validation = validatePlayerMove({
        room: roomData,
        fromX: player.x,
        fromY: player.y,
        toX: parsed.data.x,
        toY: parsed.data.y,
        elapsedMs,
        goKart: parsed.data.goKart ?? player.goKart,
      });

      if (!validation.valid) {
        socket.emit("player:correct", {
          x: player.x,
          y: player.y,
          direction: player.direction,
          seq: parsed.data.seq,
        });
        return;
      }

      const prevZone = findPrivateZoneAt(roomData, player.x, player.y);
      player.x = parsed.data.x;
      player.y = parsed.data.y;
      const nextZone = findPrivateZoneAt(roomData, player.x, player.y);
      if (prevZone && prevZone !== nextZone) {
        cleanupEmptyZoneLocks(player.roomId);
      }
      player.direction = parsed.data.direction as Direction;
      if (typeof parsed.data.goKart === "boolean") player.goKart = parsed.data.goKart;
      if (typeof parsed.data.ghostMode === "boolean") player.ghostMode = parsed.data.ghostMode;
      if (player.dancing) {
        player.dancing = false;
        io.to(`room:${player.roomId}`).emit("player:state", {
          userId: player.userId,
          dancing: false,
        });
      }
      player.lastMoveAt = now;
      player.lastActivityAt = now;
      if (player.status === "away") {
        player.status = "available";
        io.to(`room:${player.roomId}`).emit("player:status", {
          userId: player.userId,
          status: player.status,
        });
      }

      dirtyRooms.add(player.roomId);
    });

    socket.on("player:status", (rawPayload: unknown) => {
      const player = playerByUser.get(user.userId);
      if (!player || player.socketId !== socket.id) return;

      const parsed = PlayerStatusUpdateSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      player.status = parsed.data.status as PlayerStatus;
      if (parsed.data.customStatusEmoji !== undefined) {
        player.customStatusEmoji = parsed.data.customStatusEmoji;
      }
      if (parsed.data.customStatusText !== undefined) {
        player.customStatusText = parsed.data.customStatusText;
      }
      if (parsed.data.appStatus !== undefined) {
        player.appStatus = parsed.data.appStatus;
      }
      if (parsed.data.spotifyTrack !== undefined) {
        player.spotifyTrack = parsed.data.spotifyTrack;
      }
      player.lastActivityAt = Date.now();
      io.to(`room:${player.roomId}`).emit("player:status", {
        userId: player.userId,
        status: player.status,
        customStatusEmoji: player.customStatusEmoji,
        customStatusText: player.customStatusText,
        appStatus: player.appStatus,
        spotifyTrack: player.spotifyTrack,
      });
    });

    socket.on(
      "player:state",
      (payload: {
        dancing?: boolean;
        handRaised?: boolean;
        ghostMode?: boolean;
        goKart?: boolean;
      }) => {
        const player = playerByUser.get(user.userId);
        if (!player || player.socketId !== socket.id) return;
        if (typeof payload?.dancing === "boolean") player.dancing = payload.dancing;
        if (typeof payload?.handRaised === "boolean") player.handRaised = payload.handRaised;
        if (typeof payload?.ghostMode === "boolean") player.ghostMode = payload.ghostMode;
        if (typeof payload?.goKart === "boolean") player.goKart = payload.goKart;
        player.lastActivityAt = Date.now();
        io.to(`room:${player.roomId}`).emit("player:state", {
          userId: player.userId,
          dancing: player.dancing,
          handRaised: player.handRaised,
          ghostMode: player.ghostMode,
          goKart: player.goKart,
        });
      },
    );

    socket.on("player:confetti", () => {
      const player = playerByUser.get(user.userId);
      if (!player || player.socketId !== socket.id) return;
      player.lastActivityAt = Date.now();
      io.to(`room:${player.roomId}`).emit("player:confetti", {
        userId: player.userId,
        x: player.x,
        y: player.y,
      });
    });

    socket.on("player:high_five", (payload: { targetUserId?: string }) => {
      const player = playerByUser.get(user.userId);
      if (!player || player.socketId !== socket.id) return;
      const target = payload?.targetUserId
        ? playerByUser.get(payload.targetUserId)
        : null;
      if (!target || target.roomId !== player.roomId) return;
      if (Math.hypot(target.x - player.x, target.y - player.y) > 2.5) return;
      io.to(`room:${player.roomId}`).emit("player:high_five", {
        fromUserId: player.userId,
        toUserId: target.userId,
        x: (player.x + target.x) / 2,
        y: (player.y + target.y) / 2,
      });
    });

    socket.on(
      "social:request",
      (payload: { targetUserId?: string; type?: string; note?: string }) => {
        const player = playerByUser.get(user.userId);
        if (!player || player.socketId !== socket.id) return;
        const parsedType = SocialRequestTypeSchema.safeParse(payload?.type);
        if (!parsedType.success || !payload?.targetUserId) return;
        const targetSock = socketByUser.get(payload.targetUserId);
        if (!targetSock) return;
        const requestId = randomUUID();
        const timer = setTimeout(() => {
          pendingSocialRequests.delete(requestId);
          socketByUser.get(player.userId)?.emit("social:expired", { requestId });
          socketByUser.get(payload.targetUserId!)?.emit("social:expired", { requestId });
        }, SOCIAL_REQUEST_TTL_MS);
        timer.unref();
        pendingSocialRequests.set(requestId, {
          fromUserId: player.userId,
          targetUserId: payload.targetUserId,
          timer,
        });

        targetSock.emit("social:request", {
          id: requestId,
          fromUserId: player.userId,
          fromDisplayName: player.displayName,
          fromRoomId: player.roomId,
          fromX: player.x,
          fromY: player.y,
          type: parsedType.data,
          note: typeof payload.note === "string" ? payload.note.slice(0, 120) : undefined,
        });
      },
    );

    socket.on(
      "social:respond",
      (payload: {
        requestId?: string;
        targetUserId?: string;
        type?: string;
        accepted?: boolean;
      }) => {
        const player = playerByUser.get(user.userId);
        if (!player || player.socketId !== socket.id) return;
        if (!payload?.targetUserId) return;
        if (payload.requestId) {
          const pending = pendingSocialRequests.get(payload.requestId);
          if (pending) {
            clearTimeout(pending.timer);
            pendingSocialRequests.delete(payload.requestId);
          }
        }
        const targetSock = socketByUser.get(payload.targetUserId);
        if (!targetSock) return;
        targetSock.emit("social:respond", {
          requestId: payload.requestId,
          fromUserId: player.userId,
          fromDisplayName: player.displayName,
          fromRoomId: player.roomId,
          fromX: player.x,
          fromY: player.y,
          type: payload.type,
          accepted: Boolean(payload.accepted),
        });
      },
    );

    socket.on(
      "zone:lock",
      (payload: { zoneId?: string; locked?: boolean }) => {
        const player = playerByUser.get(user.userId);
        if (!player || player.socketId !== socket.id) return;
        if (user.role === "GUEST" || !payload?.zoneId) return;
        let roomLocks = lockedZonesByRoom.get(player.roomId);
        if (!roomLocks) {
          roomLocks = new Map();
          lockedZonesByRoom.set(player.roomId, roomLocks);
        }
        if (payload.locked) {
          const roomData = roomCache.get(player.roomId);
          const admitted = new Set<string>([player.userId]);
          if (roomData) {
            for (const p of playerByUser.values()) {
              if (
                p.roomId === player.roomId &&
                findPrivateZoneAt(roomData, p.x, p.y) === payload.zoneId
              ) {
                admitted.add(p.userId);
              }
            }
          }
          roomLocks.set(payload.zoneId, { lockedBy: player.userId, admitted });
        } else {
          roomLocks.delete(payload.zoneId);
        }
        io.to(`room:${player.roomId}`).emit("zone:locks", {
          lockedZones: Array.from(roomLocks.entries()).map(([zoneId, info]) => ({
            zoneId,
            lockedBy: info.lockedBy,
            admitted: Array.from(info.admitted),
          })),
        });
      },
    );

    socket.on(
      "zone:admit",
      (payload: { zoneId?: string; targetUserId?: string }) => {
        const player = playerByUser.get(user.userId);
        if (!player || player.socketId !== socket.id) return;
        if (!payload?.zoneId || !payload?.targetUserId) return;
        const roomLocks = lockedZonesByRoom.get(player.roomId);
        const lock = roomLocks?.get(payload.zoneId);
        if (!lock) return;
        lock.admitted.add(payload.targetUserId);
        io.to(`room:${player.roomId}`).emit("zone:locks", {
          lockedZones: Array.from(roomLocks!.entries()).map(([zoneId, info]) => ({
            zoneId,
            lockedBy: info.lockedBy,
            admitted: Array.from(info.admitted),
          })),
        });
      },
    );

    socket.on(
      "spotlight:toggle",
      (payload: { targetUserId?: string; active?: boolean }) => {
        const player = playerByUser.get(user.userId);
        if (!player || player.socketId !== socket.id) return;
        if (user.role !== "ADMIN" && user.role !== "MODERATOR") return;
        const targetId = payload?.targetUserId ?? player.userId;
        const target = playerByUser.get(targetId);
        if (!target || target.roomId !== player.roomId) return;
        let set = manualSpotlightByRoom.get(player.roomId);
        if (!set) {
          set = new Set();
          manualSpotlightByRoom.set(player.roomId, set);
        }
        if (payload?.active) {
          if (set.size >= MAX_SPOTLIGHT_PER_ROOM) return;
          set.add(targetId);
          target.spotlighted = true;
        } else {
          set.delete(targetId);
          target.spotlighted = false;
        }
        io.to(`room:${player.roomId}`).emit("spotlight:update", {
          spotlightUsers: Array.from(set),
        });
      },
    );

    socket.on("whiteboard:draw", (payload: unknown) => {
      const player = playerByUser.get(user.userId);
      if (!player || player.socketId !== socket.id) return;
      socket.to(`room:${player.roomId}`).emit("whiteboard:draw", payload);
    });

    socket.on("whiteboard:clear", () => {
      const player = playerByUser.get(user.userId);
      if (!player || player.socketId !== socket.id) return;
      io.to(`room:${player.roomId}`).emit("whiteboard:clear", {
        by: player.displayName,
      });
    });

    socket.on("music:set", (payload: { track?: string }) => {
      const player = playerByUser.get(user.userId);
      if (!player || player.socketId !== socket.id) return;
      io.to(`room:${player.roomId}`).emit("music:set", {
        track: payload?.track ?? "none",
        by: player.displayName,
      });
    });

    socket.on(
      "office:signal",
      (payload: { targetUserId?: string; description?: unknown; candidate?: unknown }) => {
        const player = playerByUser.get(user.userId);
        if (!player || player.socketId !== socket.id || !payload?.targetUserId) return;
        const targetSock = socketByUser.get(payload.targetUserId);
        if (!targetSock) return;
        targetSock.emit("office:signal", {
          fromUserId: player.userId,
          fromDisplayName: player.displayName,
          description: payload.description,
          candidate: payload.candidate,
        });
      },
    );

    socket.on("player:emote", (rawPayload: unknown) => {
      const player = playerByUser.get(user.userId);
      if (!player || player.socketId !== socket.id) return;

      const parsed = PlayerEmoteSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      player.lastActivityAt = Date.now();
      io.to(`room:${player.roomId}`).emit("player:emote", {
        userId: player.userId,
        emote: parsed.data.emote,
      });
    });

    socket.on("chat:send", (rawPayload: unknown) => {
      const player = playerByUser.get(user.userId);
      if (!player || player.socketId !== socket.id) return;

      const parsed = ChatSendSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit("chat:error", {
          message: parsed.error.issues[0]?.message ?? "Pesan tidak valid",
        });
        return;
      }

      const now = Date.now();
      if (now - player.chatWindowStart >= 5000) {
        player.chatWindowStart = now;
        player.chatCountInWindow = 0;
      }
      player.chatCountInWindow += 1;
      if (player.chatCountInWindow > 5) {
        socket.emit("chat:error", {
          message: "Terlalu cepat mengirim pesan. Tunggu beberapa detik.",
        });
        return;
      }

      const safeText = parsed.data.text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

      player.lastActivityAt = now;
      const payloadOut = {
        id: randomUUID(),
        userId: player.userId,
        displayName: player.displayName,
        text: safeText,
        scope: parsed.data.scope,
        createdAt: new Date(now).toISOString(),
      };

      if (parsed.data.scope === "global") {
        io.emit("chat:message", payloadOut);
      } else if (parsed.data.scope === "nearby") {
        for (const peer of playerByUser.values()) {
          if (peer.roomId !== player.roomId) continue;
          if (Math.hypot(peer.x - player.x, peer.y - player.y) <= 5.5) {
            socketByUser.get(peer.userId)?.emit("chat:message", payloadOut);
          }
        }
      } else {
        io.to(`room:${player.roomId}`).emit("chat:message", payloadOut);
      }
    });

    // Signaling WebRTC untuk ruang rapat lokal (fallback saat LiveKit belum dikonfigurasi)
    socket.on(
      "meeting:join",
      async (payload: { code?: string; participantId?: string; displayName?: string }) => {
        if (!payload?.code || !payload?.participantId) return;
        if (user.role === "GUEST" && user.meetingCode !== payload.code) return;
        const channel = `meeting:${payload.code}`;
        socket.data.meetingCode = payload.code;
        socket.data.meetingParticipantId = payload.participantId;
        socket.data.meetingDisplayName = payload.displayName ?? user.displayName;
        await socket.join(channel);

        const peers: Array<{ socketId: string; participantId: string; displayName: string }> = [];
        const roomSockets = await io.in(channel).fetchSockets();
        for (const s of roomSockets) {
          if (s.id === socket.id) continue;
          peers.push({
            socketId: s.id,
            participantId: String(s.data.meetingParticipantId ?? ""),
            displayName: String(s.data.meetingDisplayName ?? "Peserta"),
          });
        }
        socket.emit("meeting:peers", { peers });
        socket.to(channel).emit("meeting:peer-joined", {
          socketId: socket.id,
          participantId: payload.participantId,
          displayName: socket.data.meetingDisplayName,
        });
      },
    );

    socket.on(
      "meeting:signal",
      (payload: { targetSocketId?: string; description?: unknown; candidate?: unknown }) => {
        if (!payload?.targetSocketId) return;
        io.to(payload.targetSocketId).emit("meeting:signal", {
          fromSocketId: socket.id,
          fromParticipantId: socket.data.meetingParticipantId,
          fromDisplayName: socket.data.meetingDisplayName,
          description: payload.description,
          candidate: payload.candidate,
        });
      },
    );

    socket.on(
      "meeting:host-mute",
      async (payload: { code?: string; targetParticipantId?: string }) => {
        if (!payload?.code || !payload?.targetParticipantId) return;
        // Validasi host di database (MTG-5)
        const meeting = await prisma.meeting.findUnique({
          where: { code: payload.code },
          select: { hostId: true },
        });
        if (!meeting || (meeting.hostId !== user.userId && user.role !== "ADMIN")) {
          return;
        }
        io.to(`meeting:${payload.code}`).emit("meeting:force-mute", {
          targetParticipantId: payload.targetParticipantId,
        });
      },
    );

    socket.on("meeting:leave", () => {
      const code = socket.data.meetingCode as string | undefined;
      if (!code) return;
      const channel = `meeting:${code}`;
      socket.leave(channel);
      socket.to(channel).emit("meeting:peer-left", { socketId: socket.id });
      socket.data.meetingCode = undefined;
    });

    socket.on("player:avatar:refresh", async () => {
      const player = playerByUser.get(user.userId);
      if (!player || player.socketId !== socket.id) return;

      const config = await prisma.avatarConfig.findUnique({
        where: { userId: user.userId },
      });
      if (!config) return;

      player.avatar = AvatarConfigSchema.parse({
        body: config.body,
        hair: config.hair,
        top: config.top,
        bottom: config.bottom,
        accessory: config.accessory ?? "none",
        customSkin: config.customSkin ?? null,
      });

      io.to(`room:${player.roomId}`).emit("player:avatar", {
        userId: player.userId,
        avatar: player.avatar,
      });
    });

    socket.on("disconnect", () => {
      const meetingCode = socket.data.meetingCode as string | undefined;
      if (meetingCode) {
        socket.to(`meeting:${meetingCode}`).emit("meeting:peer-left", {
          socketId: socket.id,
        });
      }

      const currentSocket = socketByUser.get(user.userId);
      if (currentSocket?.id === socket.id) {
        socketByUser.delete(user.userId);
        const player = playerByUser.get(user.userId);
        if (player && player.socketId === socket.id) {
          playerByUser.delete(user.userId);
          const graceSnapshot: ActivePlayerState = { ...player };
          const prevGrace = gracePlayersByUser.get(user.userId);
          if (prevGrace) clearTimeout(prevGrace.timer);
          const graceTimer = setTimeout(() => {
            gracePlayersByUser.delete(user.userId);
          }, RECONNECT_GRACE_MS);
          graceTimer.unref();
          gracePlayersByUser.set(user.userId, { state: graceSnapshot, timer: graceTimer });

          cleanupEmptyZoneLocks(player.roomId);
          socket.to(`room:${player.roomId}`).emit("player:left", {
            userId: user.userId,
          });
          void prisma.user
            .update({
              where: { id: user.userId },
              data: {
                lastRoomId: player.roomId,
                lastX: Math.round(player.x),
                lastY: Math.round(player.y),
              },
            })
            .catch(() => {
              // Abaikan bila koneksi database sedang terputus saat shutdown.
            });
        }
      }
    });
  });

  const broadcastInterval = setInterval(() => {
    if (dirtyRooms.size === 0) return;
    for (const roomId of dirtyRooms) {
      const updates: Array<{
        userId: string;
        x: number;
        y: number;
        direction: Direction;
        goKart?: boolean;
        ghostMode?: boolean;
      }> = [];
      for (const p of playerByUser.values()) {
        if (p.roomId === roomId) {
          updates.push({
            userId: p.userId,
            x: p.x,
            y: p.y,
            direction: p.direction,
            goKart: p.goKart,
            ghostMode: p.ghostMode,
          });
        }
      }
      io.to(`room:${roomId}`).emit("players:update", { players: updates });
    }
    dirtyRooms.clear();
  }, BROADCAST_TICK_MS);
  broadcastInterval.unref();

  const awayInterval = setInterval(() => {
    const now = Date.now();
    for (const player of playerByUser.values()) {
      if (
        player.status === "available" &&
        now - player.lastActivityAt >= AUTO_AWAY_MS
      ) {
        player.status = "away";
        io.to(`room:${player.roomId}`).emit("player:status", {
          userId: player.userId,
          status: "away",
        });
      }
    }
  }, AWAY_CHECK_INTERVAL_MS);
  awayInterval.unref();

  const activeInterval = setInterval(async () => {
    try {
      const userIds = Array.from(socketByUser.keys());
      if (userIds.length === 0) return;

      const inactiveIds = await findInactiveUsers(userIds);
      for (const inactiveId of inactiveIds) {
        const sock = socketByUser.get(inactiveId);
        if (!sock) continue;
        sock.emit("session:revoked", {
          reason: "Akun dinonaktifkan oleh Admin",
        });
        sock.disconnect(true);
        socketByUser.delete(inactiveId);
        playerByUser.delete(inactiveId);
      }
    } catch (error) {
      console.error("Gagal memeriksa status aktif pengguna:", error);
    }
  }, ACTIVE_CHECK_INTERVAL_MS);
  activeInterval.unref();

  return {
    httpServer,
    io,
    stopChecks: () => {
      clearInterval(broadcastInterval);
      clearInterval(awayInterval);
      clearInterval(activeInterval);
      for (const entry of gracePlayersByUser.values()) clearTimeout(entry.timer);
      gracePlayersByUser.clear();
      for (const req of pendingSocialRequests.values()) clearTimeout(req.timer);
      pendingSocialRequests.clear();
    },
  };
}

const port = Number(process.env.REALTIME_PORT ?? 3001);
const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:3000";

if (process.env.NODE_ENV !== "test") {
  const { httpServer } = createRealtimeApp(webOrigin);
  httpServer.listen(port, () => {
    console.log(`Server realtime berjalan di http://localhost:${port}`);
  });
}
