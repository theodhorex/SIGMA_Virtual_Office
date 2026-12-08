"use client";

import { useEffect, useRef, useState } from "react";
import { Check, LayoutTemplate, Users, X } from "lucide-react";
import { TILE_SIZE, type RoomData } from "@virtual-office/shared";
import { drawFloorTile, drawOfficeObject, drawWallTile } from "@/lib/office-tiles";
import { STUDIO_TEMPLATES, type StudioTemplateMeta } from "@/lib/studio-templates";

interface StudioTemplateModalProps {
  initialRoomData: RoomData | null;
  onClose: () => void;
  onApplyTemplate: (data: RoomData, name: string) => void;
}

function TemplateMiniCanvas({
  data,
  width,
  height,
}: {
  data: RoomData;
  width: number;
  height: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rw = data.size.w;
    const rh = data.size.h;
    const scale = Math.min(width / (rw * TILE_SIZE), height / (rh * TILE_SIZE));
    canvas.width = width * 2;
    canvas.height = height * 2;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(2 * scale, 2 * scale);

    for (let y = 0; y < rh; y++) {
      for (let x = 0; x < rw; x++) {
        const idx = y * rw + x;
        const floorId = data.tiles.floor[idx] ?? 1;
        if (floorId > 0) drawFloorTile(ctx, floorId, x, y);
      }
    }
    for (let y = 0; y < rh; y++) {
      for (let x = 0; x < rw; x++) {
        const idx = y * rw + x;
        const wallId = data.tiles.wall[idx] ?? 0;
        if (wallId > 0) drawWallTile(ctx, wallId, x, y, false, false);
      }
    }
    for (const obj of data.objects) {
      drawOfficeObject(ctx, obj.type, obj.x, obj.y, {});
    }

    ctx.restore();
  }, [data, width, height]);

  return (
    <canvas
      ref={ref}
      style={{ width, height, imageRendering: "pixelated" }}
      className="mx-auto block rounded-lg border border-[#E7E9ED] bg-[#EEF1F5]"
    />
  );
}

export function StudioTemplateModal({
  initialRoomData,
  onClose,
  onApplyTemplate,
}: StudioTemplateModalProps) {
  const allTemplates: StudioTemplateMeta[] = [
    ...STUDIO_TEMPLATES,
    ...(initialRoomData
      ? [
          {
            id: "kantor-utama-awal",
            name: "Kantor Utama (Saat Ini)",
            description: "Salinan tata letak asli kantor utama tanpa diubah.",
            capacity: null,
            width: initialRoomData.size.w,
            height: initialRoomData.size.h,
            data: initialRoomData,
          },
        ]
      : []),
  ];

  const [selectedId, setSelectedId] = useState(allTemplates[0]?.id ?? "kosong");
  const selected = allTemplates.find((t) => t.id === selectedId) ?? allTemplates[0]!;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#E7E9ED] bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-[#E7E9ED] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <LayoutTemplate className="h-5 w-5 text-[#4F56DF]" />
            <div>
              <h2 className="text-sm font-bold text-[#20262E]">Galeri Template Ruangan</h2>
              <p className="text-[11px] text-[#747D89]">
                Pilih template untuk preview sebelum mengganti draf editor (dapat di-Undo 1 langkah).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#747D89] hover:bg-[#F1F3F5] hover:text-[#20262E]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 md:grid-cols-5">
          {/* Daftar kartu template */}
          <div className="grid grid-cols-2 content-start gap-2.5 overflow-y-auto border-r border-[#E7E9ED] p-4 md:col-span-2">
            {allTemplates.map((tpl) => {
              const active = tpl.id === selected.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedId(tpl.id)}
                  className={`flex flex-col rounded-xl border p-2 text-left transition-all ${
                    active
                      ? "border-[#4F56DF] bg-[#4F56DF]/6 ring-1 ring-[#4F56DF]"
                      : "border-[#E7E9ED] bg-white hover:bg-[#F7F8FA]"
                  }`}
                >
                  <TemplateMiniCanvas data={tpl.data} width={140} height={92} />
                  <p className="mt-2 text-xs font-semibold text-[#20262E]">{tpl.name}</p>
                  <p className="text-[10px] text-[#747D89]">
                    {tpl.width}×{tpl.height} tile
                    {tpl.capacity ? ` · ${tpl.capacity} kursi` : ""}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Preview penuh template terpilih */}
          <div className="flex flex-col justify-between bg-[#F7F8FA] p-5 md:col-span-3">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#20262E]">{selected.name}</h3>
                  <p className="text-xs text-[#747D89]">{selected.description}</p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-lg bg-white px-2.5 py-1 font-medium text-[#20262E] shadow-xs">
                    {selected.width}×{selected.height}
                  </span>
                  {selected.capacity !== null && (
                    <span className="flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-medium text-[#4F56DF] shadow-xs">
                      <Users className="h-3.5 w-3.5" />
                      {selected.capacity} meja
                    </span>
                  )}
                </div>
              </div>
              <TemplateMiniCanvas data={selected.data} width={520} height={340} />
            </div>

            <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#E7E9ED] pt-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#E7E9ED] bg-white px-4 py-2 text-xs font-medium text-[#20262E] hover:bg-[#F1F3F5]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (
                    !window.confirm(
                      `Gunakan template "${selected.name}"? Draf saat ini akan diganti (bisa di-Undo).`,
                    )
                  ) {
                    return;
                  }
                  onApplyTemplate(structuredClone(selected.data), selected.name);
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-xl bg-[#4F56DF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4148C6]"
              >
                <Check className="h-3.5 w-3.5" />
                Gunakan Template
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
