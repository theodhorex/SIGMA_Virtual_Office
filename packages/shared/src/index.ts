import { z } from "zod";

export const TILE_SIZE = 32;
export const DAILY_MINI_GAME_COIN_LIMIT = 100;
export const MAX_MOVES_PER_SECOND = 20;
export const MAX_SPEED_TILES_PER_SECOND = 6.5;
export const GOKART_SPEED_MULTIPLIER = 2.0;
export const SPEED_BOOST_MULTIPLIER = 2.6;
export const AUTO_AWAY_MS = 5 * 60 * 1000;
export const INVITE_EXPIRY_HOURS = 24;
export const REALTIME_TOKEN_TTL_SECONDS = 60;
export const SESSION_COOKIE_NAME = "vo_session";
export const MAX_SPOTLIGHT_PER_ROOM = 20;

export const UserRoleSchema = z.enum(["MEMBER", "ADMIN", "MAPMAKER", "MODERATOR"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const PlayerStatusSchema = z.enum([
  "available",
  "busy",
  "away",
  "in_meeting",
  "in_focus",
  "dnd",
]);
export type PlayerStatus = z.infer<typeof PlayerStatusSchema>;

export const AppStatusSchema = z.enum([
  "none",
  "vscode",
  "figma",
  "github",
  "terminal",
  "browser",
]);
export type AppStatus = z.infer<typeof AppStatusSchema>;

export const ThemePreferenceSchema = z.enum(["light", "dark", "system"]);
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>;

export const ViewModeSchema = z.enum(["auto", "simplified", "immersive"]);
export type ViewMode = z.infer<typeof ViewModeSchema>;

export const DeskPrivacyModeSchema = z.enum(["OPEN", "PRIVATE", "AUTO_LOCK"]);
export type DeskPrivacyMode = z.infer<typeof DeskPrivacyModeSchema>;

export const BackgroundMusicTrackSchema = z.enum([
  "none",
  "soft_ambience",
  "lofi_chill",
  "simple_energy",
]);
export type BackgroundMusicTrack = z.infer<typeof BackgroundMusicTrackSchema>;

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
  customSkin: z.string().max(4096).nullable().optional(),
});
export type AvatarConfigInput = z.infer<typeof AvatarConfigSchema>;

export const DEFAULT_AVATAR_CONFIG: AvatarConfigInput = {
  body: "body-1",
  hair: "hair-1",
  top: "top-1",
  bottom: "bottom-1",
  accessory: "none",
  customSkin: null,
};

export const RoomJoinSchema = z.object({
  roomId: z.string().min(1),
});

export const PlayerMoveSchema = z.object({
  x: z.number().finite().nonnegative(),
  y: z.number().finite().nonnegative(),
  direction: DirectionSchema,
  seq: z.number().int().nonnegative(),
  goKart: z.boolean().optional(),
  ghostMode: z.boolean().optional(),
});

export const PlayerStatusUpdateSchema = z.object({
  status: PlayerStatusSchema,
  customStatusEmoji: z.string().max(8).optional().nullable(),
  customStatusText: z.string().max(80).optional().nullable(),
  appStatus: AppStatusSchema.optional(),
  spotifyTrack: z.string().max(120).optional().nullable(),
});

export const EmoteKeySchema = z.enum([
  "wave",
  "fire",
  "coffee",
  "party",
  "idea",
  "clap",
  "heart",
  "thumbsup",
  "laugh",
]);
export type EmoteKey = z.infer<typeof EmoteKeySchema>;

export const PlayerEmoteSchema = z.object({
  emote: EmoteKeySchema,
});

export const ChatScopeSchema = z.enum(["room", "nearby", "global"]);
export type ChatScope = z.infer<typeof ChatScopeSchema>;

export const ChatSendSchema = z.object({
  text: z.string().trim().min(1, "Pesan kosong").max(500, "Maksimal 500 karakter"),
  scope: ChatScopeSchema.default("room"),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
});

export interface ChatMessagePayload {
  id: string;
  userId: string;
  displayName: string;
  text: string;
  scope?: ChatScope;
  createdAt: string;
}

export const BuyItemSchema = z.object({
  itemId: z.string().min(1),
});

export interface PlayerSnapshot {
  userId: string;
  displayName: string;
  role?: "MEMBER" | "ADMIN" | "MAPMAKER" | "MODERATOR" | "GUEST";
  roomId: string;
  x: number;
  y: number;
  direction: Direction;
  status: PlayerStatus;
  avatar: AvatarConfigInput;
  customStatusEmoji?: string | null;
  customStatusText?: string | null;
  appStatus?: AppStatus;
  spotifyTrack?: string | null;
  ghostMode?: boolean;
  goKart?: boolean;
  dancing?: boolean;
  handRaised?: boolean;
  spotlighted?: boolean;
  jobTitle?: string | null;
  bio?: string | null;
}

export const RoomObjectSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  rotation: z.number().int().default(0),
  solid: z.boolean().default(true),
  color: z.string().optional(),
  label: z.string().optional(),
  customUrl: z.string().optional(),
});

export const RoomZoneSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["private", "spotlight", "meeting_room", "team"]),
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  name: z.string().optional(),
  capacity: z.number().int().positive().optional(),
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

export const RoomEffectsSchema = z.object({
  impassable: z.array(z.number().int().nonnegative()).default([]),
  spotlight: z.array(z.number().int().nonnegative()).default([]),
  speedBoost: z.array(z.number().int().nonnegative()).default([]),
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
  effects: RoomEffectsSchema.optional(),
  customTileColors: z.record(z.string(), z.string()).optional(),
  musicTrack: z.string().optional(),
  theme: z.enum(["classic", "dark_studio", "forest", "conference"]).optional(),
  deskStyle: z.enum(["HYBRID", "OPEN", "PRIVATE"]).optional(),
});

export type RoomData = z.infer<typeof RoomDataSchema>;

export const SocialRequestTypeSchema = z.enum([
  "wave",
  "request_lead",
  "request_join",
  "meet_invite",
  "invite_join",
]);
export type SocialRequestType = z.infer<typeof SocialRequestTypeSchema>;

export const ProfileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(50).optional(),
  jobTitle: z.string().trim().max(80).optional().nullable(),
  bio: z.string().trim().max(300).optional().nullable(),
  customStatusEmoji: z.string().max(8).optional().nullable(),
  customStatusText: z.string().max(80).optional().nullable(),
  appStatus: AppStatusSchema.optional(),
  themePreference: ThemePreferenceSchema.optional(),
  spotifyTrack: z.string().max(120).optional().nullable(),
});
