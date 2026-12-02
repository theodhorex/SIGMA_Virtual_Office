import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookieGetMock, findUniqueMock } = vi.hoisted(() => ({
  cookieGetMock: vi.fn(),
  findUniqueMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: cookieGetMock,
  })),
}));

vi.mock("@virtual-office/db", () => ({
  prisma: {
    user: {
      findUnique: findUniqueMock,
    },
  },
}));

import {
  hashPassword,
  requireAdmin,
  requireAuth,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "./auth.js";

describe("auth utilities & access control", () => {
  beforeEach(() => {
    cookieGetMock.mockReset();
    findUniqueMock.mockReset();
  });

  it("melakukan hash dan verifikasi password dengan bcrypt", async () => {
    const hash = await hashPassword("Rahasia123!");
    expect(hash).not.toBe("Rahasia123!");
    expect(await verifyPassword("Rahasia123!", hash)).toBe(true);
    expect(await verifyPassword("Salah123!", hash)).toBe(false);
  });

  it("menandatangani dan memverifikasi session token", async () => {
    const token = await signSessionToken({ sub: "user-1", role: "MEMBER" });
    const parsed = await verifySessionToken(token);
    expect(parsed).toEqual({ sub: "user-1", role: "MEMBER" });
    expect(await verifySessionToken("token-rusak")).toBeNull();
  });

  it("menolak akses jika tidak ada sesi (401)", async () => {
    cookieGetMock.mockReturnValue(undefined);
    const result = await requireAuth();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(401);
    }
  });

  it("menolak akses jika akun dinonaktifkan (401)", async () => {
    const token = await signSessionToken({ sub: "user-2", role: "MEMBER" });
    cookieGetMock.mockReturnValue({ value: token });
    findUniqueMock.mockResolvedValue({
      id: "user-2",
      email: "nonaktif@kantor.local",
      displayName: "Nonaktif",
      role: "MEMBER",
      isActive: false,
    });

    const result = await requireAuth();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(401);
    }
  });

  it("menolak Member mengakses endpoint Admin (403)", async () => {
    const token = await signSessionToken({ sub: "user-3", role: "MEMBER" });
    cookieGetMock.mockReturnValue({ value: token });
    findUniqueMock.mockResolvedValue({
      id: "user-3",
      email: "member@kantor.local",
      displayName: "Member Biasa",
      role: "MEMBER",
      isActive: true,
    });

    const result = await requireAdmin();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(403);
    }
  });

  it("mengizinkan Admin aktif mengakses endpoint Admin", async () => {
    const token = await signSessionToken({ sub: "admin-1", role: "ADMIN" });
    cookieGetMock.mockReturnValue({ value: token });
    findUniqueMock.mockResolvedValue({
      id: "admin-1",
      email: "admin@kantor.local",
      displayName: "Admin Kantor",
      role: "ADMIN",
      isActive: true,
    });

    const result = await requireAdmin();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.user.role).toBe("ADMIN");
    }
  });
});
