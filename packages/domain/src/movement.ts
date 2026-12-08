import {
  GOKART_SPEED_MULTIPLIER,
  MAX_SPEED_TILES_PER_SECOND,
  SPEED_BOOST_MULTIPLIER,
  type RoomData,
} from "@virtual-office/shared";

const HITBOX_RADIUS = 0.28;

export function isTileWalkable(
  room: RoomData,
  tileX: number,
  tileY: number,
): boolean {
  if (
    tileX < 0 ||
    tileY < 0 ||
    tileX >= room.size.w ||
    tileY >= room.size.h
  ) {
    return false;
  }

  const idx = tileY * room.size.w + tileX;
  if ((room.tiles.wall[idx] ?? 0) !== 0) {
    return false;
  }

  if (room.effects?.impassable?.includes(idx)) {
    return false;
  }

  const hasSolidObject = room.objects.some(
    (obj) => obj.solid && obj.x === tileX && obj.y === tileY,
  );
  if (hasSolidObject) {
    return false;
  }

  return true;
}

export function isPositionWalkable(
  room: RoomData,
  x: number,
  y: number,
): boolean {
  const corners = [
    [x - HITBOX_RADIUS, y - HITBOX_RADIUS],
    [x + HITBOX_RADIUS, y - HITBOX_RADIUS],
    [x - HITBOX_RADIUS, y + HITBOX_RADIUS],
    [x + HITBOX_RADIUS, y + HITBOX_RADIUS],
  ] as const;

  for (const [cx, cy] of corners) {
    const tileX = Math.round(cx);
    const tileY = Math.round(cy);
    if (!isTileWalkable(room, tileX, tileY)) {
      return false;
    }
  }

  return true;
}

export function isSpotlightTile(room: RoomData, x: number, y: number): boolean {
  const tileX = Math.round(x);
  const tileY = Math.round(y);
  if (tileX < 0 || tileY < 0 || tileX >= room.size.w || tileY >= room.size.h) {
    return false;
  }
  const idx = tileY * room.size.w + tileX;
  if (room.effects?.spotlight?.includes(idx)) {
    return true;
  }
  return room.zones.some(
    (z) =>
      z.type === "spotlight" &&
      tileX >= z.x &&
      tileX < z.x + z.w &&
      tileY >= z.y &&
      tileY < z.y + z.h,
  );
}

export function isSpeedBoostTile(room: RoomData, x: number, y: number): boolean {
  const tileX = Math.round(x);
  const tileY = Math.round(y);
  if (tileX < 0 || tileY < 0 || tileX >= room.size.w || tileY >= room.size.h) {
    return false;
  }
  const idx = tileY * room.size.w + tileX;
  return Boolean(room.effects?.speedBoost?.includes(idx)) ||
    room.objects.some((obj) => obj.type === "speed_boost" && obj.x === tileX && obj.y === tileY);
}

export interface MoveValidationInput {
  room: RoomData;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  elapsedMs: number;
  goKart?: boolean;
}

export function validatePlayerMove(input: MoveValidationInput): {
  valid: boolean;
  reason?: "speed" | "collision";
} {
  const dx = input.toX - input.fromX;
  const dy = input.toY - input.fromY;
  const distance = Math.hypot(dx, dy);

  // Beri toleransi 250ms untuk jitter jaringan sambil tetap mencegah teleport.
  const effectiveSeconds = Math.max(input.elapsedMs, 100) / 1000 + 0.25;
  let speedMultiplier = 1;
  if (input.goKart) speedMultiplier = GOKART_SPEED_MULTIPLIER;
  if (isSpeedBoostTile(input.room, input.fromX, input.fromY) || isSpeedBoostTile(input.room, input.toX, input.toY)) {
    speedMultiplier = Math.max(speedMultiplier, SPEED_BOOST_MULTIPLIER);
  }
  const maxDistance = MAX_SPEED_TILES_PER_SECOND * speedMultiplier * effectiveSeconds;

  if (distance > maxDistance) {
    return { valid: false, reason: "speed" };
  }

  if (!isPositionWalkable(input.room, input.toX, input.toY)) {
    return { valid: false, reason: "collision" };
  }

  return { valid: true };
}

export function findNearbyInteractiveObject(
  room: RoomData,
  x: number,
  y: number,
  maxDistance = 1.6,
) {
  return (
    room.objects.find(
      (obj) => Math.hypot(obj.x - x, obj.y - y) <= maxDistance,
    ) ?? null
  );
}

export function findPortalAt(room: RoomData, x: number, y: number) {
  return (
    room.portals.find((portal) => Math.hypot(portal.x - x, portal.y - y) <= 0.6) ??
    null
  );
}
