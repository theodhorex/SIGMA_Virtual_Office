import type { RoomData } from "@virtual-office/shared";
import type { StudioCatalogItem } from "./studio-catalog";

export type StudioTool =
  | { mode: "select"; selectedId: string | null }
  | { mode: "place"; catalogId: string; rotation: 0 | 90 | 180 | 270 }
  | { mode: "erase" };

export const IDLE_TOOL: StudioTool = { mode: "select", selectedId: null };

export function rotatePlaceTool(tool: StudioTool): StudioTool {
  if (tool.mode !== "place") return tool;
  const next = (((tool.rotation + 90) % 360) as 0 | 90 | 180 | 270);
  return { ...tool, rotation: next };
}

export function toggleCatalogTool(tool: StudioTool, catalogId: string): StudioTool {
  if (tool.mode === "place" && tool.catalogId === catalogId) {
    return IDLE_TOOL;
  }
  return { mode: "place", catalogId, rotation: 0 };
}

export function canPlaceCatalogItem(
  room: RoomData,
  item: StudioCatalogItem,
  x: number,
  y: number,
): { valid: boolean; reason?: string } {
  if (x < 0 || y < 0 || x >= room.size.w || y >= room.size.h) {
    return { valid: false, reason: "Di luar batas peta" };
  }

  const idx = y * room.size.w + x;
  const wallId = room.tiles.wall[idx] ?? 0;

  if (item.kind === "object") {
    if (wallId !== 0) {
      return { valid: false, reason: "Tidak bisa menaruh di atas dinding" };
    }
    if (item.solid) {
      const blockingObj = room.objects.find((o) => o.solid && o.x === x && o.y === y);
      if (blockingObj) {
        return { valid: false, reason: "Bertumpuk dengan objek solid" };
      }
    }
  }

  return { valid: true };
}
