import { describe, expect, it } from "vitest";
import type { RoomData } from "@virtual-office/shared";
import { STUDIO_CATALOG } from "./studio-catalog";
import {
  IDLE_TOOL,
  canPlaceCatalogItem,
  rotatePlaceTool,
  toggleCatalogTool,
} from "./studio-editor";

const sampleRoom: RoomData = {
  size: { w: 10, h: 10 },
  tiles: {
    floor: Array.from({ length: 100 }, () => 1),
    wall: Array.from({ length: 100 }, (_, idx) => (idx === 0 ? 1 : 0)),
  },
  objects: [
    { id: "desk-1", type: "desk_clean", x: 3, y: 3, rotation: 0, solid: true },
  ],
  zones: [],
  spawns: [{ x: 2, y: 2 }],
  portals: [],
};

describe("studio-editor pure helpers (Bagian 1)", () => {
  it("toggleCatalogTool membatalkan pilihan bila mengklik item yang sama", () => {
    const selected = toggleCatalogTool(IDLE_TOOL, "obj_desk_clean");
    expect(selected).toEqual({ mode: "place", catalogId: "obj_desk_clean", rotation: 0 });
    const deselected = toggleCatalogTool(selected, "obj_desk_clean");
    expect(deselected).toEqual(IDLE_TOOL);
  });

  it("rotatePlaceTool memutar rotasi kelipatan 90 derajat", () => {
    const t0 = toggleCatalogTool(IDLE_TOOL, "obj_chair");
    const t90 = rotatePlaceTool(t0);
    const t180 = rotatePlaceTool(t90);
    const t270 = rotatePlaceTool(t180);
    const t360 = rotatePlaceTool(t270);
    expect(t90).toEqual({ mode: "place", catalogId: "obj_chair", rotation: 90 });
    expect(t180).toEqual({ mode: "place", catalogId: "obj_chair", rotation: 180 });
    expect(t270).toEqual({ mode: "place", catalogId: "obj_chair", rotation: 270 });
    expect(t360).toEqual({ mode: "place", catalogId: "obj_chair", rotation: 0 });
  });

  it("canPlaceCatalogItem memvalidasi dinding dan objek solid", () => {
    const deskItem = STUDIO_CATALOG.find((i) => i.id === "obj_desk_clean")!;
    expect(canPlaceCatalogItem(sampleRoom, deskItem, 0, 0).valid).toBe(false);
    expect(canPlaceCatalogItem(sampleRoom, deskItem, 3, 3).valid).toBe(false);
    expect(canPlaceCatalogItem(sampleRoom, deskItem, 5, 5).valid).toBe(true);
  });
});
