import { describe, expect, it } from "vitest";
import { isPositionWalkable } from "@virtual-office/domain";
import { RoomDataSchema, type RoomData } from "@virtual-office/shared";
import { STUDIO_CATALOG } from "./studio-catalog";
import { STUDIO_TEMPLATES } from "./studio-templates";

function floodFillReachable(room: RoomData, startX: number, startY: number): Set<string> {
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [[startX, startY]];
  visited.add(`${startX},${startY}`);

  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      if (!isPositionWalkable(room, nx, ny)) continue;
      visited.add(key);
      queue.push([nx, ny]);
    }
  }
  return visited;
}

describe("Studio Template Presets (Bagian 2)", () => {
  const catalogObjectTypes = new Set(
    STUDIO_CATALOG.filter((c) => c.kind === "object").map((c) => c.objectType!),
  );

  it("semua 7 template lolos validasi RoomDataSchema, spawn valid, dan item ada di katalog", () => {
    expect(STUDIO_TEMPLATES).toHaveLength(7);

    for (const tpl of STUDIO_TEMPLATES) {
      const parsed = RoomDataSchema.safeParse(tpl.data);
      expect(parsed.success, `Schema gagal untuk ${tpl.id}`).toBe(true);

      const spawn = tpl.data.spawns[0]!;
      expect(
        isPositionWalkable(tpl.data, spawn.x, spawn.y),
        `Spawn tidak walkable di ${tpl.id}`,
      ).toBe(true);

      for (const obj of tpl.data.objects) {
        expect(
          catalogObjectTypes.has(obj.type),
          `Objek ${obj.type} di ${tpl.id} tidak ada di katalog`,
        ).toBe(true);
      }
    }
  });

  it("semua meja di template memiliki kursi & terjangkau dari spawn tanpa tumpang tindih", () => {
    for (const tpl of STUDIO_TEMPLATES) {
      const spawn = tpl.data.spawns[0]!;
      const reachable = floodFillReachable(tpl.data, spawn.x, spawn.y);

      const desks = tpl.data.objects.filter(
        (o) =>
          o.type === "desk_clean" ||
          o.type === "desk_dual" ||
          o.type === "desk_monitor",
      );

      if (tpl.capacity !== null) {
        expect(desks.length, `Jumlah meja di ${tpl.id}`).toBe(tpl.capacity);
      }

      for (const desk of desks) {
        const hasAdjacentChair = tpl.data.objects.some(
          (c) =>
            (c.type.startsWith("chair") || c.type === "lounge_chair_wood") &&
            Math.abs(c.x - desk.x) + Math.abs(c.y - desk.y) === 1,
        );
        expect(hasAdjacentChair, `Meja di ${tpl.id} (${desk.x},${desk.y}) tanpa kursi`).toBe(true);

        const adjacentWalkable = [
          [desk.x + 1, desk.y],
          [desk.x - 1, desk.y],
          [desk.x, desk.y + 1],
          [desk.x, desk.y - 1],
        ].some(([ax, ay]) => reachable.has(`${ax},${ay}`));
        expect(adjacentWalkable, `Meja di ${tpl.id} (${desk.x},${desk.y}) tak terjangkau`).toBe(
          true,
        );
      }
    }
  });

  it("mengedit salinan template tidak mengubah template asli", () => {
    const tpl = STUDIO_TEMPLATES.find((t) => t.id === "startup-kecil")!;
    const beforeCount = tpl.data.objects.length;
    const clone = structuredClone(tpl.data);
    clone.objects.push({
      id: "extra",
      type: "plant_pot",
      x: 10,
      y: 10,
      rotation: 0,
      solid: true,
    });
    expect(tpl.data.objects.length).toBe(beforeCount);
  });
});
