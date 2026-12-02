"use client";

import { useCallback, useEffect, useState } from "react";

interface ShopItemRow {
  id: string;
  slot: string;
  name: string;
  price: number;
  assetKey: string;
  owned: boolean;
}

export function ShopModal({
  onClose,
  onPurchased,
}: {
  onClose: () => void;
  onPurchased: () => void;
}) {
  const [items, setItems] = useState<ShopItemRow[]>([]);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadShop = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/shop/items");
      const data = (await res.json()) as {
        balance?: number;
        items?: ShopItemRow[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Gagal memuat toko.");
        return;
      }
      setBalance(data.balance ?? 0);
      setItems(data.items ?? []);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShop();
  }, [loadShop]);

  async function handleBuy(item: ShopItemRow) {
    setBuyingId(item.id);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/shop/buy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: item.id }),
      });
      const data = (await res.json()) as {
        newBalance?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Gagal membeli item.");
        return;
      }
      setMessage(`Berhasil membeli ${item.name}! Kamu bisa memakainya di menu Avatar.`);
      onPurchased();
      await loadShop();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setBuyingId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">Toko Item Avatar</h2>
            <p className="text-xs text-amber-300">Saldo kamu: {balance} Koin</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            Tutup
          </button>
        </div>

        {error ? (
          <p className="mt-3 rounded border border-rose-500/40 bg-rose-950/50 p-2 text-xs text-rose-200">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="mt-3 rounded border border-emerald-500/40 bg-emerald-950/50 p-2 text-xs text-emerald-200">
            {message}
          </p>
        ) : null}

        {loading ? (
          <p className="mt-4 text-sm text-slate-400">Memuat katalog...</p>
        ) : items.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">Belum ada item di toko.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950 p-4"
              >
                <div>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                    {item.slot}
                  </span>
                  <h3 className="mt-2 font-semibold text-white">{item.name}</h3>
                  <p className="mt-1 text-xs font-medium text-amber-300">
                    {item.price} Koin
                  </p>
                </div>

                <div className="mt-4">
                  {item.owned ? (
                    <span className="inline-block w-full rounded-lg border border-emerald-500/40 bg-emerald-950/40 py-1.5 text-center text-xs font-semibold text-emerald-300">
                      Sudah Dimiliki
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={buyingId === item.id || balance < item.price}
                      onClick={() => void handleBuy(item)}
                      className="w-full rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {buyingId === item.id
                        ? "Memproses..."
                        : balance < item.price
                          ? "Koin Kurang"
                          : "Beli Item"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
