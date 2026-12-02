"use client";

import { useEffect, useRef } from "react";
import type { PlayerSnapshot, RoomData } from "@virtual-office/shared";

interface OfficeMinimapProps {
  roomData: RoomData;
  players: PlayerSnapshot[];
  selfUserId: string;
  onClose: () => void;
}

const SCALE = 6;

export function OfficeMinimap({
  roomData,
  players,
  selfUserId,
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

    for (const p of players) {
      const px = p.x * SCALE + SCALE / 2;
      const py = p.y * SCALE + SCALE / 2;
      ctx.beginPath();
      ctx.arc(px, py, p.userId === selfUserId ? 4 : 3, 0, Math.PI * 2);
      ctx.fillStyle = p.userId === selfUserId ? "#10b981" : "#f59e0b";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#0f172a";
      ctx.stroke();
    }
  }, [roomData, players, selfUserId]);

  return (
    <div className="fixed bottom-20 left-4 z-20 rounded-2xl border border-slate-700/80 bg-slate-900/95 p-3 shadow-2xl backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between gap-4">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
          Peta Mini
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded px-1.5 py-0.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          Tutup
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={roomData.size.w * SCALE}
        height={roomData.size.h * SCALE}
        className="rounded-lg border border-slate-800"
      />
      <div className="mt-2 flex items-center gap-3 text-[10px] text-slate-400">
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Kamu
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-amber-400" /> Rekan
        </span>
      </div>
    </div>
  );
}
