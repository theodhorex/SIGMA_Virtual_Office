import type { RoomData } from "@virtual-office/shared";

export type LayoutRoomType = "meeting" | "team" | "desk" | "lounge" | "corridor";
export type LayoutCell = `${number},${number}`;

export interface LayoutRoom {
  id: string;
  name: string;
  type: LayoutRoomType;
  cells: LayoutCell[];
  floorId: string;
  walled: boolean;
  maxOccupancy?: number;
}

export interface LayoutDoor {
  id: string;
  cell: LayoutCell;
  side: "N" | "W";
}

export interface LayoutPlacedObject {
  id: string;
  catalogId: string;
  x: number;
  y: number;
  rotation: 0 | 90 | 180 | 270;
}

export interface Layout {
  schemaVersion: 1;
  id: string;
  name: string;
  width: number;
  height: number;
  rooms: LayoutRoom[];
  doors: LayoutDoor[];
  objects: LayoutPlacedObject[];
}

export interface AutoWallEdge {
  cell: LayoutCell;
  side: "N" | "W";
}

export interface LayoutValidationIssue {
  level: "error" | "warning";
  message: string;
  x?: number;
  y?: number;
}

export interface LayoutCommand {
  label: string;
  do: (layout: Layout) => Layout;
  undo: (layout: Layout) => Layout;
}

export function toCell(x: number, y: number): LayoutCell {
  return `${x},${y}`;
}

export function parseCell(cell: LayoutCell): { x: number; y: number } {
  const [xs, ys] = cell.split(",");
  return { x: Number(xs), y: Number(ys) };
}

export function buildCellRoomMap(layout: Layout): Map<LayoutCell, LayoutRoom> {
  const map = new Map<LayoutCell, LayoutRoom>();
  for (const room of layout.rooms) {
    for (const c of room.cells) {
      map.set(c, room);
    }
  }
  return map;
}

/**
 * Menghitung dinding otomatis berdasarkan perbedaan kepemilikan petak antar ruangan.
 * `wall = roomAt(a) !== roomAt(b) && (isWalled(roomAt(a)) || isWalled(roomAt(b)))`
 */
export function computeAutoWalls(layout: Layout): AutoWallEdge[] {
  const cellMap = buildCellRoomMap(layout);
  const edges: AutoWallEdge[] = [];

  for (let y = 0; y < layout.height; y++) {
    for (let x = 0; x < layout.width; x++) {
      const curr = toCell(x, y);
      const rCurr = cellMap.get(curr);

      // Tepi Utara (N): antara (x, y) dan (x, y - 1)
      if (y > 0) {
        const north = toCell(x, y - 1);
        const rNorth = cellMap.get(north);
        if (rCurr !== rNorth && (rCurr?.walled || rNorth?.walled)) {
          edges.push({ cell: curr, side: "N" });
        }
      } else if (rCurr?.walled) {
        edges.push({ cell: curr, side: "N" });
      }

      // Tepi Barat (W): antara (x, y) dan (x - 1, y)
      if (x > 0) {
        const west = toCell(x - 1, y);
        const rWest = cellMap.get(west);
        if (rCurr !== rWest && (rCurr?.walled || rWest?.walled)) {
          edges.push({ cell: curr, side: "W" });
        }
      } else if (rCurr?.walled) {
        edges.push({ cell: curr, side: "W" });
      }
    }
  }

  return edges;
}

/** Menghapus pintu yang dindingnya sudah hilang. */
export function pruneOrphanDoors(layout: Layout): Layout {
  const walls = new Set(computeAutoWalls(layout).map((w) => `${w.cell}:${w.side}`));
  return {
    ...layout,
    doors: layout.doors.filter((d) => walls.has(`${d.cell}:${d.side}`)),
  };
}

/** Membuat ruangan persegi baru (minimum 2x2, tidak tumpang tindih). */
export function createRoomFromRect(
  layout: Layout,
  params: {
    id: string;
    name: string;
    type: LayoutRoomType;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    floorId?: string;
    walled?: boolean;
  },
): { layout: Layout; error?: string } {
  const minX = Math.max(0, Math.min(params.x0, params.x1));
  const maxX = Math.min(layout.width - 1, Math.max(params.x0, params.x1));
  const minY = Math.max(0, Math.min(params.y0, params.y1));
  const maxY = Math.min(layout.height - 1, Math.max(params.y0, params.y1));

  if (maxX - minX + 1 < 2 || maxY - minY + 1 < 2) {
    return { layout, error: "Ukuran ruangan minimal 2 x 2 petak." };
  }

  const occupied = buildCellRoomMap(layout);
  const cells: LayoutCell[] = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const c = toCell(x, y);
      if (occupied.has(c)) {
        return { layout, error: "Ruangan tidak boleh tumpang tindih dengan ruangan lain." };
      }
      cells.push(c);
    }
  }

  const newRoom: LayoutRoom = {
    id: params.id,
    name: params.name,
    type: params.type,
    cells,
    floorId: params.floorId ?? (params.type === "meeting" ? "3" : "1"),
    walled: params.walled ?? params.type === "meeting",
  };

  return {
    layout: pruneOrphanDoors({
      ...layout,
      rooms: [...layout.rooms, newRoom],
    }),
  };
}

/** Menghapus petak dari ruangan; jika memecah konektivitas ruangan, pecah menjadi ruangan baru. */
export function eraseCellFromRooms(layout: Layout, cell: LayoutCell): Layout {
  const nextRooms: LayoutRoom[] = [];
  for (const room of layout.rooms) {
    if (!room.cells.includes(cell)) {
      nextRooms.push(room);
      continue;
    }
    const remaining = room.cells.filter((c) => c !== cell);
    if (remaining.length === 0) continue;

    // Cek komponen terhubung (BFS)
    const remainingSet = new Set(remaining);
    const visited = new Set<LayoutCell>();
    const components: LayoutCell[][] = [];

    for (const start of remaining) {
      if (visited.has(start)) continue;
      const comp: LayoutCell[] = [];
      const queue: LayoutCell[] = [start];
      visited.add(start);
      while (queue.length > 0) {
        const curr = queue.shift()!;
        comp.push(curr);
        const { x, y } = parseCell(curr);
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const nb = toCell(x + dx, y + dy);
          if (remainingSet.has(nb) && !visited.has(nb)) {
            visited.add(nb);
            queue.push(nb);
          }
        }
      }
      components.push(comp);
    }

    components.forEach((comp, idx) => {
      nextRooms.push({
        ...room,
        id: idx === 0 ? room.id : `${room.id}-split-${idx}`,
        cells: comp,
      });
    });
  }

  const { x, y } = parseCell(cell);
  return pruneOrphanDoors({
    ...layout,
    rooms: nextRooms,
    objects: layout.objects.filter((o) => !(o.x === x && o.y === y)),
  });
}

/** Memasang pintu pada tepi berdinding. */
export function placeDoorOnEdge(
  layout: Layout,
  edge: AutoWallEdge,
): { layout: Layout; error?: string } {
  const walls = computeAutoWalls(layout);
  const hasWall = walls.some((w) => w.cell === edge.cell && w.side === edge.side);
  if (!hasWall) {
    return { layout, error: "Pintu hanya bisa dipasang pada tepi yang berdinding." };
  }
  const exists = layout.doors.some((d) => d.cell === edge.cell && d.side === edge.side);
  if (exists) return { layout };
  return {
    layout: {
      ...layout,
      doors: [
        ...layout.doors,
        { id: `door-${edge.cell}-${edge.side}`, cell: edge.cell, side: edge.side },
      ],
    },
  };
}

/** Validasi sebelum Publish menggunakan flood fill (memperhitungkan dinding, pintu, objek solid). */
export function validateLayoutBeforePublish(
  layout: Layout,
  memberCount = 4,
): LayoutValidationIssue[] {
  const issues: LayoutValidationIssue[] = [];
  const spawns = layout.objects.filter((o) => o.catalogId === "fx_spawn");
  if (spawns.length === 0) {
    issues.push({
      level: "error",
      message: "Minimal harus ada satu titik Spawn di peta.",
    });
    return issues;
  }

  // Cek objek di luar peta atau bertumpuk
  const solidPositions = new Set<LayoutCell>();
  for (const obj of layout.objects) {
    if (obj.x < 0 || obj.y < 0 || obj.x >= layout.width || obj.y >= layout.height) {
      issues.push({
        level: "error",
        message: `Objek ${obj.catalogId} berada di luar batas peta.`,
        x: obj.x,
        y: obj.y,
      });
      continue;
    }
    const key = toCell(obj.x, obj.y);
    if (obj.catalogId !== "chair" && obj.catalogId !== "fx_spawn") {
      if (solidPositions.has(key)) {
        issues.push({
          level: "error",
          message: `Terdapat tumpang tindih objek di (${obj.x}, ${obj.y}).`,
          x: obj.x,
          y: obj.y,
        });
      }
      solidPositions.add(key);
    }
  }

  // Flood fill dari spawn pertama
  const wallSet = new Set(computeAutoWalls(layout).map((w) => `${w.cell}:${w.side}`));
  const doorSet = new Set(layout.doors.map((d) => `${d.cell}:${d.side}`));
  const cellMap = buildCellRoomMap(layout);

  const canStepEdge = (x1: number, y1: number, x2: number, y2: number): boolean => {
    if (x2 < 0 || y2 < 0 || x2 >= layout.width || y2 >= layout.height) return false;
    let key = "";
    if (x2 === x1 && y2 === y1 - 1) key = `${toCell(x1, y1)}:N`;
    else if (x2 === x1 && y2 === y1 + 1) key = `${toCell(x2, y2)}:N`;
    else if (x2 === x1 - 1 && y2 === y1) key = `${toCell(x1, y1)}:W`;
    else if (x2 === x1 + 1 && y2 === y1) key = `${toCell(x2, y2)}:W`;
    if (wallSet.has(key) && !doorSet.has(key)) return false;
    return true;
  };

  const start = spawns[0]!;
  const visited = new Set<LayoutCell>([toCell(start.x, start.y)]);
  const queue: Array<[number, number]> = [[start.x, start.y]];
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
      const nb = toCell(nx, ny);
      if (visited.has(nb)) continue;
      if (!canStepEdge(cx, cy, nx, ny)) continue;
      if (solidPositions.has(nb)) continue;
      visited.add(nb);
      queue.push([nx, ny]);
    }
  }

  for (const room of layout.rooms) {
    const reachable = room.cells.some((c) => visited.has(c));
    if (!reachable && room.cells.length > 0) {
      const first = parseCell(room.cells[0]!);
      issues.push({
        level: "error",
        message: `Ruangan "${room.name}" tidak terjangkau dari titik Spawn.`,
        x: first.x,
        y: first.y,
      });
    }
    if (room.type === "meeting") {
      const hasChair = layout.objects.some(
        (o) =>
          o.catalogId.includes("chair") &&
          cellMap.get(toCell(o.x, o.y))?.id === room.id,
      );
      if (!hasChair && room.cells.length > 0) {
        const first = parseCell(room.cells[0]!);
        issues.push({
          level: "warning",
          message: `Ruang rapat "${room.name}" belum memiliki kursi.`,
          x: first.x,
          y: first.y,
        });
      }
    }
  }

  const deskCount = layout.objects.filter((o) => o.catalogId.includes("desk")).length;
  if (deskCount < memberCount) {
    issues.push({
      level: "warning",
      message: `Jumlah meja (${deskCount}) kurang dari jumlah anggota (${memberCount}).`,
    });
  }

  return issues;
}

/** Stack Undo/Redo berbasis Command dengan kapasitas minimal 100 langkah. */
export class LayoutCommandHistory {
  private undoStack: LayoutCommand[] = [];
  private redoStack: LayoutCommand[] = [];
  private readonly maxSteps: number;

  constructor(maxSteps = 100) {
    this.maxSteps = Math.max(100, maxSteps);
  }

  execute(layout: Layout, cmd: LayoutCommand): Layout {
    const next = cmd.do(structuredClone(layout));
    this.undoStack.push(cmd);
    if (this.undoStack.length > this.maxSteps) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    return next;
  }

  undo(layout: Layout): Layout {
    const cmd = this.undoStack.pop();
    if (!cmd) return layout;
    this.redoStack.push(cmd);
    return cmd.undo(structuredClone(layout));
  }

  redo(layout: Layout): Layout {
    const cmd = this.redoStack.pop();
    if (!cmd) return layout;
    this.undoStack.push(cmd);
    return cmd.do(structuredClone(layout));
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }
}

/** Mengubah Layout Maker JSON menjadi RoomData yang kompatibel dengan kanvas /office. */
export function layoutToRoomData(layout: Layout): RoomData {
  const w = layout.width;
  const h = layout.height;
  const floor = Array.from({ length: w * h }, () => 1);
  const wall = Array.from({ length: w * h }, () => 0);

  for (const room of layout.rooms) {
    const fid = Number(room.floorId) || 1;
    for (const c of room.cells) {
      const { x, y } = parseCell(c);
      if (x >= 0 && y >= 0 && x < w && y < h) {
        floor[y * w + x] = fid;
      }
    }
  }

  const doorSet = new Set(layout.doors.map((d) => `${d.cell}:${d.side}`));
  for (const edge of computeAutoWalls(layout)) {
    if (doorSet.has(`${edge.cell}:${edge.side}`)) continue;
    const { x, y } = parseCell(edge.cell);
    if (x >= 0 && y >= 0 && x < w && y < h) {
      wall[y * w + x] = 1;
    }
  }

  const spawns: RoomData["spawns"] = [];
  const objects: RoomData["objects"] = [];
  for (const o of layout.objects) {
    if (o.catalogId === "fx_spawn") {
      spawns.push({ x: o.x, y: o.y });
    } else {
      const type = o.catalogId.replace(/^obj_/, "");
      objects.push({
        id: o.id,
        type,
        x: o.x,
        y: o.y,
        rotation: o.rotation,
        solid: !type.startsWith("chair"),
      });
    }
  }

  if (spawns.length === 0) spawns.push({ x: 2, y: 2 });

  const zones: RoomData["zones"] = layout.rooms
    .filter((r) => r.cells.length > 0)
    .map((r) => {
      const coords = r.cells.map(parseCell);
      const minX = Math.min(...coords.map((c) => c.x));
      const maxX = Math.max(...coords.map((c) => c.x));
      const minY = Math.min(...coords.map((c) => c.y));
      const maxY = Math.max(...coords.map((c) => c.y));
      return {
        id: r.id,
        name: r.name,
        type:
          r.type === "meeting"
            ? "meeting_room"
            : r.type === "team"
              ? "team"
              : "private",
        x: minX,
        y: minY,
        w: maxX - minX + 1,
        h: maxY - minY + 1,
        capacity: r.maxOccupancy,
      };
    });

  return {
    size: { w, h },
    tiles: { floor, wall },
    objects,
    zones,
    spawns,
    portals: [],
  };
}
