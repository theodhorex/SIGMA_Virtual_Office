"use client";

import { useEffect, useRef } from "react";
import type { PlayerSnapshot, RoomData } from "@virtual-office/shared";

interface OfficeMinimapProps {
  roomData: RoomData;
  players: PlayerSnapshot[];
  selfUserId: string;
  proximityRadius?: number;
  nearbyUserIds?: string[];
  onClose: () => void;
}

const SCALE = 6;

export function OfficeMinimap({
  roomData,
  players,
  selfUserId,
  proximityRadius = 3,
  nearbyUserIds = [],
  onClose,
}: OfficeMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { w, h } = roomData.size;
    ctx.clearRect(0, 0, w * SCALE, h * SCALE);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const wall = roomData.tiles.wall[idx] ?? 0;
        const floor = roomData.tiles.floor[idx] ?? 1;

        if (wall > 0) {
          ctx.fillStyle = "#566575";
        } else if (floor === 2) {
          ctx.fillStyle = "#e3ecdf";
        } else if (floor === 6) {
          ctx.fillStyle = "#ecd7b8";
        } else if (floor === 7) {
          ctx.fillStyle = "#b98657";
        } else if (floor === 3) {
          ctx.fillStyle = "#a4b9c5";
        } else if (floor === 4) {
          ctx.fillStyle = "#f3f4fa";
        } else if (floor === 5) {
          ctx.fillStyle = "#9cadac";
        } else {
          ctx.fillStyle = "#eedbc4";
        }
        ctx.fillRect(x * SCALE, y * SCALE, SCALE, SCALE);
      }
    }

    const self = players.find((p) => p.userId === selfUserId);
    if (self) {
      const sx = self.x * SCALE + SCALE / 2;
      const sy = self.y * SCALE + SCALE / 2;
      ctx.beginPath();
      ctx.arc(sx, sy, proximityRadius * SCALE, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(39, 98, 79, 0.14)";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#27624f";
      ctx.stroke();
    }

    for (const p of players) {
      const px = p.x * SCALE + SCALE / 2;
      const py = p.y * SCALE + SCALE / 2;
      const isSelf = p.userId === selfUserId;
      const isHearing = nearbyUserIds.includes(p.userId);
      ctx.beginPath();
      ctx.arc(px, py, isSelf ? 4 : isHearing ? 3.5 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = isSelf ? "#27624f" : isHearing ? "#3975a0" : "#c08632";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#0f172a";
      ctx.stroke();
    }
  }, [roomData, players, selfUserId, proximityRadius, nearbyUserIds]);

  return (
    <section aria-label="Peta mini kantor" className="w-56 max-w-[calc(100vw-4rem)] rounded-xl border border-[#e0e4d9] bg-[#fbfaf6] p-2.5 text-[#222e29] shadow-md">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-xs font-semibold">
          Peta Mini
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-[#527063] hover:bg-[#e6efe6] focus-visible:outline-2 focus-visible:outline-[#27624f]"
        >
          Tutup
        </button>
      </div>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        width={roomData.size.w * SCALE}
        height={roomData.size.h * SCALE}
        className="h-auto max-h-[25vh] w-full rounded-md border border-[#e0e4d9] object-contain [image-rendering:pixelated]"
      />
      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-medium text-[#527063]">
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#27624f]" /> Kamu
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#3975a0]" /> Terdengar ({nearbyUserIds.length})
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#c08632]" /> Lainnya
        </span>
      </div>
    </section>
  );
}
