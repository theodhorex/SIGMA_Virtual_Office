"use client";

import { useEffect, useRef } from "react";
import { TILE_SIZE, type RoomData } from "@virtual-office/shared";
import { drawFloorTile, drawOfficeObject, drawWallTile } from "@/lib/office-tiles";

export function RoomMapPreview({
  data,
  width,
  height,
  label,
  className,
  showEntrance = false,
}: {
  data: RoomData;
  width: number;
  height: number;
  label?: string;
  className?: string;
  showEntrance?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const { w, h } = data.size;
    const mapWidth = w * TILE_SIZE;
    const mapHeight = h * TILE_SIZE;
    const scale = Math.min(canvas.width / mapWidth, canvas.height / mapHeight);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(
      Math.round((canvas.width - mapWidth * scale) / 2),
      Math.round((canvas.height - mapHeight * scale) / 2),
    );
    ctx.scale(scale, scale);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const floor = data.tiles.floor[y * w + x] ?? 1;
        if (floor === 0) continue;
        drawFloorTile(ctx, floor, x, y);

        const color = data.customTileColors?.[`${x},${y}`];
        if (color) {
          ctx.save();
          ctx.globalAlpha = 0.48;
          ctx.fillStyle = color;
          ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          ctx.restore();
        }
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const index = y * w + x;
        const wall = data.tiles.wall[index] ?? 0;
        if (wall > 0) {
          const joinsLeft = wall === 2 && x > 0 && data.tiles.wall[index - 1] === 2;
          const joinsRight = wall === 2 && x < w - 1 && data.tiles.wall[index + 1] === 2;
          drawWallTile(ctx, wall, x, y, joinsLeft, joinsRight);
        }
      }
    }
    const objects = [...data.objects].sort((a, b) => a.y - b.y || a.x - b.x);
    for (const { type, x, y, color } of objects) {
      drawOfficeObject(ctx, type, x, y, {
        color,
        variant: type === "beanbag" ? (x + y) % 3 : (x * 7 + y * 13) % 4,
      });
    }

    const entrance = data.spawns[0];
    if (showEntrance && entrance && entrance.x < w && entrance.y < h) {
      const x = (entrance.x + 0.5) * TILE_SIZE;
      const y = (entrance.y + 0.5) * TILE_SIZE;

      ctx.beginPath();
      ctx.arc(x, y, 15, 0, 2 * Math.PI);
      ctx.fillStyle = "#27624f";
      ctx.fill();
      ctx.strokeStyle = "#fffdf6";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.moveTo(x + 1, y - 4);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x + 1, y + 4);
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();
  }, [data, width, height, showEntrance]);

  return (
    <canvas
      ref={ref}
      width={width * 2}
      height={height * 2}
      style={{ width, maxWidth: "100%", height: "auto", imageRendering: "pixelated" }}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
