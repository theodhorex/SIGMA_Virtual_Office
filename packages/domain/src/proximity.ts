import type { PlayerStatus, RoomData } from "@virtual-office/shared";

export const PROXIMITY_CONNECT_DISTANCE = 3;
export const PROXIMITY_DISCONNECT_DISTANCE = 4;
export const PROXIMITY_CLASSIC_DISTANCE = 5;
export const PROXIMITY_QUIET_DISTANCE = 1;

export function findPrivateZoneAt(
  room: RoomData,
  x: number,
  y: number,
): string | null {
  for (const zone of room.zones) {
    if (
      (zone.type === "private" || zone.type === "meeting_room") &&
      x >= zone.x &&
      x < zone.x + zone.w &&
      y >= zone.y &&
      y < zone.y + zone.h
    ) {
      return zone.name ? `named:${zone.name}` : zone.id;
    }
  }
  return null;
}

export function findTeamZoneAt(
  room: RoomData,
  x: number,
  y: number,
): string | null {
  for (const zone of room.zones) {
    if (
      zone.type === "team" &&
      x >= zone.x &&
      x < zone.x + zone.w &&
      y >= zone.y &&
      y < zone.y + zone.h
    ) {
      return zone.id;
    }
  }
  return null;
}

export interface ProximityInput {
  distance: number;
  currentlyConnected: boolean;
  selfStatus: PlayerStatus;
  peerStatus: PlayerStatus;
  selfZoneId: string | null;
  peerZoneId: string | null;
  selfTeamZoneId?: string | null;
  peerTeamZoneId?: string | null;
  teamAreaAllHear?: boolean;
  quietMode?: boolean;
  classicRadius?: boolean;
  selfSpotlight?: boolean;
  peerSpotlight?: boolean;
  zoneLocked?: boolean;
  admittedToLockedZone?: boolean;
  privateDeskLocked?: boolean;
  joinedPrivateDesk?: boolean;
}

export function evaluateProximityConnection(input: ProximityInput): {
  connected: boolean;
  volume: number;
  reason?: "spotlight" | "private_zone" | "proximity" | "locked" | "dnd";
} {
  // Status Away, Busy, dan DND menonaktifkan sambungan audio/video otomatis
  if (
    input.selfStatus === "away" ||
    input.peerStatus === "away" ||
    input.selfStatus === "busy" ||
    input.peerStatus === "busy" ||
    input.selfStatus === "dnd" ||
    input.peerStatus === "dnd"
  ) {
    return { connected: false, volume: 0 };
  }

  // Spotlight (1.0): Pembicara menyiarkan ke seluruh room termasuk private area.
  // Pembicara sendiri tetap hanya mendengar orang dalam 5 tile.
  if (input.peerSpotlight) {
    return { connected: true, volume: 1, reason: "spotlight" };
  }
  if (input.selfSpotlight) {
    if (input.distance <= PROXIMITY_CLASSIC_DISTANCE) {
      return { connected: true, volume: 0.9, reason: "spotlight" };
    }
    return { connected: false, volume: 0 };
  }

  // Isolasi zona privat & penegakan kunci area privat
  if (input.selfZoneId !== null || input.peerZoneId !== null) {
    if (input.selfZoneId !== input.peerZoneId) {
      return { connected: false, volume: 0 };
    }
    if (input.zoneLocked && !input.admittedToLockedZone) {
      return { connected: false, volume: 0, reason: "locked" };
    }
    return { connected: true, volume: 1 };
  }

  // Meja privat (Private Desk): orang luar tidak menerima audio sampai memilih Join
  if (input.privateDeskLocked && !input.joinedPrivateDesk) {
    return { connected: false, volume: 0, reason: "locked" };
  }

  // Area Tim (Team Area): bila diaktifkan, seluruh anggota di zona tim yang sama saling mendengar penuh
  if (
    input.teamAreaAllHear &&
    input.selfTeamZoneId &&
    input.selfTeamZoneId === input.peerTeamZoneId
  ) {
    return { connected: true, volume: 1 };
  }

  // Quiet mode (1 tile), Classic 1.0 (5 tile), atau Default 2.0 (3/4 tile histeresis)
  const connectLimit = input.quietMode
    ? PROXIMITY_QUIET_DISTANCE
    : input.classicRadius
      ? PROXIMITY_CLASSIC_DISTANCE
      : PROXIMITY_CONNECT_DISTANCE;
  const disconnectLimit = input.quietMode
    ? PROXIMITY_QUIET_DISTANCE + 0.5
    : input.classicRadius
      ? PROXIMITY_CLASSIC_DISTANCE + 0.5
      : PROXIMITY_DISCONNECT_DISTANCE;

  const connected = input.currentlyConnected
    ? input.distance <= disconnectLimit
    : input.distance <= connectLimit;

  if (!connected) {
    return { connected: false, volume: 0 };
  }

  const clamped = Math.max(1, Math.min(disconnectLimit, input.distance));
  const denom = Math.max(0.5, disconnectLimit - 1);
  const ratio = (clamped - 1) / denom;
  const volume = Number(Math.max(0.15, 1 - ratio * 0.85).toFixed(2));
  return { connected: true, volume };
}
