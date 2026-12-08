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
          ctx.fillStyle = "#475569";
        } else if (floor === 2) {
          ctx.fillStyle = "#bbf7d0";
        } else if (floor === 6) {
          ctx.fillStyle = "#38bdf8";
        } else if (floor === 7) {
          ctx.fillStyle = "#b45309";
        } else if (floor === 3) {
          ctx.fillStyle = "#a5b4fc";
        } else if (floor === 5) {
          ctx.fillStyle = "#94a3b8";
        } else {
          ctx.fillStyle = "#f1e3ce";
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
      ctx.fillStyle = "rgba(16, 185, 129, 0.16)";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(16, 185, 129, 0.85)";
      ctx.stroke();
    }

    for (const p of players) {
      const px = p.x * SCALE + SCALE / 2;
      const py = p.y * SCALE + SCALE / 2;
      const isSelf = p.userId === selfUserId;
      const isHearing = nearbyUserIds.includes(p.userId);
      ctx.beginPath();
      ctx.arc(px, py, isSelf ? 4 : isHearing ? 3.5 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = isSelf ? "#10b981" : isHearing ? "#38bdf8" : "#f59e0b";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#0f172a";
      ctx.stroke();
    }
  }, [roomData, players, selfUserId, proximityRadius, nearbyUserIds]);

  return (
    <div className="fixed right-16 bottom-20 z-20 rounded-2xl border border-[#E7E9ED] bg-white/95 p-3 text-[#20262E] shadow-lg backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between gap-4">
        <span className="text-[11px] font-semibold text-[#20262E]">
          Peta Mini
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#747D89] hover:bg-[#F1F3F5] hover:text-[#20262E]"
        >
          Tutup
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={roomData.size.w * SCALE}
        height={roomData.size.h * SCALE}
        className="rounded-lg border border-[#E7E9ED]"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-[#747D89]">
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#20A46B]" /> Kamu
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#4F56DF]" /> Mendengar ({nearbyUserIds.length})
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-amber-400" /> Lainnya
        </span>
      </div>
    </div>
  );
}
