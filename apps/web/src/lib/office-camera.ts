import { TILE_SIZE } from "@virtual-office/shared";

export const MIN_OFFICE_ZOOM = 0.16;
export const MAX_OFFICE_ZOOM = 2.2;

export function fitOfficeZoom(width: number, height: number, room: { w: number; h: number }) {
  const availableWidth = width - Math.min(width * 0.08, 72);
  const availableHeight = height - Math.min(height * 0.14, 104);
  const fitted = Math.min(availableWidth / (room.w * TILE_SIZE), availableHeight / (room.h * TILE_SIZE));
  return Math.max(MIN_OFFICE_ZOOM, Math.min(MAX_OFFICE_ZOOM, Math.floor(fitted * 100) / 100));
}
