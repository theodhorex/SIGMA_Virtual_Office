import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  requireAuthMock,
  questFindUniqueMock,
  updateManyMock,
  coinCreateMock,
} = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  questFindUniqueMock: vi.fn(),
  updateManyMock: vi.fn(),
  coinCreateMock: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  requireAuth: requireAuthMock,
}));

vi.mock("@virtual-office/db", () => ({
  Prisma: {
    PrismaClientKnownRequestError: class extends Error {
      code = "P2002";
    },
  },
  prisma: {
    quest: { findUnique: questFindUniqueMock },
    coinTransaction: { create: coinCreateMock },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        questProgress: { updateMany: updateManyMock },
      }),
  },
}));

import { POST } from "./route.js";

describe("POST /api/quests/[id]/claim", () => {
  beforeEach(() => {
    requireAuthMock.mockReset();
    questFindUniqueMock.mockReset();
    updateManyMock.mockReset();
    coinCreateMock.mockReset();
  });

  it("klaim paralel hanya menghasilkan satu transaksi koin", async () => {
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

    questFindUniqueMock.mockResolvedValue({
      id: "quest-1",
      title: "Login Harian",
      reward: 10,
      period: "DAILY",
      isActive: true,
    });

    let claimedOnce = false;
    updateManyMock.mockImplementation(async () => {
      if (!claimedOnce) {
        claimedOnce = true;
        return { count: 1 };
      }
      return { count: 0 };
    });

    coinCreateMock.mockResolvedValue({ id: "tx-1" });

    const req1 = new NextRequest("http://localhost:3000/api/quests/quest-1/claim", {
      method: "POST",
    });
    const req2 = new NextRequest("http://localhost:3000/api/quests/quest-1/claim", {
      method: "POST",
    });

    const [res1, res2] = await Promise.all([
      POST(req1, { params: Promise.resolve({ id: "quest-1" }) }),
      POST(req2, { params: Promise.resolve({ id: "quest-1" }) }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 409]);
    expect(coinCreateMock).toHaveBeenCalledTimes(1);
  });
});
