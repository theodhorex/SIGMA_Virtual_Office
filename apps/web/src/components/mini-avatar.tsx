"use client";

import { useEffect, useRef } from "react";
import type { AvatarConfigInput } from "@virtual-office/shared";
import { drawLayeredAvatarFrame } from "@/lib/avatar-sprites";

export function MiniAvatar({
  avatar,
  size = 32,
}: {
  avatar: AvatarConfigInput;
  size?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    drawLayeredAvatarFrame(ctx, avatar, "down", 0, 0, 0);
    ctx.restore();
  }, [avatar]);

  return (
    <canvas
      ref={canvasRef}
      width={32}
      height={32}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full bg-slate-800/90"
    />
  );
}
