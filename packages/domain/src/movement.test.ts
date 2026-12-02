import { describe, expect, it } from "vitest";
import type { RoomData } from "@virtual-office/shared";
import { isPositionWalkable, validatePlayerMove } from "./movement.js";

const testRoom: RoomData = {
  size: { w: 10, h: 10 },
  tiles: {
    floor: Array.from({ length: 100 }, () => 1),
    wall: Array.from({ length: 100 }, (_, idx) => {
      const x = idx % 10;
      const y = Math.floor(idx / 10);
      return x === 0 || y === 0 || x === 9 || y === 9 ? 1 : 0;
    }),
  },
  objects: [{ id: "desk-1", type: "quiz_machine", x: 5, y: 5, rotation: 0, solid: true }],
  zones: [],
  spawns: [{ x: 2, y: 2 }],
  portals: [],
};

describe("movement validation", () => {
  it("mengizinkan posisi di lantai kosong", () => {
    expect(isPositionWalkable(testRoom, 2, 2)).toBe(true);
  });

  it("menolak posisi menabrak dinding atau objek solid", () => {
    expect(isPositionWalkable(testRoom, 0, 2)).toBe(false);
    expect(isPositionWalkable(testRoom, 5, 5)).toBe(false);
  });

  it("menolak gerak melebihi kecepatan maksimal", () => {
    const result = validatePlayerMove({
      room: testRoom,
      fromX: 2,
      fromY: 2,
      toX: 8,
      toY: 2,
      elapsedMs: 100,
    });
    expect(result).toEqual({ valid: false, reason: "speed" });
  });

  it("menerima langkah normal yang valid", () => {
    const result = validatePlayerMove({
      room: testRoom,
      fromX: 2,
      fromY: 2,
      toX: 2.5,
      toY: 2,
      elapsedMs: 100,
    });
    expect(result).toEqual({ valid: true });
  });
});
