import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  requireAuthMock,
  itemFindUniqueMock,
  userItemFindUniqueMock,
  userItemCreateMock,
  coinAggregateMock,
  coinCreateMock,
} = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  itemFindUniqueMock: vi.fn(),
  userItemFindUniqueMock: vi.fn(),
  userItemCreateMock: vi.fn(),
  coinAggregateMock: vi.fn(),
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
    item: { findUnique: itemFindUniqueMock },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        userItem: {
          findUnique: userItemFindUniqueMock,
          create: userItemCreateMock,
        },
        coinTransaction: {
          aggregate: coinAggregateMock,
          create: coinCreateMock,
        },
      }),
  },
}));

import { POST } from "./route.js";

describe("POST /api/shop/buy", () => {
  beforeEach(() => {
    requireAuthMock.mockReset();
    itemFindUniqueMock.mockReset();
    userItemFindUniqueMock.mockReset();
    userItemCreateMock.mockReset();
    coinAggregateMock.mockReset();
    coinCreateMock.mockReset();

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
  });

  it("menolak pembelian bila saldo koin tidak mencukupi (saldo tidak boleh negatif)", async () => {
    itemFindUniqueMock.mockResolvedValue({
      id: "item-crown",
      name: "Mahkota Emas",
      price: 80,
      assetKey: "crown",
      slot: "ACCESSORY",
      isActive: true,
    });
    userItemFindUniqueMock.mockResolvedValue(null);
    coinAggregateMock.mockResolvedValue({ _sum: { amount: 20 } });

    const req = new NextRequest("http://localhost:3000/api/shop/buy", {
      method: "POST",
      body: JSON.stringify({ itemId: "item-crown" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(userItemCreateMock).not.toHaveBeenCalled();
    expect(coinCreateMock).not.toHaveBeenCalled();
  });

  it("memotong koin dan memberikan kepemilikan item secara atomik bila saldo cukup", async () => {
    itemFindUniqueMock.mockResolvedValue({
      id: "item-scarf",
      name: "Syal Merah Hangat",
      price: 25,
      assetKey: "scarf",
      slot: "ACCESSORY",
      isActive: true,
    });
    userItemFindUniqueMock.mockResolvedValue(null);
    coinAggregateMock.mockResolvedValue({ _sum: { amount: 50 } });
    userItemCreateMock.mockResolvedValue({ id: "ui-1" });
    coinCreateMock.mockResolvedValue({ id: "tx-1" });

    const req = new NextRequest("http://localhost:3000/api/shop/buy", {
      method: "POST",
      body: JSON.stringify({ itemId: "item-scarf" }),
    });

    const res = await POST(req);
    const body = (await res.json()) as { ok: boolean; newBalance: number };
    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.newBalance).toBe(25);
    expect(coinCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          amount: -25,
          source: "SHOP_PURCHASE",
        }),
      }),
    );
  });
});
