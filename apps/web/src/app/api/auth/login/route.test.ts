import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUniqueMock } = vi.hoisted(() => ({
  findUniqueMock: vi.fn(),
}));

vi.mock("@virtual-office/db", () => ({
  prisma: {
    user: {
      findUnique: findUniqueMock,
    },
  },
}));

import { hashPassword } from "@/lib/auth";
import { resetRateLimitBuckets } from "@/lib/rate-limit";
import { POST } from "./route.js";

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
    resetRateLimitBuckets();
  });

  it("tidak membocorkan apakah email terdaftar saat gagal login", async () => {
    findUniqueMock.mockResolvedValueOnce(null);
    const reqUnknown = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "tidakada@kantor.local",
        password: "Password123!",
      }),
    });
    const resUnknown = await POST(reqUnknown);
    const bodyUnknown = (await resUnknown.json()) as { error: string };

    const validHash = await hashPassword("Benar123!");
    findUniqueMock.mockResolvedValueOnce({
      id: "u1",
      email: "ada@kantor.local",
      displayName: "Ada",
      role: "MEMBER",
      isActive: true,
      passwordHash: validHash,
    });
    const reqWrongPass = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "ada@kantor.local",
        password: "SalahPassword!",
      }),
    });
    const resWrongPass = await POST(reqWrongPass);
    const bodyWrongPass = (await resWrongPass.json()) as { error: string };

    expect(resUnknown.status).toBe(401);
    expect(resWrongPass.status).toBe(401);
    expect(bodyUnknown.error).toBe(bodyWrongPass.error);
  });

  it("menyetel cookie sesi httpOnly saat kredensial valid", async () => {
    const validHash = await hashPassword("Benar123!");
    findUniqueMock.mockResolvedValueOnce({
      id: "u1",
      email: "ada@kantor.local",
      displayName: "Ada",
      role: "MEMBER",
      isActive: true,
      passwordHash: validHash,
    });

    const req = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "ada@kantor.local",
        password: "Benar123!",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("vo_session=");
    expect(setCookie.toLowerCase()).toContain("httponly");
  });
});
