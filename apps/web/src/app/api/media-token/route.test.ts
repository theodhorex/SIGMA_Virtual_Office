import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAuthMock, roomFindFirstMock, userFindUniqueMock } = vi.hoisted(
  () => ({
    requireAuthMock: vi.fn(),
    roomFindFirstMock: vi.fn(),
    userFindUniqueMock: vi.fn(),
  }),
);

vi.mock("@/lib/auth", () => ({
  requireAuth: requireAuthMock,
}));

vi.mock("@virtual-office/db", () => ({
  prisma: {
    room: { findFirst: roomFindFirstMock },
    user: { findUnique: userFindUniqueMock },
  },
}));

import { POST } from "./route.js";

describe("POST /api/media-token (PRX-3 zona privat)", () => {
  beforeEach(() => {
    requireAuthMock.mockReset();
    roomFindFirstMock.mockReset();
    userFindUniqueMock.mockReset();

    requireAuthMock.mockResolvedValue({
      ok: true,
      user: {
        id: "user-1",
        email: "u@kantor.local",
        displayName: "U1",
        role: "MEMBER",
        isActive: true,
      },
    });

    roomFindFirstMock.mockResolvedValue({
      id: "room-lobby",
      publishedVersion: {
        data: {
          size: { w: 20, h: 20 },
          tiles: {
            floor: Array.from({ length: 400 }, () => 1),
            wall: Array.from({ length: 400 }, () => 0),
          },
          objects: [],
          zones: [{ id: "ruang-rapat", type: "private", x: 5, y: 1, w: 5, h: 6 }],
          spawns: [{ x: 12, y: 5 }],
          portals: [],
        },
      },
    });
  });

  it("menolak token zona privat bila posisi berada di luar zona (403)", async () => {
    userFindUniqueMock.mockResolvedValue({
      lastRoomId: "room-lobby",
      lastX: 12,
      lastY: 5,
    });

    const req = new NextRequest("http://localhost:3000/api/media-token", {
      method: "POST",
      body: JSON.stringify({
        roomId: "lobby",
        zoneId: "ruang-rapat",
        x: 12,
        y: 5,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it("mengizinkan ruang media zona privat bila posisi berada di dalam zona", async () => {
    userFindUniqueMock.mockResolvedValue({
      lastRoomId: "room-lobby",
      lastX: 7,
      lastY: 3,
    });

    const req = new NextRequest("http://localhost:3000/api/media-token", {
      method: "POST",
      body: JSON.stringify({
        roomId: "lobby",
        zoneId: "ruang-rapat",
        x: 7,
        y: 3,
      }),
    });

    const res = await POST(req);
    const body = (await res.json()) as { roomName: string };
    expect(res.status).toBe(200);
    expect(body.roomName).toBe("office-private:room-lobby:ruang-rapat");
  });
});
