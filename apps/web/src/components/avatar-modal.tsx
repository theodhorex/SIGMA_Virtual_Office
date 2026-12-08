"use client";

import { useEffect, useRef, useState } from "react";
import type { AvatarConfigInput, Direction } from "@virtual-office/shared";
import { drawLayeredAvatarFrame } from "@/lib/avatar-sprites";

interface AvatarModalProps {
  initialAvatar: AvatarConfigInput;
  onClose: () => void;
  onSaved: (avatar: AvatarConfigInput) => void;
}

type CategoryTab = "skins" | "body" | "hair" | "top" | "bottom" | "accessory";

interface SkinPreset {
  id: string;
  name: string;
  badge?: string;
  config: AvatarConfigInput;
}

const SKIN_PRESETS: SkinPreset[] = [
  {
    id: "classic-dev",
    name: "Classic Dev",
    config: { body: "body-1", hair: "hair-1", top: "top-1", bottom: "bottom-1", accessory: "none", customSkin: null },
  },
  {
    id: "cyber-gamer",
    name: "Cyber Gamer",
    badge: "Musiman",
    config: { body: "body-2", hair: "hair-3", top: "top-2", bottom: "bottom-3", accessory: "headset", customSkin: null },
  },
  {
    id: "autumn-cozy",
    name: "Autumn Cozy",
    badge: "Musiman",
    config: { body: "body-2", hair: "hair-2", top: "top-3", bottom: "bottom-4", accessory: "glasses", customSkin: null },
  },
  {
    id: "neon-pop",
    name: "Neon Studio",
    badge: "Musiman",
    config: { body: "body-3", hair: "hair-4", top: "top-4", bottom: "bottom-1", accessory: "hat", customSkin: null },
  },
  {
    id: "forest-ranger",
    name: "Forest Explorer",
    config: { body: "body-3", hair: "hair-2", top: "top-1", bottom: "bottom-4", accessory: "hat", customSkin: null },
  },
  {
    id: "midnight-coder",
    name: "Midnight Coder",
    config: { body: "body-4", hair: "hair-1", top: "top-2", bottom: "bottom-2", accessory: "glasses", customSkin: null },
  },
  {
    id: "summer-vibe",
    name: "Summer Breeze",
    badge: "Musiman",
    config: { body: "body-1", hair: "hair-3", top: "top-3", bottom: "bottom-3", accessory: "none", customSkin: null },
  },
  {
    id: "studio-lead",
    name: "Studio Lead",
    config: { body: "body-2", hair: "hair-1", top: "top-4", bottom: "bottom-2", accessory: "headset", customSkin: null },
  },
];

const DIRECTIONS: Direction[] = ["down", "left", "up", "right"];

const EDITOR_PALETTE = [
  "#0f172a", "#ffffff", "#f7cfb0", "#b97c56",
  "#ef4444", "#f97316", "#facc15", "#22c55e",
  "#06b6d4", "#3b82f6", "#6366f1", "#a855f7",
  "#ec4899", "#64748b",
];

function MiniAvatarCardCanvas({
  avatar,
  scale = 2,
}: {
  avatar: AvatarConfigInput;
  scale?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(scale, scale);
    drawLayeredAvatarFrame(ctx, avatar, "down", 0, 0, 0);
    ctx.restore();
  }, [avatar, scale]);

  return (
    <canvas
      ref={ref}
      width={32 * scale}
      height={32 * scale}
      className="mx-auto"
      style={{ imageRendering: "pixelated" }}
    />
  );
}

function createStarterPixels(): string[] {
  const grid = Array.from({ length: 256 }, () => "");
  const paintRect = (x0: number, y0: number, w: number, h: number, color: string) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (x >= 0 && y >= 0 && x < 16 && y < 16) grid[y * 16 + x] = color;
      }
    }
  };
  paintRect(5, 1, 6, 2, "#3b82f6"); // rambut/topi
  paintRect(5, 3, 6, 4, "#f7cfb0"); // wajah
  paintRect(6, 4, 1, 1, "#0f172a"); // mata kiri
  paintRect(9, 4, 1, 1, "#0f172a"); // mata kanan
  paintRect(4, 7, 8, 4, "#2563eb"); // baju
  paintRect(5, 11, 2, 4, "#1e293b"); // kaki kiri
  paintRect(9, 11, 2, 4, "#1e293b"); // kaki kanan
  return grid;
}

export function AvatarModal({
  initialAvatar,
  onClose,
  onSaved,
}: AvatarModalProps) {
  const [avatar, setAvatar] = useState<AvatarConfigInput>(initialAvatar);
  const [tab, setTab] = useState<CategoryTab>("skins");
  const [previewDirIdx, setPreviewDirIdx] = useState(0);
  const [walking, setWalking] = useState(true);
  const [ownedKeys, setOwnedKeys] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Skin Editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [pixels, setPixels] = useState<string[]>(() =>
    initialAvatar.customSkin && initialAvatar.customSkin.split(",").length === 256
      ? initialAvatar.customSkin.split(",")
      : createStarterPixels(),
  );
  const [brushColor, setBrushColor] = useState("#3b82f6");
  const [eraser, setEraser] = useState(false);
  const [mirrorX, setMirrorX] = useState(false);
  const paintingRef = useRef(false);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewDir = DIRECTIONS[previewDirIdx] ?? "down";

  useEffect(() => {
    void fetch("/api/shop/items")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { items?: Array<{ assetKey: string; owned: boolean }> } | null) => {
        if (d?.items) {
          setOwnedKeys(new Set(d.items.filter((i) => i.owned).map((i) => i.assetKey)));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frame = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.scale(5, 5);
      drawLayeredAvatarFrame(ctx, avatar, previewDir, walking ? frame % 3 : 0, 0, 0);
      ctx.restore();
    };

    render();
    if (!walking) return;
    const timer = setInterval(() => {
      frame += 1;
      render();
    }, 220);
    return () => clearInterval(timer);
  }, [avatar, previewDir, walking]);

  const paintPixel = (idx: number) => {
    const color = eraser ? "" : brushColor;
    setPixels((prev) => {
      const next = [...prev];
      next[idx] = color;
      if (mirrorX) {
        const y = Math.floor(idx / 16);
        const x = idx % 16;
        const mx = 15 - x;
        next[y * 16 + mx] = color;
      }
      return next;
    });
  };

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/me/avatar", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(avatar),
      });
      const data = (await response.json()) as {
        avatar?: AvatarConfigInput;
        error?: string;
      };
      if (!response.ok || !data.avatar) {
        setError(data.error ?? "Gagal menyimpan avatar.");
        return;
      }
      onSaved(data.avatar);
      onClose();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  const isLockedItem = (key: string) =>
    (key === "top-5" || key === "top-6" || key === "crown" || key === "scarf") &&
    !ownedKeys.has(key);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border-2 border-slate-600 bg-gradient-to-b from-slate-800 to-slate-950 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Armory Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-700 bg-slate-900/95 px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["skins", "🧑 Skins"],
                ["top", "👕 Atasan"],
                ["bottom", "👖 Bawahan"],
                ["accessory", "🎩 Topi & Aksesori"],
                ["hair", "💇 Rambut"],
                ["body", "🎨 Kulit"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setEditorOpen(false);
                }}
                className={`rounded-lg border-2 px-3 py-1.5 text-xs font-bold tracking-wide transition ${
                  tab === id && !editorOpen
                    ? "border-emerald-400 bg-emerald-600/30 text-white shadow-[0_0_12px_rgba(52,211,153,0.4)]"
                    : "border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-600 bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
          >
            ← Tutup
          </button>
        </div>

        {/* Main Body: Grid Left + Stage Right */}
        <div className="grid flex-1 overflow-hidden md:grid-cols-3">
          {/* Left 2 Cols: Locker Grid or Pixel Skin Editor */}
          <div className="overflow-y-auto border-r border-slate-700/80 bg-slate-900/70 p-4 md:col-span-2">
            {editorOpen ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-amber-300">
                      🎨 Skin Editor (16×16 Piksel)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Klik dan geser untuk menggambar skin karakter Anda sendiri.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    ← Kembali ke Daftar
                  </button>
                </div>

                <div className="flex flex-col gap-4 sm:flex-row">
                  {/* 16x16 Paint Grid */}
                  <div
                    onMouseLeave={() => {
                      paintingRef.current = false;
                    }}
                    onMouseUp={() => {
                      paintingRef.current = false;
                    }}
                    className="grid shrink-0 grid-cols-16 border-2 border-slate-600 bg-slate-950 select-none"
                    style={{ width: 288, height: 288 }}
                  >
                    {pixels.map((color, idx) => (
                      <div
                        key={idx}
                        onMouseDown={() => {
                          paintingRef.current = true;
                          paintPixel(idx);
                        }}
                        onMouseEnter={() => {
                          if (paintingRef.current) paintPixel(idx);
                        }}
                        style={{ backgroundColor: color || "transparent" }}
                        className="h-[17.5px] w-[17.5px] cursor-crosshair border border-slate-800/40"
                      />
                    ))}
                  </div>

                  {/* Tools & Palette */}
                  <div className="flex-1 space-y-3 text-xs">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEraser(false)}
                        className={`rounded-lg px-2.5 py-1.5 font-semibold ${
                          !eraser ? "bg-emerald-600 text-white" : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        ✏️ Kuas
                      </button>
                      <button
                        type="button"
                        onClick={() => setEraser(true)}
                        className={`rounded-lg px-2.5 py-1.5 font-semibold ${
                          eraser ? "bg-amber-600 text-white" : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        🧽 Penghapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setMirrorX((m) => !m)}
                        className={`rounded-lg px-2.5 py-1.5 font-semibold ${
                          mirrorX ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        🪞 Simetri
                      </button>
                      <button
                        type="button"
                        onClick={() => setPixels(createStarterPixels())}
                        className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-slate-300 hover:bg-slate-700"
                      >
                        Templat Dasar
                      </button>
                      <button
                        type="button"
                        onClick={() => setPixels(Array(256).fill(""))}
                        className="rounded-lg bg-rose-900/60 px-2.5 py-1.5 text-rose-200 hover:bg-rose-800"
                      >
                        Bersihkan
                      </button>
                    </div>

                    <div>
                      <div className="mb-1.5 font-semibold text-slate-300">Palet Warna</div>
                      <div className="flex flex-wrap gap-1.5">
                        {EDITOR_PALETTE.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              setBrushColor(c);
                              setEraser(false);
                            }}
                            style={{ backgroundColor: c }}
                            className={`h-7 w-7 rounded-md border-2 ${
                              brushColor === c && !eraser
                                ? "scale-110 border-emerald-400"
                                : "border-slate-700"
                            }`}
                          />
                        ))}
                        <input
                          type="color"
                          value={brushColor}
                          onChange={(e) => {
                            setBrushColor(e.target.value);
                            setEraser(false);
                          }}
                          className="h-7 w-9 cursor-pointer rounded border border-slate-600 bg-slate-900"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setAvatar({ ...avatar, customSkin: pixels.join(",") });
                        setEditorOpen(false);
                      }}
                      className="w-full rounded-xl border-2 border-emerald-300 bg-emerald-600 py-2.5 text-xs font-extrabold text-white shadow-lg hover:bg-emerald-500"
                    >
                      ✓ Pasang Custom Skin ke Preview
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {tab === "skins" && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {/* Card 1: New Skin (Exact homage to reference) */}
                    <button
                      type="button"
                      onClick={() => setEditorOpen(true)}
                      className="group relative flex flex-col items-center justify-between rounded-xl border-2 border-emerald-400 bg-gradient-to-b from-sky-900/60 to-slate-900 p-3 shadow-[0_0_16px_rgba(16,185,129,0.25)] transition hover:scale-[1.02]"
                    >
                      <div className="flex h-20 items-center justify-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-lg border-2 border-dashed border-sky-400 bg-sky-500/20 text-2xl font-black text-sky-300">
                          +
                        </div>
                      </div>
                      <span className="mt-2 w-full rounded bg-emerald-500 py-1 text-center text-[11px] font-extrabold text-slate-950">
                        New Skin
                      </span>
                    </button>

                    {/* Custom Skin slot jika sudah ada */}
                    {avatar.customSkin && (
                      <button
                        type="button"
                        onClick={() => setAvatar({ ...avatar, customSkin: pixels.join(",") })}
                        className="relative flex flex-col items-center justify-between rounded-xl border-2 border-emerald-400 bg-slate-800/90 p-3"
                      >
                        <span className="absolute top-1.5 right-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                          Equipped
                        </span>
                        <div className="flex h-20 items-center justify-center">
                          <MiniAvatarCardCanvas avatar={avatar} scale={2} />
                        </div>
                        <span className="mt-2 text-[11px] font-bold text-white">
                          Custom Skin Saya
                        </span>
                      </button>
                    )}

                    {SKIN_PRESETS.map((preset) => {
                      const isEquipped =
                        !avatar.customSkin &&
                        avatar.body === preset.config.body &&
                        avatar.hair === preset.config.hair &&
                        avatar.top === preset.config.top &&
                        avatar.bottom === preset.config.bottom &&
                        avatar.accessory === preset.config.accessory;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setAvatar({ ...preset.config, customSkin: null })}
                          className={`relative flex flex-col items-center justify-between rounded-xl border-2 p-3 transition hover:scale-[1.02] ${
                            isEquipped
                              ? "border-emerald-400 bg-slate-800 shadow-[0_0_14px_rgba(52,211,153,0.3)]"
                              : "border-slate-700 bg-slate-800/60 hover:border-slate-500"
                          }`}
                        >
                          {preset.badge && (
                            <span className="absolute top-1.5 left-1.5 rounded bg-indigo-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                              {preset.badge}
                            </span>
                          )}
                          {isEquipped && (
                            <span className="absolute top-1.5 right-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                              Equipped
                            </span>
                          )}
                          <div className="flex h-20 items-center justify-center">
                            <MiniAvatarCardCanvas avatar={preset.config} scale={2} />
                          </div>
                          <span className="mt-2 text-[11px] font-bold text-slate-100">
                            {preset.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {tab === "top" && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {(
                      [
                        ["top-1", "Kaos Zamrud"],
                        ["top-2", "Kemeja Biru"],
                        ["top-3", "Sweater Amber"],
                        ["top-4", "Jaket Magenta"],
                        ["top-5", "Jas Kantor Eksekutif"],
                        ["top-6", "Hoodie Zamrud Studio"],
                      ] as const
                    ).map(([key, label]) => {
                      const locked = isLockedItem(key);
                      const active = !avatar.customSkin && avatar.top === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={locked}
                          onClick={() => setAvatar({ ...avatar, top: key, customSkin: null })}
                          className={`relative flex flex-col items-center rounded-xl border-2 p-3 transition disabled:opacity-50 ${
                            active
                              ? "border-emerald-400 bg-slate-800"
                              : "border-slate-700 bg-slate-800/60 hover:border-slate-500"
                          }`}
                        >
                          {locked && (
                            <span className="absolute top-1.5 right-1.5 rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                              🔒 Toko
                            </span>
                          )}
                          {active && (
                            <span className="absolute top-1.5 right-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                              Equipped
                            </span>
                          )}
                          <MiniAvatarCardCanvas
                            avatar={{ ...avatar, top: key, customSkin: null }}
                            scale={2}
                          />
                          <span className="mt-2 text-[11px] font-bold">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {tab === "bottom" && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(
                      [
                        ["bottom-1", "Celana Gelap"],
                        ["bottom-2", "Abu Formal"],
                        ["bottom-3", "Jeans Biru"],
                        ["bottom-4", "Chino Cokelat"],
                      ] as const
                    ).map(([key, label]) => {
                      const active = !avatar.customSkin && avatar.bottom === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setAvatar({ ...avatar, bottom: key, customSkin: null })}
                          className={`relative flex flex-col items-center rounded-xl border-2 p-3 ${
                            active
                              ? "border-emerald-400 bg-slate-800"
                              : "border-slate-700 bg-slate-800/60 hover:border-slate-500"
                          }`}
                        >
                          {active && (
                            <span className="absolute top-1.5 right-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                              Equipped
                            </span>
                          )}
                          <MiniAvatarCardCanvas
                            avatar={{ ...avatar, bottom: key, customSkin: null }}
                            scale={2}
                          />
                          <span className="mt-2 text-[11px] font-bold">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {tab === "accessory" && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {(
                      [
                        ["none", "Tanpa Aksesori"],
                        ["glasses", "Kacamata"],
                        ["hat", "Topi"],
                        ["headset", "Headset"],
                        ["scarf", "Syal Hangat (Toko)"],
                        ["crown", "Mahkota Emas (Toko)"],
                      ] as const
                    ).map(([key, label]) => {
                      const locked = isLockedItem(key);
                      const active = !avatar.customSkin && avatar.accessory === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={locked}
                          onClick={() =>
                            setAvatar({ ...avatar, accessory: key, customSkin: null })
                          }
                          className={`relative flex flex-col items-center rounded-xl border-2 p-3 disabled:opacity-50 ${
                            active
                              ? "border-emerald-400 bg-slate-800"
                              : "border-slate-700 bg-slate-800/60 hover:border-slate-500"
                          }`}
                        >
                          {locked && (
                            <span className="absolute top-1.5 right-1.5 rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                              🔒 Toko
                            </span>
                          )}
                          {active && (
                            <span className="absolute top-1.5 right-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                              Equipped
                            </span>
                          )}
                          <MiniAvatarCardCanvas
                            avatar={{ ...avatar, accessory: key, customSkin: null }}
                            scale={2}
                          />
                          <span className="mt-2 text-[11px] font-bold">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {tab === "hair" && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(
                      [
                        ["hair-1", "Hitam"],
                        ["hair-2", "Cokelat"],
                        ["hair-3", "Pirang"],
                        ["hair-4", "Merah"],
                      ] as const
                    ).map(([key, label]) => {
                      const active = !avatar.customSkin && avatar.hair === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setAvatar({ ...avatar, hair: key, customSkin: null })}
                          className={`relative flex flex-col items-center rounded-xl border-2 p-3 ${
                            active
                              ? "border-emerald-400 bg-slate-800"
                              : "border-slate-700 bg-slate-800/60 hover:border-slate-500"
                          }`}
                        >
                          <MiniAvatarCardCanvas
                            avatar={{ ...avatar, hair: key, customSkin: null }}
                            scale={2}
                          />
                          <span className="mt-2 text-[11px] font-bold">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {tab === "body" && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(
                      [
                        ["body-1", "Cerah"],
                        ["body-2", "Kuning Langsat"],
                        ["body-3", "Sawo Matang"],
                        ["body-4", "Gelap"],
                      ] as const
                    ).map(([key, label]) => {
                      const active = !avatar.customSkin && avatar.body === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setAvatar({ ...avatar, body: key, customSkin: null })}
                          className={`relative flex flex-col items-center rounded-xl border-2 p-3 ${
                            active
                              ? "border-emerald-400 bg-slate-800"
                              : "border-slate-700 bg-slate-800/60 hover:border-slate-500"
                          }`}
                        >
                          <MiniAvatarCardCanvas
                            avatar={{ ...avatar, body: key, customSkin: null }}
                            scale={2}
                          />
                          <span className="mt-2 text-[11px] font-bold">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right Stage: Large Character Preview + Skin Editor Box */}
          <div className="flex flex-col justify-between bg-gradient-to-b from-sky-950/50 via-slate-900 to-amber-950/40 p-5">
            <div className="flex flex-1 flex-col items-center justify-center">
              <div className="relative flex h-48 w-48 items-center justify-center rounded-2xl border border-slate-700/60 bg-slate-950/40 shadow-inner">
                <canvas
                  ref={previewCanvasRef}
                  width={160}
                  height={160}
                  style={{ imageRendering: "pixelated" }}
                />
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewDirIdx((i) => (i + 3) % 4)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-bold hover:bg-slate-700"
                >
                  ↺ Putar
                </button>
                <button
                  type="button"
                  onClick={() => setWalking((w) => !w)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold hover:bg-slate-700"
                >
                  {walking ? "🚶 Jalan" : "🧍 Diam"}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDirIdx((i) => (i + 1) % 4)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-bold hover:bg-slate-700"
                >
                  Putar ↻
                </button>
              </div>
            </div>

            {error && (
              <p className="mb-2 rounded-lg bg-rose-950/70 px-3 py-2 text-xs text-rose-300">
                {error}
              </p>
            )}

            {/* Bottom-right Skin Editor + Save */}
            <div className="space-y-2.5 rounded-xl border-2 border-slate-600 bg-slate-900/90 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-300">
                  Skin Editor
                </span>
                <button
                  type="button"
                  onClick={() => setEditorOpen((v) => !v)}
                  className="rounded-lg border-2 border-emerald-300 bg-emerald-500 px-4 py-1 text-xs font-black text-slate-950 shadow hover:bg-emerald-400"
                >
                  {editorOpen ? "Tutup Editor" : "Create"}
                </button>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-500 disabled:opacity-60"
              >
                {saving ? "Menyimpan..." : "Simpan & Pakai Avatar"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
