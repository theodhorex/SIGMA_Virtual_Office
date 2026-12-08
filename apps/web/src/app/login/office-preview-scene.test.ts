import { expect, it } from "vitest";
import { isPositionWalkable } from "@virtual-office/domain";
import { STUDIO_TEMPLATES } from "@/lib/studio-templates";
import { officePreviewCamera, officePreviewPoses, officePreviewRoutes, officePreviewSubtitle } from "./office-preview-scene";

it("keeps the login preview cast on walkable tiles as the routes repeat", () => {
  const room = STUDIO_TEMPLATES.find((template) => template.id === "fokus-privat")!.data;

  for (const { stops } of officePreviewRoutes) {
    for (const [index, [x, y]] of stops.entries()) {
      const [nextX, nextY] = stops[(index + 1) % stops.length]!;
      expect(x === nextX || y === nextY).toBe(true);
      expect(x !== nextX || y !== nextY).toBe(true);
    }
  }

  const tileKeys = new Set<string>();
  for (let frame = 0; frame < 60 * 30; frame++) {
    const poses = officePreviewPoses(frame / 30);
    expect(poses).toHaveLength(12);
    for (const { x, y } of poses) {
      if (!isPositionWalkable(room, x, y)) tileKeys.add(`${x.toFixed(2)},${y.toFixed(2)}`);
    }
  }
  expect([...tileKeys], "blocked tiles crossed by preview avatars").toEqual([]);
});

it("returns to the wide shot and keeps the camera within the map at every zoom", () => {
  expect(officePreviewCamera(20)).toEqual(officePreviewCamera(0));
  expect(officePreviewCamera(6).zoom).toBeGreaterThan(1.6);

  for (let frame = 0; frame < 20 * 30; frame++) {
    const { x, y, zoom } = officePreviewCamera(frame / 30);
    expect(x).toBeGreaterThanOrEqual(1 - zoom);
    expect(y).toBeGreaterThanOrEqual(1 - zoom);
    expect(x).toBeLessThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(0);
  }
});

it("matches captions to the camera stops and restarts them on the next loop", () => {
  expect(officePreviewSubtitle(0)).toContain("Yuk, keliling");
  expect(officePreviewSubtitle(6)).toContain("taman koi");
  expect(officePreviewSubtitle(10)).toContain("bilik kerja");
  expect(officePreviewSubtitle(15)).toContain("ruang rapat kaca");
  expect(officePreviewSubtitle(19)).toBeUndefined();
  expect(officePreviewSubtitle(20)).toEqual(officePreviewSubtitle(0));
});
