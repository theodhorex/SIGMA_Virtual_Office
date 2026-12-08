import { describe, expect, it } from "vitest";
import type { RoomData } from "@virtual-office/shared";
import {
  evaluateProximityConnection,
  findPrivateZoneAt,
  findTeamZoneAt,
} from "./proximity.js";

const sampleRoom: RoomData = {
  size: { w: 20, h: 20 },
  tiles: {
    floor: Array.from({ length: 400 }, () => 1),
    wall: Array.from({ length: 400 }, () => 0),
  },
  objects: [],
  zones: [
    { id: "ruang-rapat", type: "private", x: 2, y: 2, w: 5, h: 5 },
    { id: "tim-produk", type: "team", x: 10, y: 2, w: 6, h: 6 },
  ],
  spawns: [{ x: 10, y: 10 }],
  portals: [],
};

describe("proximity & private zone rules", () => {
  it("mendeteksi posisi di dalam dan luar zona privat serta zona tim", () => {
    expect(findPrivateZoneAt(sampleRoom, 3, 4)).toBe("ruang-rapat");
    expect(findPrivateZoneAt(sampleRoom, 10, 10)).toBeNull();
    expect(findTeamZoneAt(sampleRoom, 12, 4)).toBe("tim-produk");
    expect(findTeamZoneAt(sampleRoom, 3, 4)).toBeNull();
  });

  it("menerapkan histeresis: sambung <= 3, tetap tersambung di 3.5, putus > 4", () => {
    expect(
      evaluateProximityConnection({
        distance: 3,
        currentlyConnected: false,
        selfStatus: "available",
        peerStatus: "available",
        selfZoneId: null,
        peerZoneId: null,
      }).connected,
    ).toBe(true);

    expect(
      evaluateProximityConnection({
        distance: 3.5,
        currentlyConnected: false,
        selfStatus: "available",
        peerStatus: "available",
        selfZoneId: null,
        peerZoneId: null,
      }).connected,
    ).toBe(false);

    expect(
      evaluateProximityConnection({
        distance: 3.5,
        currentlyConnected: true,
        selfStatus: "available",
        peerStatus: "available",
        selfZoneId: null,
        peerZoneId: null,
      }).connected,
    ).toBe(true);

    expect(
      evaluateProximityConnection({
        distance: 4.1,
        currentlyConnected: true,
        selfStatus: "available",
        peerStatus: "available",
        selfZoneId: null,
        peerZoneId: null,
      }).connected,
    ).toBe(false);
  });

  it("memblokir media antara dalam zona privat dan luar zona privat", () => {
    expect(
      evaluateProximityConnection({
        distance: 1,
        currentlyConnected: false,
        selfStatus: "available",
        peerStatus: "available",
        selfZoneId: "ruang-rapat",
        peerZoneId: null,
      }),
    ).toEqual({ connected: false, volume: 0 });
  });

  it("memblokir zona privat yang terkunci bila belum diizinkan masuk", () => {
    expect(
      evaluateProximityConnection({
        distance: 1,
        currentlyConnected: false,
        selfStatus: "available",
        peerStatus: "available",
        selfZoneId: "ruang-rapat",
        peerZoneId: "ruang-rapat",
        zoneLocked: true,
        admittedToLockedZone: false,
      }),
    ).toEqual({ connected: false, volume: 0, reason: "locked" });

    expect(
      evaluateProximityConnection({
        distance: 1,
        currentlyConnected: false,
        selfStatus: "available",
        peerStatus: "available",
        selfZoneId: "ruang-rapat",
        peerZoneId: "ruang-rapat",
        zoneLocked: true,
        admittedToLockedZone: true,
      }),
    ).toEqual({ connected: true, volume: 1 });
  });

  it("menonaktifkan sambungan otomatis bila status Busy atau Away", () => {
    expect(
      evaluateProximityConnection({
        distance: 1,
        currentlyConnected: true,
        selfStatus: "busy",
        peerStatus: "available",
        selfZoneId: null,
        peerZoneId: null,
      }),
    ).toEqual({ connected: false, volume: 0 });

    expect(
      evaluateProximityConnection({
        distance: 1,
        currentlyConnected: true,
        selfStatus: "available",
        peerStatus: "away",
        selfZoneId: null,
        peerZoneId: null,
      }),
    ).toEqual({ connected: false, volume: 0 });
  });

  it("mendukung Team Area saling mendengar penuh dan isolasi Private Desk", () => {
    expect(
      evaluateProximityConnection({
        distance: 8,
        currentlyConnected: false,
        selfStatus: "available",
        peerStatus: "available",
        selfZoneId: null,
        peerZoneId: null,
        selfTeamZoneId: "tim-produk",
        peerTeamZoneId: "tim-produk",
        teamAreaAllHear: true,
      }),
    ).toEqual({ connected: true, volume: 1 });

    expect(
      evaluateProximityConnection({
        distance: 2,
        currentlyConnected: false,
        selfStatus: "available",
        peerStatus: "available",
        selfZoneId: null,
        peerZoneId: null,
        privateDeskLocked: true,
        joinedPrivateDesk: false,
      }),
    ).toEqual({ connected: false, volume: 0, reason: "locked" });
  });
});
