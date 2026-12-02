import { z } from "zod";

export const TILE_SIZE = 32;
export const DAILY_MINI_GAME_COIN_LIMIT = 100;
export const MAX_MOVES_PER_SECOND = 15;
export const MAX_SPEED_TILES_PER_SECOND = 6.5;
export const AUTO_AWAY_MS = 5 * 60 * 1000;
export const INVITE_EXPIRY_HOURS = 24;
export const REALTIME_TOKEN_TTL_SECONDS = 60;
export const SESSION_COOKIE_NAME = "vo_session";

export const UserRoleSchema = z.enum(["MEMBER", "ADMIN"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const PlayerStatusSchema = z.enum([
  "available",
  "busy",
  "away",
  "in_meeting",
]);
export type PlayerStatus = z.infer<typeof PlayerStatusSchema>;

export const DirectionSchema = z.enum(["up", "down", "left", "right"]);
export type Direction = z.infer<typeof DirectionSchema>;

export const LoginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
  password: z.string().min(1, "Kata sandi wajib diisi"),
});

export const CreateInviteSchema = z.object({
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
  displayName: z.string().trim().min(2, "Nama tampilan minimal 2 karakter").max(50),
  role: UserRoleSchema.default("MEMBER"),
});

export const AcceptInviteSchema = z.object({
  token: z.string().min(16, "Token undangan tidak valid"),
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(128),
  displayName: z.string().trim().min(2).max(50).optional(),
});

export const ToggleUserActiveSchema = z.object({
  isActive: z.boolean(),
});

export const AvatarConfigSchema = z.object({
  body: z.enum(["body-1", "body-2", "body-3", "body-4"]).default("body-1"),
  hair: z.enum(["hair-1", "hair-2", "hair-3", "hair-4"]).default("hair-1"),
  top: z
    .enum(["top-1", "top-2", "top-3", "top-4", "top-5", "top-6"])
    .default("top-1"),
  bottom: z.enum(["bottom-1", "bottom-2", "bottom-3", "bottom-4"]).default("bottom-1"),
  accessory: z
    .enum(["none", "glasses", "hat", "headset", "crown", "scarf"])
    .default("none"),
});
export type AvatarConfigInput = z.infer<typeof AvatarConfigSchema>;

export const DEFAULT_AVATAR_CONFIG: AvatarConfigInput = {
  body: "body-1",
  hair: "hair-1",
  top: "top-1",
  bottom: "bottom-1",
  accessory: "none",
};

export const RoomJoinSchema = z.object({
  roomId: z.string().min(1),
});

export const PlayerMoveSchema = z.object({
  x: z.number().finite().nonnegative(),
  y: z.number().finite().nonnegative(),
  direction: DirectionSchema,
  seq: z.number().int().nonnegative(),
});

export const PlayerStatusUpdateSchema = z.object({
  status: PlayerStatusSchema,
});

export const EmoteKeySchema = z.enum(["wave", "fire", "coffee", "party", "idea"]);
export type EmoteKey = z.infer<typeof EmoteKeySchema>;

export const PlayerEmoteSchema = z.object({
  emote: EmoteKeySchema,
});

export const ChatSendSchema = z.object({
  text: z.string().trim().min(1, "Pesan kosong").max(500, "Maksimal 500 karakter"),
});

export interface ChatMessagePayload {
  id: string;
  userId: string;
  displayName: string;
  text: string;
  createdAt: string;
}

export const BuyItemSchema = z.object({
  itemId: z.string().min(1),
});

export interface PlayerSnapshot {
  userId: string;
  displayName: string;
  roomId: string;
  x: number;
  y: number;
  direction: Direction;
  status: PlayerStatus;
  avatar: AvatarConfigInput;
}

export const RoomObjectSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  rotation: z.number().int().default(0),
  solid: z.boolean().default(true),
});

export const RoomZoneSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["private"]),
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
});

export const SpawnPointSchema = z.object({
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
});

export const PortalSchema = z.object({
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  toRoomId: z.string().min(1),
  toX: z.number().int().nonnegative(),
  toY: z.number().int().nonnegative(),
});

export const RoomDataSchema = z.object({
  size: z.object({
    w: z.number().int().positive(),
    h: z.number().int().positive(),
  }),
  tiles: z.object({
    floor: z.array(z.number().int().nonnegative()),
    wall: z.array(z.number().int().nonnegative()),
  }),
  objects: z.array(RoomObjectSchema),
  zones: z.array(RoomZoneSchema),
  spawns: z.array(SpawnPointSchema).min(1),
  portals: z.array(PortalSchema),
});

export type RoomData = z.infer<typeof RoomDataSchema>;
