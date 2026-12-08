import {
  AvatarConfigSchema,
  DEFAULT_AVATAR_CONFIG,
  type AvatarConfigInput,
  type Direction,
} from "@virtual-office/shared";

const BODY_PALETTE: Record<
  AvatarConfigInput["body"],
  { base: string; shade: string }
> = {
  "body-1": { base: "#f7cfb0", shade: "#dfa983" },
  "body-2": { base: "#e4b28a", shade: "#c68e66" },
  "body-3": { base: "#b97c56", shade: "#965e3d" },
  "body-4": { base: "#7e4d33", shade: "#5e3621" },
};

const HAIR_PALETTE: Record<
  AvatarConfigInput["hair"],
  { base: string; highlight: string }
> = {
  "hair-1": { base: "#232936", highlight: "#3c4559" },
  "hair-2": { base: "#6f3c1e", highlight: "#9a5932" },
  "hair-3": { base: "#d6922c", highlight: "#f0b956" },
  "hair-4": { base: "#b83232", highlight: "#dc5353" },
};

const TOP_PALETTE: Record<
  AvatarConfigInput["top"],
  { base: string; shade: string }
> = {
  "top-1": { base: "#10b981", shade: "#059669" },
  "top-2": { base: "#3b82f6", shade: "#2563eb" },
  "top-3": { base: "#f59e0b", shade: "#d97706" },
  "top-4": { base: "#ec4899", shade: "#db2777" },
  "top-5": { base: "#1e293b", shade: "#0f172a" }, // Jas Kantor (Toko)
  "top-6": { base: "#0d9488", shade: "#0f766e" }, // Hoodie Zamrud (Toko)
};

const BOTTOM_PALETTE: Record<
  AvatarConfigInput["bottom"],
  { base: string; shoe: string }
> = {
  "bottom-1": { base: "#273043", shoe: "#111827" },
  "bottom-2": { base: "#475569", shoe: "#1e293b" },
  "bottom-3": { base: "#2563eb", shoe: "#1e3a8a" },
  "bottom-4": { base: "#6b4f3a", shoe: "#3e2c1e" },
};

const OUTLINE = "#3E4952";

/**
 * Menggambar satu frame avatar pixel art berlapis (32x32) bergaya chibi-office
 * dengan outline tipis, shading lembut, 4 arah, dan animasi jalan 3 fase.
 */
export function drawLayeredAvatarFrame(
  ctx: CanvasRenderingContext2D,
  rawAvatar: AvatarConfigInput | undefined,
  direction: Direction,
  walkFrame: number,
  offsetX = 0,
  offsetY = 0,
  seated = false,
): void {
  const avatar = AvatarConfigSchema.safeParse(rawAvatar).success
    ? AvatarConfigSchema.parse(rawAvatar)
    : DEFAULT_AVATAR_CONFIG;

  const skin = BODY_PALETTE[avatar.body];
  const hair = HAIR_PALETTE[avatar.hair];
  const top = TOP_PALETTE[avatar.top];
  const bottom = BOTTOM_PALETTE[avatar.bottom];

  const bob = seated ? 2 : walkFrame === 1 ? -1 : walkFrame === 2 ? -1 : 0;
  const leftStep = seated ? 0 : walkFrame === 1 ? 2 : walkFrame === 2 ? -1 : 0;
  const rightStep = seated ? 0 : walkFrame === 2 ? 2 : walkFrame === 1 ? -1 : 0;

  ctx.save();
  ctx.translate(offsetX, offsetY);

  // Bayangan elips lembut di lantai (lebih rapat saat duduk)
  ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
  ctx.fillRect(9, seated ? 26 : 28, 14, 3);
  ctx.fillRect(11, seated ? 25 : 27, 10, 4);

  // Jika pengguna memakai Custom Pixel Skin (16x16), gambar langsung di atas kanvas 32x32
  if (avatar.customSkin) {
    const pixels = avatar.customSkin.split(",");
    if (pixels.length === 256) {
      ctx.translate(0, bob);
      const maxRow = seated ? 14 : 16;
      for (let py = 0; py < maxRow; py++) {
        for (let px = 0; px < 16; px++) {
          const drawX = direction === "left" ? 15 - px : px;
          const color = pixels[py * 16 + px];
          if (color && color.startsWith("#")) {
            ctx.fillStyle = color;
            ctx.fillRect(drawX * 2, py * 2, 2, 2);
          }
        }
      }
      ctx.restore();
      return;
    }
  }

  ctx.translate(0, bob);

  // Kaki & Sepatu (bottom) — terlipat rapat saat duduk (tidak terlihat berdiri)
  if (seated) {
    if (direction === "up") {
      // Saat menghadap meja (up), kaki berada di balik sandaran kursi sehingga tidak menjuntai
    } else if (direction === "left" || direction === "right") {
      const kneeX = direction === "right" ? 15 : 10;
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(kneeX - 1, 20, 7, 4);
      ctx.fillStyle = bottom.base;
      ctx.fillRect(kneeX, 21, 5, 2);
      ctx.fillStyle = bottom.shoe;
      ctx.fillRect(kneeX + (direction === "right" ? 3 : 0), 22, 2, 2);
    } else {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(10, 21, 5, 3);
      ctx.fillRect(17, 21, 5, 3);
      ctx.fillStyle = bottom.base;
      ctx.fillRect(11, 21.5, 3, 1.5);
      ctx.fillRect(18, 21.5, 3, 1.5);
      ctx.fillStyle = bottom.shoe;
      ctx.fillRect(11, 22.5, 3, 1.5);
      ctx.fillRect(18, 22.5, 3, 1.5);
    }
  } else {
    const lY = 22 + Math.max(0, leftStep);
    const rY = 22 + Math.max(0, rightStep);
    if (direction === "left" || direction === "right") {
      const lx = 11 + leftStep;
      const rx = 16 + rightStep;
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(lx - 1, 21, 6, 8);
      ctx.fillRect(rx - 1, 21, 6, 8);
      ctx.fillStyle = bottom.base;
      ctx.fillRect(lx, 22, 4, 4);
      ctx.fillRect(rx, 22, 4, 4);
      ctx.fillStyle = bottom.shoe;
      ctx.fillRect(lx, 26, 4, 2);
      ctx.fillRect(rx, 26, 4, 2);
    } else {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(9, lY - 1, 6, 7);
      ctx.fillRect(17, rY - 1, 6, 7);
      ctx.fillStyle = bottom.base;
      ctx.fillRect(10, lY, 4, 4);
      ctx.fillRect(18, rY, 4, 4);
      ctx.fillStyle = bottom.shoe;
      ctx.fillRect(10, lY + 4, 4, 2);
      ctx.fillRect(18, rY + 4, 4, 2);
    }
  }

  // Tubuh / Baju (top) dengan outline
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(8, 14, 16, 9);
  ctx.fillStyle = top.base;
  ctx.fillRect(9, 15, 14, 7);
  ctx.fillStyle = top.shade;
  ctx.fillRect(9, 20, 14, 2);
  // Kerah / detail baju depan
  if (direction === "down") {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(14, 15, 4, 2);
  }

  // Lengan & Tangan
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(6, 15, 3, 7);
  ctx.fillRect(23, 15, 3, 7);
  ctx.fillStyle = top.shade;
  ctx.fillRect(7, 16, 2, 3);
  ctx.fillRect(23, 16, 2, 3);
  ctx.fillStyle = skin.base;
  ctx.fillRect(7, 19, 2, 2);
  ctx.fillRect(23, 19, 2, 2);

  // Kepala dengan outline bulat pixel
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(9, 4, 14, 11);
  ctx.fillRect(8, 5, 16, 9);
  ctx.fillStyle = skin.base;
  ctx.fillRect(10, 5, 12, 9);
  ctx.fillRect(9, 6, 14, 7);
  ctx.fillStyle = skin.shade;
  ctx.fillRect(10, 13, 12, 1);

  // Rambut (hair)
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(8, 3, 16, 4);
  ctx.fillStyle = hair.base;
  if (direction === "up") {
    ctx.fillRect(9, 4, 14, 9);
    ctx.fillStyle = hair.highlight;
    ctx.fillRect(11, 5, 10, 2);
  } else {
    ctx.fillRect(9, 4, 14, 3);
    ctx.fillStyle = hair.highlight;
    ctx.fillRect(11, 4, 8, 1);
    ctx.fillStyle = hair.base;
    if (direction === "down") {
      ctx.fillRect(9, 6, 2, 3);
      ctx.fillRect(21, 6, 2, 3);
    } else if (direction === "left") {
      ctx.fillRect(17, 6, 6, 6);
    } else if (direction === "right") {
      ctx.fillRect(9, 6, 6, 6);
    }
  }

  // Mata & pipi
  if (direction !== "up") {
    ctx.fillStyle = "#111827";
    if (direction === "down") {
      ctx.fillRect(12, 9, 2, 3);
      ctx.fillRect(18, 9, 2, 3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(12, 9, 1, 1);
      ctx.fillRect(18, 9, 1, 1);
    } else if (direction === "left") {
      ctx.fillRect(11, 9, 2, 3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(11, 9, 1, 1);
    } else {
      ctx.fillRect(19, 9, 2, 3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(20, 9, 1, 1);
    }
  }

  // Aksesori
  if (avatar.accessory === "glasses" && direction !== "up") {
    ctx.fillStyle = "#1e293b";
    if (direction === "down") {
      ctx.fillRect(11, 9, 4, 3);
      ctx.fillRect(17, 9, 4, 3);
      ctx.fillRect(15, 10, 2, 1);
      ctx.fillStyle = "#7dd3fc";
      ctx.fillRect(12, 10, 2, 1);
      ctx.fillRect(18, 10, 2, 1);
    } else if (direction === "left") {
      ctx.fillRect(10, 9, 4, 3);
      ctx.fillStyle = "#7dd3fc";
      ctx.fillRect(11, 10, 2, 1);
    } else {
      ctx.fillRect(18, 9, 4, 3);
      ctx.fillStyle = "#7dd3fc";
      ctx.fillRect(19, 10, 2, 1);
    }
  } else if (avatar.accessory === "hat") {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(7, 2, 18, 3);
    ctx.fillRect(9, 0, 14, 3);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(8, 3, 16, 1);
    ctx.fillRect(10, 1, 12, 2);
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(12, 1, 8, 1);
  } else if (avatar.accessory === "headset") {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(7, 5, 3, 6);
    ctx.fillRect(22, 5, 3, 6);
    ctx.fillRect(9, 2, 14, 2);
    ctx.fillStyle = "#f97316";
    ctx.fillRect(8, 6, 2, 4);
    ctx.fillRect(22, 6, 2, 4);
    ctx.fillRect(10, 3, 12, 1);
  } else if (avatar.accessory === "crown") {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(9, 0, 14, 4);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(10, 1, 12, 3);
    ctx.fillRect(10, 0, 2, 2);
    ctx.fillRect(15, 0, 2, 2);
    ctx.fillRect(20, 0, 2, 2);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(15, 2, 2, 1);
  } else if (avatar.accessory === "scarf") {
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(9, 14, 14, 3);
    ctx.fillStyle = "#f87171";
    ctx.fillRect(18, 16, 3, 5);
  }

  ctx.restore();
}
