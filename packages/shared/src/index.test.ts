import { describe, expect, it } from "vitest";
import { RoomDataSchema } from "./index.js";

describe("RoomDataSchema", () => {
  it("menerima struktur ruangan yang valid", () => {
    const parsed = RoomDataSchema.parse({
      size: { w: 4, h: 4 },
      tiles: {
        floor: Array.from({ length: 16 }, () => 1),
        wall: Array.from({ length: 16 }, () => 0),
      },
      objects: [],
      zones: [],
      spawns: [{ x: 1, y: 1 }],
      portals: [],
    });
    expect(parsed.size).toEqual({ w: 4, h: 4 });
  });
});
