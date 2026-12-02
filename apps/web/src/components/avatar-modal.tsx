"use client";

import { useEffect, useRef, useState } from "react";
import type { AvatarConfigInput, Direction } from "@virtual-office/shared";
import { drawLayeredAvatarFrame } from "@/lib/avatar-sprites";

interface AvatarModalProps {
  initialAvatar: AvatarConfigInput;
  onClose: () => void;
  onSaved: (avatar: AvatarConfigInput) => void;
}

const DIRECTIONS: Direction[] = ["down", "left", "up", "right"];

export function AvatarModal({
  initialAvatar,
  onClose,
  onSaved,
}: AvatarModalProps) {
  const [avatar, setAvatar] = useState<AvatarConfigInput>(initialAvatar);
  const [previewDir, setPreviewDir] = useState<Direction>("down");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frame = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.scale(3, 3);
      drawLayeredAvatarFrame(ctx, avatar, previewDir, frame % 3, 0, 0);
      ctx.restore();
    };

    render();
    const timer = setInterval(() => {
      frame += 1;
      render();
    }, 220);
    return () => clearInterval(timer);
  }, [avatar, previewDir]);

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Atur Avatar</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            Tutup
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center gap-3 rounded-lg border border-slate-800 bg-slate-950 p-4">
          <canvas
            ref={canvasRef}
            width={96}
            height={96}
            className="h-24 w-24"
          />
          <div className="flex gap-2">
            {DIRECTIONS.map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setPreviewDir(dir)}
                className={`rounded px-2.5 py-1 text-xs uppercase ${
                  previewDir === dir
                    ? "bg-emerald-600 text-white"
                    : "border border-slate-700 text-slate-300"
                }`}
              >
                {dir}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <label className="space-y-1">
            <span className="text-slate-300">Warna Kulit</span>
            <select
              value={avatar.body}
              onChange={(e) =>
                setAvatar({ ...avatar, body: e.target.value as AvatarConfigInput["body"] })
              }
              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5"
            >
              <option value="body-1">Cerah</option>
              <option value="body-2">Kuning Langsat</option>
              <option value="body-3">Sawo Matang</option>
              <option value="body-4">Gelap</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Rambut</span>
            <select
              value={avatar.hair}
              onChange={(e) =>
                setAvatar({ ...avatar, hair: e.target.value as AvatarConfigInput["hair"] })
              }
              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5"
            >
              <option value="hair-1">Hitam</option>
              <option value="hair-2">Cokelat</option>
              <option value="hair-3">Pirang</option>
              <option value="hair-4">Merah</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Atasan</span>
            <select
              value={avatar.top}
              onChange={(e) =>
                setAvatar({ ...avatar, top: e.target.value as AvatarConfigInput["top"] })
              }
              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5"
            >
              <option value="top-1">Hijau</option>
              <option value="top-2">Biru</option>
              <option value="top-3">Kuning</option>
              <option value="top-4">Merah Muda</option>
              <option value="top-5">Jas Kantor Eksekutif (Toko)</option>
              <option value="top-6">Hoodie Zamrud Studio (Toko)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Bawahan</span>
            <select
              value={avatar.bottom}
              onChange={(e) =>
                setAvatar({
                  ...avatar,
                  bottom: e.target.value as AvatarConfigInput["bottom"],
                })
              }
              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5"
            >
              <option value="bottom-1">Hitam</option>
              <option value="bottom-2">Abu-abu</option>
              <option value="bottom-3">Jeans Biru</option>
              <option value="bottom-4">Cokelat</option>
            </select>
          </label>

          <label className="col-span-2 space-y-1">
            <span className="text-slate-300">Aksesori</span>
            <select
              value={avatar.accessory}
              onChange={(e) =>
                setAvatar({
                  ...avatar,
                  accessory: e.target.value as AvatarConfigInput["accessory"],
                })
              }
              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5"
            >
              <option value="none">Tanpa aksesori</option>
              <option value="glasses">Kacamata</option>
              <option value="hat">Topi</option>
              <option value="headset">Headset</option>
              <option value="scarf">Syal Merah Hangat (Toko)</option>
              <option value="crown">Mahkota Emas (Toko)</option>
            </select>
          </label>
        </div>

        {error ? (
          <p className="mt-3 text-sm text-rose-300">{error}</p>
        ) : null}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            {saving ? "Menyimpan..." : "Simpan Avatar"}
          </button>
        </div>
      </div>
    </div>
  );
}
