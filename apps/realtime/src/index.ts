import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { jwtVerify } from "jose";
import { Server, type Socket } from "socket.io";
import { prisma } from "@virtual-office/db";
import { validatePlayerMove } from "@virtual-office/domain";
import {
  AUTO_AWAY_MS,
  AvatarConfigSchema,
  ChatSendSchema,
  DEFAULT_AVATAR_CONFIG,
  PlayerEmoteSchema,
  PlayerMoveSchema,
  PlayerStatusUpdateSchema,
  RoomDataSchema,
  RoomJoinSchema,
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
  role: "MEMBER" | "ADMIN";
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
      (payload.role !== "MEMBER" && payload.role !== "ADMIN")
    ) {
      return null;
    }
    return {
      userId: payload.sub,
      displayName: payload.displayName,
      role: payload.role,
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

  const socketByUser = new Map<string, Socket>();
  const playerByUser = new Map<string, ActivePlayerState>();
  const roomCache = new Map<string, RoomData>();
  const dirtyRooms = new Set<string>();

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

  function getRoomPlayers(roomId: string): PlayerSnapshot[] {
    const list: PlayerSnapshot[] = [];
    for (const p of playerByUser.values()) {
      if (p.roomId === roomId) {
        list.push({
          userId: p.userId,
          displayName: p.displayName,
          roomId: p.roomId,
          x: p.x,
          y: p.y,
          direction: p.direction,
          status: p.status,
          avatar: p.avatar,
        });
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

    const inactiveIds = await findInactiveUsers([user.userId]);
    if (inactiveIds.includes(user.userId)) {
      next(new Error("Akun nonaktif"));
      return;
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
          })
        : DEFAULT_AVATAR_CONFIG;

      const existingState = playerByUser.get(user.userId);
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

      const now = Date.now();
      const playerState: ActivePlayerState = {
        userId: user.userId,
        displayName: dbUser?.displayName ?? user.displayName,
        roomId: loaded.id,
        x: startX,
        y: startY,
        direction: existingState?.direction ?? "down",
        status: existingState?.status ?? "available",
        avatar,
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

      socket.emit("room:snapshot", {
        roomId: loaded.id,
        selfUserId: user.userId,
        players: getRoomPlayers(loaded.id),
      });

      socket.to(`room:${loaded.id}`).emit("player:joined", {
        userId: playerState.userId,
        displayName: playerState.displayName,
        roomId: playerState.roomId,
        x: playerState.x,
        y: playerState.y,
        direction: playerState.direction,
        status: playerState.status,
        avatar: playerState.avatar,
      });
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

      player.x = parsed.data.x;
      player.y = parsed.data.y;
      player.direction = parsed.data.direction as Direction;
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
      player.lastActivityAt = Date.now();
      io.to(`room:${player.roomId}`).emit("player:status", {
        userId: player.userId,
        status: player.status,
      });
    });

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
      io.to(`room:${player.roomId}`).emit("chat:message", {
        id: randomUUID(),
        userId: player.userId,
        displayName: player.displayName,
        text: safeText,
        createdAt: new Date(now).toISOString(),
      });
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
      });

      io.to(`room:${player.roomId}`).emit("player:avatar", {
        userId: player.userId,
        avatar: player.avatar,
      });
    });

    socket.on("disconnect", () => {
      const currentSocket = socketByUser.get(user.userId);
      if (currentSocket?.id === socket.id) {
        socketByUser.delete(user.userId);
        const player = playerByUser.get(user.userId);
        if (player && player.socketId === socket.id) {
          playerByUser.delete(user.userId);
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
      }> = [];
      for (const p of playerByUser.values()) {
        if (p.roomId === roomId) {
          updates.push({
            userId: p.userId,
            x: p.x,
            y: p.y,
            direction: p.direction,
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
