import {
  MAX_SPEED_TILES_PER_SECOND,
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

  const wallIndex = tileY * room.size.w + tileX;
  if ((room.tiles.wall[wallIndex] ?? 0) !== 0) {
    return false;
  }
  // Air kolam (floor === 6) tidak dapat diinjak langsung; gunakan jembatan (7).
  if ((room.tiles.floor[wallIndex] ?? 1) === 6) {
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

export interface MoveValidationInput {
  room: RoomData;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  elapsedMs: number;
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
  const maxDistance = MAX_SPEED_TILES_PER_SECOND * effectiveSeconds;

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
