import { describe, expect, it } from "vitest";
import { TILE_SIZE } from "@virtual-office/shared";
import { fitOfficeZoom, MAX_OFFICE_ZOOM, MIN_OFFICE_ZOOM } from "./office-camera";

describe("fitOfficeZoom", () => {
  it("fits the full room on desktop and on a narrow viewport", () => {
    const room = { w: 44, h: 29 };
    for (const [width, height] of [[1400, 820], [340, 750]] as const) {
      const zoom = fitOfficeZoom(width, height, room);
      expect(room.w * TILE_SIZE * zoom).toBeLessThan(width);
      expect(room.h * TILE_SIZE * zoom).toBeLessThan(height);
    }
  });

  it("keeps the fitted zoom within the camera limits", () => {
    expect(fitOfficeZoom(0, 0, { w: 44, h: 29 })).toBe(MIN_OFFICE_ZOOM);
    expect(fitOfficeZoom(1800, 1000, { w: 5, h: 5 })).toBe(MAX_OFFICE_ZOOM);
  });
});
