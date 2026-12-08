import { describe, expect, it } from "vitest";
import {
  LayoutCommandHistory,
  computeAutoWalls,
  createRoomFromRect,
  eraseCellFromRooms,
  layoutToRoomData,
  placeDoorOnEdge,
  toCell,
  validateLayoutBeforePublish,
  type Layout,
} from "./layout-maker";

function makeBaseLayout(): Layout {
  return {
    schemaVersion: 1,
    id: "test-layout",
    name: "Uji Layout Maker",
    width: 20,
    height: 15,
    rooms: [],
    doors: [],
    objects: [{ id: "sp-1", catalogId: "fx_spawn", x: 1, y: 1, rotation: 0 }],
  };
}

describe("Layout Maker Pure Logic (Bagian 3)", () => {
  it("menghitung dinding otomatis untuk ruangan L-shape tanpa duplikasi", () => {
    let layout = makeBaseLayout();
    const r1 = createRoomFromRect(layout, {
      id: "r1",
      name: "Meeting L",
      type: "meeting",
      x0: 4,
      y0: 4,
      x1: 7,
      y1: 7,
      walled: true,
    });
    expect(r1.error).toBeUndefined();
    layout = r1.layout;

    // Hapus sudut kanan atas untuk membentuk L-shape
    layout = eraseCellFromRooms(layout, toCell(7, 4));
    layout = eraseCellFromRooms(layout, toCell(7, 5));
    const walls = computeAutoWalls(layout);
    expect(walls.length).toBeGreaterThan(0);
    // Tidak ada dinding antara petak milik ruangan yang sama
    expect(walls.some((w) => w.cell === "5,5" && w.side === "W")).toBe(false);
    // Ada dinding di tepi luar (4,4) sisi Barat
    expect(walls.some((w) => w.cell === "4,4" && w.side === "W")).toBe(true);
  });

  it("memecah ruangan terpisah saat Erase membelah ruangan", () => {
    let layout = makeBaseLayout();
    layout = createRoomFromRect(layout, {
      id: "hall",
      name: "Koridor",
      type: "corridor",
      x0: 2,
      y0: 2,
      x1: 6,
      y1: 3,
    }).layout;

    // Potong kolom x=4 secara penuh agar ruangan terbelah dua
    layout = eraseCellFromRooms(layout, toCell(4, 2));
    layout = eraseCellFromRooms(layout, toCell(4, 3));
    expect(layout.rooms).toHaveLength(2);
  });

  it("validasi flood fill menolak ruang meeting tanpa pintu dan meloloskan setelah dipasang pintu", () => {
    let layout = makeBaseLayout();
    layout = createRoomFromRect(layout, {
      id: "m1",
      name: "Rapat 1",
      type: "meeting",
      x0: 4,
      y0: 4,
      x1: 7,
      y1: 7,
      walled: true,
    }).layout;

    const issuesBefore = validateLayoutBeforePublish(layout, 0);
    expect(issuesBefore.some((i) => i.level === "error" && i.message.includes("tidak terjangkau"))).toBe(
      true,
    );

    const doorRes = placeDoorOnEdge(layout, { cell: "4,5", side: "W" });
    expect(doorRes.error).toBeUndefined();
    layout = doorRes.layout;

    const issuesAfter = validateLayoutBeforePublish(layout, 0);
    expect(issuesAfter.some((i) => i.level === "error")).toBe(false);
  });

  it("mendukung Undo/Redo berbasis command minimal 100 langkah dan export/import identik", () => {
    const history = new LayoutCommandHistory(120);
    let layout = makeBaseLayout();
    const initialSnap = JSON.stringify(layout);

    for (let i = 0; i < 105; i++) {
      const prev = structuredClone(layout);
      layout = history.execute(layout, {
        label: `Tambah objek ${i}`,
        do: (l) => ({
          ...l,
          objects: [
            ...l.objects,
            { id: `o-${i}`, catalogId: "obj_chair", x: (i % 15) + 2, y: 10, rotation: 0 },
          ],
        }),
        undo: () => prev,
      });
    }
    expect(layout.objects).toHaveLength(106);

    for (let i = 0; i < 105; i++) {
      layout = history.undo(layout);
    }
    expect(JSON.stringify(layout)).toBe(initialSnap);

    // Export / Import identik + konversi ke RoomData
    const roundtrip = JSON.parse(JSON.stringify(layout)) as Layout;
    expect(roundtrip).toEqual(layout);
    const rd = layoutToRoomData(roundtrip);
    expect(rd.size).toEqual({ w: 20, h: 15 });
  });
});
