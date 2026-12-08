"use client";

import { useState } from "react";
import { Check, LayoutTemplate, Users, X } from "lucide-react";
import type { RoomData } from "@virtual-office/shared";
import { RoomMapPreview } from "./room-map-preview";
import { STUDIO_TEMPLATES, type StudioTemplateMeta } from "@/lib/studio-templates";

interface StudioTemplateModalProps {
  initialRoomData: RoomData | null;
  onClose: () => void;
  onApplyTemplate: (data: RoomData, name: string) => void;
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#182C25]/60 p-2 backdrop-blur-xs sm:p-4">
      <div role="dialog" aria-labelledby="studio-templates-title" className="flex max-h-[calc(100dvh-1rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#DCE3D9] bg-[#FBFAF6] shadow-2xl sm:max-h-[88dvh]">
        <header className="flex items-center justify-between border-b border-[#DCE3D9] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <LayoutTemplate className="h-5 w-5 text-[#27624F]" />
            <div>
              <h2 id="studio-templates-title" className="text-base font-bold tracking-tight text-[#222E29]">Galeri template ruangan</h2>
              <p className="text-[11px] text-[#52635A]">
                Lihat denah sebelum mengganti draf.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup galeri template"
            className="rounded-xl p-1.5 text-[#52635A] hover:bg-[#E8EFE5] hover:text-[#222E29]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-5 md:overflow-hidden">
          {/* Daftar kartu template */}
          <div className="grid grid-cols-2 content-start gap-2 border-b border-[#DCE3D9] p-3 md:col-span-2 md:overflow-y-auto md:border-r md:border-b-0 md:p-4">
            {allTemplates.map((tpl) => {
              const active = tpl.id === selected.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedId(tpl.id)}
                  aria-pressed={active}
                  className={`flex flex-col rounded-xl border p-2 text-left transition-all ${
                    active
                      ? "border-[#27624F] bg-[#27624F]/6 ring-1 ring-[#27624F]"
                      : "border-[#DCE3D9] bg-white hover:bg-[#F4F6EF]"
                  }`}
                >
                  <RoomMapPreview data={tpl.data} width={140} height={92} className="mx-auto block rounded-md bg-[#E8EFE5]" />
                  <p className="mt-2 text-xs font-semibold text-[#222E29]">{tpl.name}</p>
                  <p className="text-[10px] text-[#52635A]">
                    {tpl.width}×{tpl.height} tile
                    {tpl.capacity ? ` · ${tpl.capacity} kursi` : ""}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Preview penuh template terpilih */}
          <div className="flex min-w-0 flex-col justify-between bg-[#F4F6EF] p-3 md:col-span-3 md:overflow-y-auto md:p-5">
            <div>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#222E29]">{selected.name}</h3>
                  <p className="text-xs text-[#52635A]">{selected.description}</p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-lg bg-white px-2.5 py-1 font-medium text-[#222E29] shadow-xs">
                    {selected.width}×{selected.height}
                  </span>
                  {selected.capacity !== null && (
                    <span className="flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-medium text-[#27624F] shadow-xs">
                      <Users className="h-3.5 w-3.5" />
                      {selected.capacity} meja
                    </span>
                  )}
                </div>
              </div>
              <RoomMapPreview data={selected.data} width={520} height={340} label={`Denah ${selected.name}`} className="mx-auto block rounded-lg border border-[#DCE3D9] bg-[#E8EFE5]" />
            </div>

            <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#DCE3D9] pt-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#DCE3D9] bg-white px-4 py-2 text-xs font-medium text-[#222E29] hover:bg-[#E8EFE5]"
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
                className="flex items-center gap-1.5 rounded-xl bg-[#27624F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D503F]"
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
