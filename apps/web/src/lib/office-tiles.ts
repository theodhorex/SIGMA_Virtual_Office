import { TILE_SIZE } from "@virtual-office/shared";

/**
 * Palet Pixel Art Office Simulation (selaras dengan referensi Gather Town).
 */
const PALETTE = {
  grassPrimary: "#DFF4DE",
  grassLight: "#E9F9E8",
  grassDark: "#7BC586",
  grassClover: "#5EB372",
  woodWarm: "#F4E5D2",
  woodLight: "#F9EDDC",
  woodSeam: "#E7D2B8",
  carpetLavender: "#9B98D6",
  carpetLavenderShade: "#908DCE",
  carpetLavenderHi: "#ABA8E0",
  carpetSlate: "#9AA5AC",
  carpetSlateShade: "#8E99A0",
  carpetSlateHi: "#A7B2B9",
  carpetCream: "#ECD7B8",
  carpetCreamShade: "#DFC39C",
  structureTop: "#525B6E",
  structureTopHi: "#737F96",
  structureMid: "#6A7488",
  structureDark: "#454D5E",
  doorWood: "#B98657",
  doorWoodShade: "#8F6139",
  outline: "#353D4B",
  outlineSoft: "#596475",
  shadow: "rgba(35, 42, 52, 0.16)",
  accentCyan: "#66CFE0",
  accentBlue: "#5D92D0",
  accentOrange: "#F0974E",
  plantGreen: "#5CB36F",
  plantLight: "#86D48F",
  plantHighlight: "#BCEFC0",
  plantDark: "#3B864D",
};

export interface ObjectSpriteSpec {
  w: number;
  h: number;
  ox: number;
  oy: number;
}

export interface ObjectRenderOpts {
  variant?: number;
  joinLeft?: boolean;
  joinRight?: boolean;
  color?: string;
}

const TALL_OBJECTS = new Set([
  "bookshelf",
  "arcade_console",
  "quiz_machine",
  "coffee_bar",
  "water_cooler",
  "whiteboard",
  "quest_board",
  "info_board",
  "leaderboard",
  "coat_rack",
  "wall_tv",
  "wall_art_mondrian",
  "wall_art_wave",
  "locker",
]);

export function getObjectSpriteSpec(type: string): ObjectSpriteSpec {
  if (type === "tree") {
    return { w: 64, h: 64, ox: -16, oy: -28 };
  }
  if (type === "pine_tree") {
    return { w: 48, h: 64, ox: -8, oy: -28 };
  }
  if (type === "koi_pond") {
    return { w: 128, h: 96, ox: 0, oy: 0 };
  }
  if (TALL_OBJECTS.has(type)) {
    return { w: 32, h: 40, ox: 0, oy: -8 };
  }
  return { w: 32, h: 32, ox: 0, oy: 0 };
}

/** Menggambar persegi panjang presisi pada grid piksel HD (0.5 unit = 1px di kanvas 2x). */
function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Kotak piksel dengan sudut tumpul 0.5-unit agar tidak kaku. */
function pixelBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  outline: string,
  fill: string,
): void {
  ctx.fillStyle = outline;
  ctx.fillRect(x + 0.5, y, w - 1, h);
  ctx.fillRect(x, y + 0.5, w, h - 1);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
}

/** Menggambar kursi kantor ergonomis beroda dengan sandaran kepala & lengan. */
function drawErgonomicChair(
  ctx: CanvasRenderingContext2D,
  scheme: { main: string; hi: string; rim: string; arm: string },
): void {
  // Bayangan lembut
  pxRect(ctx, 8, 23.5, 16, 3.5, PALETTE.shadow);
  pxRect(ctx, 10, 27, 12, 1.5, PALETTE.shadow);

  // Kaki bintang 5 + roda
  pxRect(ctx, 15, 20.5, 2, 4, PALETTE.outline);
  pxRect(ctx, 9.5, 24, 13, 1.5, PALETTE.outline);
  pxRect(ctx, 8.5, 25, 2.5, 2, "#2A303B");
  pxRect(ctx, 21, 25, 2.5, 2, "#2A303B");
  pxRect(ctx, 14.5, 25.5, 3, 2, "#2A303B");
  pxRect(ctx, 10.5, 24, 11, 1, "#647084");

  // Sandaran tangan kiri & kanan
  pixelBox(ctx, 6.5, 11.5, 3, 8.5, PALETTE.outline, "#434C5C");
  pxRect(ctx, 7, 12, 2, 5.5, scheme.arm);
  pixelBox(ctx, 22.5, 11.5, 3, 8.5, PALETTE.outline, "#434C5C");
  pxRect(ctx, 23, 12, 2, 5.5, scheme.arm);

  // Dudukan empuk
  pixelBox(ctx, 8.5, 16.5, 15, 6.5, PALETTE.outline, scheme.rim);
  pxRect(ctx, 9.5, 17, 13, 4.5, scheme.main);
  pxRect(ctx, 10.5, 17.5, 11, 2.5, scheme.hi);

  // Sandaran punggung melengkung
  pixelBox(ctx, 9, 6, 14, 11.5, PALETTE.outline, scheme.rim);
  pxRect(ctx, 10, 7, 12, 9.5, scheme.main);
  pxRect(ctx, 11, 7.5, 10, 6, scheme.hi);
  // Jahitan punggung
  pxRect(ctx, 12, 9.5, 8, 0.5, scheme.rim);
  pxRect(ctx, 12, 12, 8, 0.5, scheme.rim);

  // Sandaran kepala (headrest)
  pixelBox(ctx, 11, 2.5, 10, 4, PALETTE.outline, scheme.rim);
  pxRect(ctx, 12, 3.5, 8, 2, scheme.hi);
}

/** Menggambar sofa empuk menyambung dengan bantal lempar & lengan tebal. */
function drawSofaBase(
  ctx: CanvasRenderingContext2D,
  p: {
    rim: string;
    back: string;
    seat: string;
    hi: string;
    pillowA: string;
    pillowB: string;
  },
  joinLeft: boolean,
  joinRight: boolean,
): void {
  const xStart = joinLeft ? 0 : 1;
  const xEnd = joinRight ? TILE_SIZE : TILE_SIZE - 1;
  const wSpan = xEnd - xStart;

  // Bayangan & kaki kayu kecil
  pxRect(ctx, xStart, 25.5, wSpan, 4, PALETTE.shadow);
  if (!joinLeft) pxRect(ctx, 2.5, 25, 3, 2.5, "#6E4A30");
  if (!joinRight) pxRect(ctx, TILE_SIZE - 5.5, 25, 3, 2.5, "#6E4A30");

  // Rangka luar
  ctx.fillStyle = PALETTE.outline;
  ctx.fillRect(xStart, 5, wSpan, 20.5);

  const innerX = joinLeft ? 0 : 2;
  const innerW = (joinRight ? TILE_SIZE : TILE_SIZE - 1) - innerX;

  // Dasar rangka
  pxRect(ctx, innerX, 6, innerW, 18.5, p.rim);
  // Sandaran atas empuk
  pxRect(ctx, innerX, 6.5, innerW, 8.5, p.back);
  pxRect(ctx, innerX + 1, 7, innerW - 2, 2.5, p.hi);
  // Lipatan segmen sandaran
  pxRect(ctx, 15.5, 7, 1, 7.5, p.rim);
  // Bantal duduk empuk
  pxRect(ctx, innerX, 15.5, innerW, 7, p.seat);
  pxRect(ctx, innerX + 1, 16, innerW - 2, 3, p.hi);
  pxRect(ctx, 15.5, 15.5, 1, 7, p.rim);
  // Panel depan bawah
  pxRect(ctx, innerX, 22.5, innerW, 2, p.rim);

  // Kancing / jahitan sandaran
  pxRect(ctx, 8, 10.5, 1.5, 1.5, p.rim);
  pxRect(ctx, 22.5, 10.5, 1.5, 1.5, p.rim);

  // Bantal lempar (throw pillows) di ujung sofa
  if (!joinLeft) {
    pixelBox(ctx, 1, 10, 4.5, 14, PALETTE.outline, p.back);
    pxRect(ctx, 2, 11, 2.5, 11, p.hi);
    pixelBox(ctx, 6, 10, 5.5, 5.5, PALETTE.outline, p.pillowA);
    pxRect(ctx, 7, 11, 3.5, 2.5, "#FFFFFF");
  }
  if (!joinRight) {
    pixelBox(ctx, TILE_SIZE - 5.5, 10, 4.5, 14, PALETTE.outline, p.back);
    pxRect(ctx, TILE_SIZE - 4.5, 11, 2.5, 11, p.hi);
    pixelBox(ctx, TILE_SIZE - 11.5, 10.5, 5, 5, PALETTE.outline, p.pillowB);
  }
}

/** Aksesori realistis di atas meja kerja (monitor ganda, laptop, lampu meja, mug, PC). */
function drawDeskAccessories(
  ctx: CanvasRenderingContext2D,
  type: string,
  variant: number,
  joinLeft: boolean,
  joinRight: boolean,
): void {
  const mode = type === "desk_monitor" ? 2 : type === "desk_dual" ? 0 : variant % 4;

  if (mode === 0) {
    // Monitor ganda + keyboard + mousepad + mug biru
    pixelBox(ctx, 4.5, 5, 10.5, 7, PALETTE.outline, "#263040");
    pxRect(ctx, 5.5, 6, 8.5, 5, "#4E8FE8");
    pxRect(ctx, 6, 6.5, 4, 2, "#8AC4FF");
    pxRect(ctx, 9, 12, 2, 1.5, "#64748B");

    pixelBox(ctx, 16, 5.5, 10.5, 6.5, PALETTE.outline, "#263040");
    pxRect(ctx, 17, 6.5, 8.5, 4.5, "#6B5CE7");
    pxRect(ctx, 18, 7, 5, 1.5, "#B3A8FA");
    pxRect(ctx, 20, 12, 2, 1.5, "#64748B");

    // Keyboard & mouse
    pxRect(ctx, 8.5, 14.5, 9, 2.5, "#334155");
    pxRect(ctx, 9, 15, 8, 1.5, "#94A3B8");
    pxRect(ctx, 19.5, 14.5, 3, 3, "#475569");
    pxRect(ctx, 20, 15, 2, 2, "#CBD5E1");
    // Mug kopi
    if (!joinRight) {
      pixelBox(ctx, 26.5, 13.5, 3, 3.5, PALETTE.outline, "#3B82F6");
      pxRect(ctx, 27, 14, 2, 1, "#93C5FD");
    }
    return;
  }

  if (mode === 1) {
    // Laptop + lampu meja kap oranye + pot sukulen mini
    pixelBox(ctx, 11, 6.5, 10, 6.5, PALETTE.outline, "#334155");
    pxRect(ctx, 12, 7.5, 8, 4.5, "#7DD3FC");
    pxRect(ctx, 12.5, 8, 3.5, 2, "#E0F2FE");
    pxRect(ctx, 10.5, 13, 11, 2.5, "#94A3B8");
    pxRect(ctx, 11.5, 13.5, 9, 1.5, "#E2E8F0");

    // Sukulen mini kiri
    if (!joinLeft) {
      pixelBox(ctx, 4, 11, 4.5, 4.5, PALETTE.outline, "#D97745");
      pxRect(ctx, 4.5, 8.5, 3.5, 3, PALETTE.plantGreen);
      pxRect(ctx, 5.5, 8, 2, 2, PALETTE.plantLight);
    }
    // Lampu meja hangat kanan
    if (!joinRight) {
      pxRect(ctx, 24.5, 13.5, 4, 2, "#8B5A2B");
      pxRect(ctx, 26, 10, 1, 3.5, "#B47B44");
      pixelBox(ctx, 24, 5.5, 5, 4.5, PALETTE.outline, "#F59E0B");
      pxRect(ctx, 25, 6.5, 3, 2, "#FDE68A");
    }
    return;
  }

  if (mode === 2) {
    // Monitor lebar + menara PC di kiri + buku catatan biru di kanan
    if (!joinLeft) {
      pixelBox(ctx, 3, 7, 4.5, 8.5, PALETTE.outline, "#3F4859");
      pxRect(ctx, 4, 8, 2.5, 1, "#60A5FA");
      pxRect(ctx, 4, 12.5, 2.5, 1.5, "#64748B");
    }
    pixelBox(ctx, 9.5, 5.5, 13, 7.5, PALETTE.outline, "#1E293B");
    pxRect(ctx, 10.5, 6.5, 11, 5.5, "#38BDF8");
    pxRect(ctx, 11, 7, 5, 2.5, "#BAE6FD");
    pxRect(ctx, 14.5, 13, 3, 1.5, "#64748B");

    pxRect(ctx, 11, 15.5, 9, 2, "#475569");
    pxRect(ctx, 11.5, 16, 8, 1, "#CBD5E1");
    // Buku catatan
    if (!joinRight) {
      pixelBox(ctx, 24.5, 11.5, 4.5, 5.5, PALETTE.outline, "#3B82F6");
      pxRect(ctx, 25.5, 12.5, 2.5, 3.5, "#EFF6FF");
    }
    return;
  }

  // mode === 3: Monitor + pengontrol game + tumpukan kertas
  pixelBox(ctx, 9, 5.5, 12, 7, PALETTE.outline, "#273142");
  pxRect(ctx, 10, 6.5, 10, 5, "#F472B6");
  pxRect(ctx, 10.5, 7, 5, 2, "#FBCFE8");
  pxRect(ctx, 13.5, 12.5, 3, 1.5, "#64748B");
  pxRect(ctx, 10.5, 15, 8, 2, "#334155");
  // Pengontrol game kecil
  pixelBox(ctx, 3.5, 12.5, 5, 3.5, PALETTE.outline, "#4F46E5");
  pxRect(ctx, 4.5, 13.5, 1, 1, "#FFFFFF");
  pxRect(ctx, 6.5, 13.5, 1, 1, "#FBBF24");
  // Kertas + pulpen
  pxRect(ctx, 23, 12.5, 5, 5, "#CBD5E1");
  pxRect(ctx, 23.5, 12, 4.5, 4.5, "#FFFFFF");
  pxRect(ctx, 24.5, 13.5, 2.5, 0.5, "#94A3B8");
}

/**
 * Menggambar kusen pintu kayu tipis hanya pada sisi yang menempel dengan dinding.
 */
export function drawDoorFrameTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sides: { left?: boolean; right?: boolean; up?: boolean; down?: boolean },
): void {
  const px = x * TILE_SIZE;
  const py = y * TILE_SIZE;

  if (sides.left) {
    pxRect(ctx, px, py + 2, 2.5, TILE_SIZE - 4, PALETTE.doorWoodShade);
    pxRect(ctx, px + 0.5, py + 3, 1.5, TILE_SIZE - 6, PALETTE.doorWood);
  }
  if (sides.right) {
    pxRect(ctx, px + TILE_SIZE - 2.5, py + 2, 2.5, TILE_SIZE - 4, PALETTE.doorWoodShade);
    pxRect(ctx, px + TILE_SIZE - 2, py + 3, 1.5, TILE_SIZE - 6, PALETTE.doorWood);
  }
  if (sides.up) {
    pxRect(ctx, px + 2, py, TILE_SIZE - 4, 2.5, PALETTE.doorWoodShade);
    pxRect(ctx, px + 3, py + 0.5, TILE_SIZE - 6, 1.5, PALETTE.doorWood);
  }
  if (sides.down) {
    pxRect(ctx, px + 2, py + TILE_SIZE - 2.5, TILE_SIZE - 4, 2.5, PALETTE.doorWoodShade);
    pxRect(ctx, px + 3, py + TILE_SIZE - 2, TILE_SIZE - 6, 1.5, PALETTE.doorWood);
  }
}

/**
 * Menggambar tekstur lantai HD (dirender 2x scale = 64x64 piksel per ubin).
 */
export function drawFloorTile(
  ctx: CanvasRenderingContext2D,
  tileId: number,
  x: number,
  y: number,
): void {
  const px = x * TILE_SIZE;
  const py = y * TILE_SIZE;

  if (tileId === 2) {
    // Padang rumput hijau pastel lembut (#DFF4DE) dengan detail helai rumput & semanggi
    pxRect(ctx, px, py, TILE_SIZE, TILE_SIZE, PALETTE.grassPrimary);

    const hash = (x * 37 + y * 19) % 23;
    if (hash === 1 || hash === 9) {
      pxRect(ctx, px + 7, py + 11, 9, 4.5, PALETTE.grassLight);
      pxRect(ctx, px + 9, py + 9.5, 5, 1.5, PALETTE.grassLight);
    } else if (hash === 4 || hash === 16) {
      pxRect(ctx, px + 10, py + 14, 1, 3, PALETTE.grassDark);
      pxRect(ctx, px + 12, py + 12, 1, 5, PALETTE.grassDark);
      pxRect(ctx, px + 14, py + 13.5, 1, 3.5, PALETTE.grassDark);
    } else if (hash === 13) {
      pxRect(ctx, px + 19, py + 20, 3, 2, PALETTE.grassClover);
      pxRect(ctx, px + 20, py + 18.5, 1.5, 1.5, "#FFF9DB");
    }
    return;
  }

  if (tileId === 3) {
    // Karpet lavender lembut dengan anyaman diagonal halus
    pxRect(ctx, px, py, TILE_SIZE, TILE_SIZE, PALETTE.carpetLavender);
    for (let sy = 0; sy < TILE_SIZE; sy += 8) {
      for (let sx = 0; sx < TILE_SIZE; sx += 8) {
        if (((sx + sy) / 8) % 2 === 0) {
          pxRect(ctx, px + sx, py + sy, 4, 4, PALETTE.carpetLavenderShade);
          pxRect(ctx, px + sx + 1, py + sy + 1, 2, 2, PALETTE.carpetLavenderHi);
        }
      }
    }
    return;
  }

  if (tileId === 4) {
    // Keramik putih-lavender bersih bermotif bunga/berlian halus ala Gather
    pxRect(ctx, px, py, TILE_SIZE, TILE_SIZE, "#F3F4FA");
    pxRect(ctx, px, py + TILE_SIZE - 0.5, TILE_SIZE, 0.5, "#E2E6F2");
    pxRect(ctx, px + TILE_SIZE - 0.5, py, 0.5, TILE_SIZE, "#E2E6F2");
    pxRect(ctx, px + 14, py + 12.5, 4, 7, "#E3E6F2");
    pxRect(ctx, px + 12.5, py + 14, 7, 4, "#E3E6F2");
    pxRect(ctx, px + 15, py + 15, 2, 2, "#FFFFFF");
    return;
  }

  if (tileId === 5) {
    // Karpet abu-abu lembut dengan tekstur anyaman halus
    pxRect(ctx, px, py, TILE_SIZE, TILE_SIZE, PALETTE.carpetSlate);
    for (let sy = 0; sy < TILE_SIZE; sy += 8) {
      for (let sx = 0; sx < TILE_SIZE; sx += 8) {
        if (((sx + sy) / 8) % 2 === 0) {
          pxRect(ctx, px + sx, py + sy, 4, 4, PALETTE.carpetSlateShade);
          pxRect(ctx, px + sx + 1, py + sy + 1, 2, 2, PALETTE.carpetSlateHi);
        }
      }
    }
    return;
  }

  if (tileId === 6) {
    // Karpet krem bermotif bingkai persegi (Ruang Rapat Besar)
    pxRect(ctx, px, py, TILE_SIZE, TILE_SIZE, PALETTE.carpetCream);
    pxRect(ctx, px, py + TILE_SIZE - 0.5, TILE_SIZE, 0.5, PALETTE.carpetCreamShade);
    pxRect(ctx, px + TILE_SIZE - 0.5, py, 0.5, TILE_SIZE, PALETTE.carpetCreamShade);
    pxRect(ctx, px + 6, py + 6, 20, 1, PALETTE.carpetCreamShade);
    pxRect(ctx, px + 6, py + 25, 20, 1, PALETTE.carpetCreamShade);
    pxRect(ctx, px + 6, py + 6, 1, 20, PALETTE.carpetCreamShade);
    pxRect(ctx, px + 25, py + 6, 1, 20, PALETTE.carpetCreamShade);
    pxRect(ctx, px + 13, py + 13, 6, 6, "#F5E7D2");
    return;
  }

  if (tileId === 7) {
    // Jembatan kayu hangat dengan paku sudut
    pxRect(ctx, px, py, TILE_SIZE, TILE_SIZE, PALETTE.doorWoodShade);
    for (let i = 0; i < 4; i++) {
      pxRect(ctx, px + 1, py + i * 8 + 1, TILE_SIZE - 2, 6, "#C9966B");
      pxRect(ctx, px + 2.5, py + i * 8 + 2.5, 1, 1, "#7A5230");
      pxRect(ctx, px + TILE_SIZE - 3.5, py + i * 8 + 2.5, 1, 1, "#7A5230");
    }
    return;
  }

  // Default (1): Parket kayu krem hangat bergantian ala Gather
  pxRect(ctx, px, py, TILE_SIZE, TILE_SIZE, (x + y) % 2 === 0 ? PALETTE.woodWarm : PALETTE.woodLight);
  for (let row = 0; row < 4; row++) {
    pxRect(ctx, px, py + row * 8 + 7.5, TILE_SIZE, 0.5, PALETTE.woodSeam);
  }
  const seam = ((y % 2) * 14 + (x * 7)) % 28;
  pxRect(ctx, px + seam, py, 0.5, 8, PALETTE.woodSeam);
  pxRect(ctx, px + ((seam + 15) % 30), py + 16, 0.5, 8, PALETTE.woodSeam);
}

export function drawWallTile(
  ctx: CanvasRenderingContext2D,
  wallId: number,
  x: number,
  y: number,
  joinLeft = false,
  joinRight = false,
): void {
  const px = x * TILE_SIZE;
  const py = y * TILE_SIZE;

  // Bayangan lembut di bawah dinding
  pxRect(ctx, px, py + TILE_SIZE, TILE_SIZE, 4, PALETTE.shadow);

  if (wallId === 2) {
    // Jendela kaca besar 2.5D menyambung mulus ala Gather Town
    pxRect(ctx, px, py, TILE_SIZE, TILE_SIZE, PALETTE.structureTop);
    pxRect(ctx, px, py + 0.5, TILE_SIZE, 1.5, PALETTE.structureTopHi);
    pxRect(ctx, px, py + 2, TILE_SIZE, 4.5, PALETTE.structureMid);

    const x0 = joinLeft ? px : px + 2;
    const x1 = joinRight ? px + TILE_SIZE : px + TILE_SIZE - 2;
    pxRect(ctx, x0, py + 6.5, x1 - x0, TILE_SIZE - 9.5, "#63BED0");
    pxRect(ctx, x0, py + 7.5, x1 - x0, TILE_SIZE - 11.5, "#8AD7E4");
    // Pantulan cahaya diagonal lembut
    pxRect(ctx, px + 5, py + 9, 4, 11, "#D6F6FB");
    pxRect(ctx, px + 10, py + 9, 2, 7, "#D6F6FB");
    pxRect(ctx, px + 20, py + 11, 3.5, 8, "#D6F6FB");

    // Kusen & kisi-kisi kaca
    if (!joinLeft) pxRect(ctx, px, py + 6.5, 2, TILE_SIZE - 9.5, PALETTE.structureDark);
    if (!joinRight) pxRect(ctx, px + TILE_SIZE - 2, py + 6.5, 2, TILE_SIZE - 9.5, PALETTE.structureDark);
    pxRect(ctx, px + 15.5, py + 6.5, 1.5, TILE_SIZE - 9.5, PALETTE.structureDark);
    pxRect(ctx, x0, py + 17, x1 - x0, 1.5, PALETTE.structureDark);
    pxRect(ctx, px, py + TILE_SIZE - 3, TILE_SIZE, 3, PALETTE.structureDark);
    return;
  }

  // Dinding 2.5D Slate dengan garis tepi atas terang & alas gelap
  pxRect(ctx, px, py, TILE_SIZE, 8.5, PALETTE.structureTop);
  pxRect(ctx, px, py + 0.5, TILE_SIZE, 1.5, PALETTE.structureTopHi);
  pxRect(ctx, px, py + 8.5, TILE_SIZE, 20, PALETTE.structureMid);
  pxRect(ctx, px, py + 28.5, TILE_SIZE, 3.5, PALETTE.structureDark);
}

/**
 * Menggambar sprite furnitur & alam pixel art detail tinggi (2x scale) dengan sambungan mulus.
 */
export function drawOfficeObject(
  ctx: CanvasRenderingContext2D,
  type: string,
  x: number,
  y: number,
  opts: ObjectRenderOpts = {},
): void {
  const { variant = 0, joinLeft = false, joinRight = false, color } = opts;
  const px = x * TILE_SIZE;
  const py = y * TILE_SIZE;
  ctx.save();
  ctx.translate(px, py);

  switch (type) {
    case "koi_pond": {
      const cx = 64;
      const cy = 48;
      // Air kolam oval bertingkat
      ctx.fillStyle = "#3793BA";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 48, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#56BDD8";
      ctx.beginPath();
      ctx.ellipse(cx, cy - 1, 44, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#76D0E6";
      ctx.beginPath();
      ctx.ellipse(cx - 4, cy - 4, 32, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Riak air piksel
      pxRect(ctx, cx - 20, cy - 12, 12, 1.5, "rgba(255,255,255,0.45)");
      pxRect(ctx, cx + 8, cy + 10, 14, 1.5, "rgba(255,255,255,0.45)");

      // Daun teratai + bunga teratai
      ctx.fillStyle = PALETTE.plantDark;
      ctx.beginPath();
      ctx.arc(cx - 20, cy + 8, 6.5, 0, Math.PI * 2);
      ctx.arc(cx + 22, cy - 9, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.plantGreen;
      ctx.beginPath();
      ctx.arc(cx - 20.5, cy + 7.5, 5.5, 0, Math.PI * 2);
      ctx.arc(cx + 21.5, cy - 9.5, 5, 0, Math.PI * 2);
      ctx.fill();
      pxRect(ctx, cx - 22, cy + 5.5, 3, 2.5, "#F472B6");
      pxRect(ctx, cx - 21.5, cy + 6, 1.5, 1.5, "#FDF2F8");

      // Ikan koi oranye & putih
      pxRect(ctx, cx - 7, cy - 14, 7.5, 3, PALETTE.accentOrange);
      pxRect(ctx, cx - 9, cy - 14.5, 2, 4, "#FDBA74");
      pxRect(ctx, cx - 2, cy - 13.5, 2.5, 2, "#FFFFFF");

      pxRect(ctx, cx + 4, cy + 4, 6.5, 2.5, "#EF4444");
      pxRect(ctx, cx + 10.5, cy + 3.5, 2, 3.5, "#FCA5A5");
      pxRect(ctx, cx + 5.5, cy + 4.5, 2, 1.5, "#FFFFFF");

      // Cincin batu bulat alami
      const rockAngles = 20;
      for (let i = 0; i < rockAngles; i++) {
        const ang = (i / rockAngles) * Math.PI * 2;
        const rx = cx + Math.cos(ang) * 46;
        const ry = cy + Math.sin(ang) * 32;
        const rSize = i % 3 === 0 ? 9.5 : 7.5;
        ctx.fillStyle = PALETTE.outline;
        ctx.beginPath();
        ctx.arc(rx, ry, rSize + 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = i % 2 === 0 ? "#85929E" : "#9EABB6";
        ctx.beginPath();
        ctx.arc(rx, ry, rSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#C5CFD8";
        ctx.beginPath();
        ctx.arc(rx + 1.5, ry - 1.5, rSize * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      // Semak sudut
      for (const [bx, by] of [
        [14, 18],
        [114, 18],
        [14, 78],
        [114, 78],
      ]) {
        ctx.fillStyle = PALETTE.outline;
        ctx.beginPath();
        ctx.arc(bx!, by!, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.plantDark;
        ctx.beginPath();
        ctx.arc(bx!, by!, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.plantGreen;
        ctx.beginPath();
        ctx.arc(bx!, by! - 1, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.plantLight;
        ctx.beginPath();
        ctx.arc(bx! + 1.5, by! - 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "tree": {
      // Pohon oak rimbun dengan batang berakar & kanopi bertumpuk ala referensi kiri
      ctx.fillStyle = PALETTE.shadow;
      ctx.beginPath();
      ctx.ellipse(32, 56, 17, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Batang + akar bercabang
      pxRect(ctx, 26, 36, 12, 18, PALETTE.outline);
      pxRect(ctx, 23.5, 51, 17, 4.5, PALETTE.outline);
      pxRect(ctx, 27.5, 37, 9, 17, "#855736");
      pxRect(ctx, 25, 52, 14, 2.5, "#855736");
      pxRect(ctx, 30, 38, 3, 14, "#A6734D");
      pxRect(ctx, 28, 41, 1.5, 11, "#6C4428");

      const drawLeafCluster = (cx: number, cy: number, r: number) => {
        ctx.fillStyle = PALETTE.outline;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.plantDark;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.plantGreen;
        ctx.beginPath();
        ctx.arc(cx, cy - 1.5, r - 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.plantLight;
        ctx.beginPath();
        ctx.arc(cx + 1.5, cy - 3.5, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.plantHighlight;
        ctx.beginPath();
        ctx.arc(cx + 2, cy - 5, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      };
      drawLeafCluster(20, 29, 12.5);
      drawLeafCluster(44, 29, 12.5);
      drawLeafCluster(32, 26, 13.5);
      drawLeafCluster(32, 16.5, 14.5);
      break;
    }

    case "pine_tree": {
      ctx.fillStyle = PALETTE.shadow;
      ctx.beginPath();
      ctx.ellipse(24, 56, 13, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      pxRect(ctx, 19.5, 44, 9, 12, PALETTE.outline);
      pxRect(ctx, 21, 45, 6, 10, "#855737");
      pxRect(ctx, 22.5, 45, 2, 9, "#A6734D");

      const tiers = [
        { yTop: 31, halfW: 16.5, h: 14.5 },
        { yTop: 22, halfW: 14, h: 12.5 },
        { yTop: 13, halfW: 11, h: 11.5 },
        { yTop: 4.5, halfW: 7.5, h: 10 },
      ];
      for (const t of tiers) {
        ctx.fillStyle = PALETTE.outline;
        ctx.beginPath();
        ctx.moveTo(24, t.yTop - 1.5);
        ctx.lineTo(24 + t.halfW + 1.5, t.yTop + t.h);
        ctx.lineTo(24 - t.halfW - 1.5, t.yTop + t.h);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = PALETTE.plantDark;
        ctx.beginPath();
        ctx.moveTo(24, t.yTop);
        ctx.lineTo(24 + t.halfW, t.yTop + t.h - 1);
        ctx.lineTo(24 - t.halfW, t.yTop + t.h - 1);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = PALETTE.plantGreen;
        ctx.beginPath();
        ctx.moveTo(24, t.yTop);
        ctx.lineTo(24 + t.halfW - 2.5, t.yTop + t.h - 2.5);
        ctx.lineTo(24 - t.halfW + 2.5, t.yTop + t.h - 2.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = PALETTE.plantLight;
        ctx.beginPath();
        ctx.moveTo(24, t.yTop + 1);
        ctx.lineTo(24 + t.halfW * 0.55, t.yTop + t.h * 0.55);
        ctx.lineTo(24 - t.halfW * 0.2, t.yTop + t.h * 0.55);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case "desk_clean":
    case "desk_dual":
    case "desk_monitor": {
      const xStart = joinLeft ? 0 : 1;
      const xEnd = joinRight ? TILE_SIZE : TILE_SIZE - 1;
      const wSpan = xEnd - xStart;

      pxRect(ctx, xStart, 26.5, wSpan, 4, PALETTE.shadow);
      pxRect(ctx, xStart, 3, wSpan, 24, "#7B879B");

      const topX = joinLeft ? 0 : 2;
      const topW = (joinRight ? TILE_SIZE : TILE_SIZE - 1) - topX;
      // Permukaan atas putih bersih dengan kilau atas
      pxRect(ctx, topX, 4, topW, 17, "#F5F7FB");
      pxRect(ctx, topX, 4, topW, 2, "#FFFFFF");
      // Sisi depan abu-biru + detail laci
      pxRect(ctx, topX, 21, topW, 5, "#CBD3DF");
      pxRect(ctx, topX, 25, topW, 1, "#B0BAC9");
      if (!joinRight) {
        pxRect(ctx, xEnd - 9.5, 22, 6.5, 3, "#B4BFCF");
        pxRect(ctx, xEnd - 7.5, 23, 2.5, 1, "#64748B");
      }
      if (!joinLeft) {
        pxRect(ctx, 2, 26, 2.5, 2.5, "#64748B");
      }
      if (!joinRight) {
        pxRect(ctx, TILE_SIZE - 4.5, 26, 2.5, 2.5, "#64748B");
      }
      if (joinLeft) {
        pxRect(ctx, 0, 4, 0.5, 22, "rgba(123, 135, 155, 0.3)");
      }

      drawDeskAccessories(ctx, type, variant, joinLeft, joinRight);
      break;
    }

    case "desk_reception": {
      const xStart = joinLeft ? 0 : 1;
      const xEnd = joinRight ? TILE_SIZE : TILE_SIZE - 1;
      const wSpan = xEnd - xStart;
      pxRect(ctx, xStart, 26, wSpan, 4, PALETTE.shadow);
      pxRect(ctx, xStart, 5, wSpan, 22, "#7B879B");
      const topX = joinLeft ? 0 : 2;
      const topW = (joinRight ? TILE_SIZE : TILE_SIZE - 1) - topX;
      pxRect(ctx, topX, 6, topW, 13.5, "#F8FAFC");
      pxRect(ctx, topX, 19.5, topW, 6.5, "#CBD5E1");
      pxRect(ctx, topX, 24.5, topW, 1.5, "#94A3B8");
      if (!joinLeft) {
        pixelBox(ctx, 10, 8.5, 10, 6.5, PALETTE.outline, "#1E293B");
        pxRect(ctx, 11, 9.5, 8, 4.5, "#60A5FA");
      }
      break;
    }

    case "chair":
      drawErgonomicChair(ctx, {
        main: "#444D5E",
        hi: "#5D687E",
        rim: "#2E3542",
        arm: "#5A657A",
      });
      break;
    case "chair_red":
      drawErgonomicChair(ctx, {
        main: "#DC5562",
        hi: "#F07A85",
        rim: "#A63742",
        arm: "#8C333C",
      });
      break;
    case "chair_green":
      drawErgonomicChair(ctx, {
        main: "#498C64",
        hi: "#67AD83",
        rim: "#316345",
        arm: "#3B7050",
      });
      break;
    case "chair_blue":
      drawErgonomicChair(ctx, {
        main: "#4B80BC",
        hi: "#6FA2DA",
        rim: "#345C8A",
        arm: "#3F6999",
      });
      break;

    case "lounge_chair_wood": {
      // Kursi kayu hangat ala ruang rapat pantry referensi
      pxRect(ctx, 7, 23.5, 18, 4, PALETTE.shadow);
      pxRect(ctx, 8, 22, 2.5, 4, PALETTE.outline);
      pxRect(ctx, 21.5, 22, 2.5, 4, PALETTE.outline);
      pixelBox(ctx, 7, 6.5, 18, 16.5, PALETTE.outline, "#B67E4B");
      pxRect(ctx, 8.5, 7.5, 15, 4, "#DFB07D");
      pxRect(ctx, 9.5, 12, 13, 7, "#E8C194");
      pxRect(ctx, 10.5, 12.5, 11, 2.5, "#F3D7B3");
      pxRect(ctx, 8, 19.5, 16, 2.5, "#9A673A");
      break;
    }

    case "meeting_table": {
      const xStart = joinLeft ? 0 : 1;
      const xEnd = joinRight ? TILE_SIZE : TILE_SIZE - 1;
      const wSpan = xEnd - xStart;
      pxRect(ctx, xStart, 26, wSpan, 4, PALETTE.shadow);
      pxRect(ctx, xStart, 4, wSpan, 23, "#8C5D39");
      const topX = joinLeft ? 0 : 2;
      const topW = (joinRight ? TILE_SIZE : TILE_SIZE - 1) - topX;
      pxRect(ctx, topX, 5, topW, 18, "#DFB384");
      pxRect(ctx, topX, 5, topW, 2.5, "#EECA9F");
      pxRect(ctx, topX, 23, topW, 3, "#B37E50");
      if (!joinLeft && !joinRight) {
        pixelBox(ctx, 10, 9.5, 11, 7, PALETTE.outline, "#334155");
        pxRect(ctx, 11, 10.5, 9, 5, "#E2E8F0");
      }
      break;
    }

    case "round_table": {
      // Meja bundar kayu + teko teh biru & cangkir ala Gather
      pxRect(ctx, 6, 24.5, 20, 4.5, PALETTE.shadow);
      pxRect(ctx, 9, 20, 3, 6.5, PALETTE.outline);
      pxRect(ctx, 20, 20, 3, 6.5, PALETTE.outline);
      pxRect(ctx, 14.5, 21, 3, 6, "#64748B");

      ctx.fillStyle = PALETTE.outline;
      ctx.beginPath();
      ctx.arc(16, 14.5, 11.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#C38F63";
      ctx.beginPath();
      ctx.arc(16, 14.5, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#E8C396";
      ctx.beginPath();
      ctx.arc(16, 13.5, 8.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#F4D9B6";
      ctx.beginPath();
      ctx.arc(15, 11.5, 5, 0, Math.PI * 2);
      ctx.fill();

      // Teko & cangkir di atas meja
      pixelBox(ctx, 11, 10, 5.5, 5, PALETTE.outline, "#5D92D0");
      pxRect(ctx, 12, 11, 3, 2, "#93C5FD");
      pixelBox(ctx, 18.5, 13, 3.5, 3.5, PALETTE.outline, "#FFFFFF");
      pxRect(ctx, 19, 13.5, 2.5, 1.5, "#6F4E37");
      break;
    }

    case "sofa_h":
      drawSofaBase(
        ctx,
        {
          rim: "#BD7250",
          back: "#E8A280",
          seat: "#F5C4A4",
          hi: "#FADAC2",
          pillowA: "#60A5FA",
          pillowB: "#FBBF24",
        },
        joinLeft,
        joinRight,
      );
      break;
    case "sofa_blue":
      drawSofaBase(
        ctx,
        {
          rim: "#29558C",
          back: "#427DC2",
          seat: "#639CE0",
          hi: "#88B9F0",
          pillowA: "#F472B6",
          pillowB: "#FDE047",
        },
        joinLeft,
        joinRight,
      );
      break;
    case "sofa_orange":
      drawSofaBase(
        ctx,
        {
          rim: "#B85E24",
          back: "#EC883E",
          seat: "#F7B374",
          hi: "#FBD0A2",
          pillowA: "#FFFFFF",
          pillowB: "#38BDF8",
        },
        false,
        false,
      );
      break;

    case "beanbag": {
      pxRect(ctx, 6, 24.5, 20, 4, PALETTE.shadow);
      const palette = [
        { rim: "#3668A3", base: "#5792D6", hi: "#9EC7F5" },
        { rim: "#B03970", base: "#E95D9D", hi: "#F7A6CB" },
        { rim: "#6964A6", base: "#938ED4", hi: "#C7C3EE" },
      ];
      const p = palette[variant % palette.length]!;
      ctx.fillStyle = PALETTE.outline;
      ctx.beginPath();
      ctx.ellipse(16, 17, 10.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.rim;
      ctx.beginPath();
      ctx.ellipse(16, 17, 9.3, 8.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.base;
      ctx.beginPath();
      ctx.ellipse(16, 15.5, 8.2, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.hi;
      ctx.beginPath();
      ctx.ellipse(17.5, 13, 4, 3, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // Lipatan jahitan atas beanbag
      pxRect(ctx, 14.5, 11.5, 3, 1, p.rim);
      break;
    }

    case "bookshelf": {
      const xStart = joinLeft ? 0 : 1;
      const xEnd = joinRight ? TILE_SIZE : TILE_SIZE - 1;
      const wSpan = xEnd - xStart;
      pxRect(ctx, xStart, 36, wSpan, 3.5, PALETTE.shadow);
      pxRect(ctx, xStart, 4, wSpan, 33, PALETTE.outline);
      const inX = joinLeft ? 0 : 2;
      const inW = (joinRight ? TILE_SIZE : TILE_SIZE - 1) - inX;
      pxRect(ctx, inX, 5, inW, 31, "#444E64");
      pxRect(ctx, inX + 1.5, 7, inW - 3, 27, "#262C3D");
      // Papan rak dengan highlight tipis
      pxRect(ctx, inX + 1.5, 15, inW - 3, 2, "#5B6882");
      pxRect(ctx, inX + 1.5, 24, inW - 3, 2, "#5B6882");

      const colors = [
        PALETTE.accentOrange,
        PALETTE.accentCyan,
        PALETTE.accentBlue,
        PALETTE.plantGreen,
        "#F472B6",
        "#E2E8F0",
      ];
      for (let row = 0; row < 3; row++) {
        for (let b = 0; b < 6; b++) {
          const bh = b % 2 === 0 ? 6.5 : 5.5;
          const by = 8.5 + row * 9 + (6.5 - bh);
          pxRect(ctx, inX + 2.5 + b * 4, by, 3, bh, colors[(row * 3 + b) % colors.length]!);
          pxRect(ctx, inX + 3 + b * 4, by + 1, 1.5, 0.5, "rgba(255,255,255,0.5)");
        }
      }
      if (!joinLeft) {
        pixelBox(ctx, 20.5, 1.5, 6, 3.5, PALETTE.outline, "#CBD5E1");
        pxRect(ctx, 21.5, 0, 4, 2.5, PALETTE.plantGreen);
        pxRect(ctx, 24.5, 2, 2, 3, PALETTE.plantLight);
      }
      break;
    }

    case "locker": {
      pxRect(ctx, 3, 35, 26, 4, PALETTE.shadow);
      pixelBox(ctx, 3, 5, 26, 31, PALETTE.outline, "#5D697D");
      pxRect(ctx, 4.5, 6.5, 23, 28, "#728096");
      pxRect(ctx, 15.5, 6.5, 1, 28, "#3B4454");
      // Lubang ventilasi atas & pegangan
      for (let i = 0; i < 3; i++) {
        pxRect(ctx, 6.5, 9 + i * 2, 6, 1, "#3B4454");
        pxRect(ctx, 19.5, 9 + i * 2, 6, 1, "#3B4454");
      }
      pxRect(ctx, 12, 18, 2, 4, "#E2E8F0");
      pxRect(ctx, 18, 18, 2, 4, "#E2E8F0");
      break;
    }

    case "wall_tv": {
      pixelBox(ctx, 2, 9.5, 28, 19, PALETTE.outline, "#1E293B");
      pxRect(ctx, 3.5, 11, 25, 16, "#334155");
      pxRect(ctx, 4.5, 12, 23, 14, "#475569");
      pxRect(ctx, 6, 13, 8, 11, "rgba(255,255,255,0.14)");
      pxRect(ctx, 14, 28.5, 4, 2, PALETTE.outline);
      break;
    }

    case "wall_art_mondrian": {
      pixelBox(ctx, 3, 7, 26, 22, PALETTE.outline, "#FFFFFF");
      pxRect(ctx, 4.5, 8.5, 23, 19, "#F8FAFC");
      pxRect(ctx, 4.5, 8.5, 10.5, 9.5, "#E11D48");
      pxRect(ctx, 17, 19, 10.5, 8.5, "#2563EB");
      pxRect(ctx, 4.5, 20, 7.5, 7.5, "#FACC15");
      pxRect(ctx, 15, 8.5, 1.5, 19, "#1E293B");
      pxRect(ctx, 4.5, 18, 23, 1.5, "#1E293B");
      break;
    }

    case "wall_art_wave": {
      pixelBox(ctx, 2, 7, 28, 22, PALETTE.outline, "#F8FAFC");
      pxRect(ctx, 4, 9, 24, 18, "#EFF6FF");
      pxRect(ctx, 5.5, 11, 8, 3.5, "#3B82F6");
      pxRect(ctx, 14.5, 14, 11.5, 3.5, "#2563EB");
      pxRect(ctx, 7, 19, 14, 3.5, "#3B82F6");
      pxRect(ctx, 9, 15, 7, 2.5, "#93C5FD");
      pxRect(ctx, 18, 10.5, 7, 2.5, "#60A5FA");
      break;
    }

    case "coat_rack": {
      pxRect(ctx, 10, 34, 12, 4, PALETTE.shadow);
      pxRect(ctx, 14.5, 8, 3, 28, PALETTE.outline);
      pxRect(ctx, 9, 34, 14, 2.5, PALETTE.outline);
      pxRect(ctx, 15, 9, 2, 25, "#94A3B8");
      pxRect(ctx, 10, 11, 12, 2, "#64748B");
      pixelBox(ctx, 8.5, 13, 5, 9, PALETTE.outline, PALETTE.accentBlue);
      pixelBox(ctx, 18.5, 13, 5, 8, PALETTE.outline, PALETTE.accentOrange);
      break;
    }

    case "coffee_bar": {
      // Konter kopi + mesin espresso bertingkat + 2 mug ungu ala Gather kanan atas
      pxRect(ctx, 2, 35, 28, 4, PALETTE.shadow);
      pixelBox(ctx, 2, 10, 28, 26, PALETTE.outline, "#3F495A");
      pxRect(ctx, 3.5, 11.5, 25, 10, "#F1F5F9");
      pxRect(ctx, 3.5, 21.5, 25, 13, "#4A5568");
      pxRect(ctx, 5, 23.5, 10, 9, "#64748B");
      pxRect(ctx, 17, 23.5, 10, 9, "#64748B");
      pxRect(ctx, 9, 26.5, 2, 1.5, "#CBD5E1");
      pxRect(ctx, 21, 26.5, 2, 1.5, "#CBD5E1");

      // Mesin espresso hitam-perak
      pixelBox(ctx, 4.5, 3, 11, 15, PALETTE.outline, "#64748B");
      pxRect(ctx, 5.5, 4, 9, 4, "#94A3B8");
      pxRect(ctx, 7, 5.5, 1.5, 1, "#EF4444");
      pxRect(ctx, 9.5, 5.5, 1.5, 1, "#22C55E");
      pxRect(ctx, 6.5, 8.5, 7, 7, "#1E293B");
      // Teko kaca berisi kopi
      pxRect(ctx, 8, 10.5, 4, 4.5, "#94A3B8");
      pxRect(ctx, 8.5, 12, 3, 2.5, "#3B2314");

      // 2 Mug ungu & putih
      pixelBox(ctx, 18, 13.5, 4, 4, PALETTE.outline, "#8B5CF6");
      pxRect(ctx, 19, 14.5, 2, 1, "#DDD6FE");
      pixelBox(ctx, 23.5, 14, 4, 4, PALETTE.outline, "#8B5CF6");
      break;
    }

    case "water_cooler": {
      pxRect(ctx, 8, 35, 16, 3.5, PALETTE.shadow);
      pixelBox(ctx, 8, 16, 16, 20, PALETTE.outline, "#E2E8F0");
      pxRect(ctx, 9.5, 17, 13, 17.5, "#F8FAFC");
      // Baki tetesan & keran merah-biru
      pxRect(ctx, 10, 21, 12, 4, "#CBD5E1");
      pxRect(ctx, 11.5, 21.5, 2.5, 2.5, "#EF4444");
      pxRect(ctx, 18, 21.5, 2.5, 2.5, "#3B82F6");

      // Galon biru transparan di atas
      pixelBox(ctx, 9, 4, 14, 12.5, PALETTE.outline, "#38BDF8");
      pxRect(ctx, 10.5, 5.5, 11, 9.5, "#7DD3FC");
      pxRect(ctx, 11.5, 6.5, 3, 7, "#E0F2FE");
      pxRect(ctx, 13, 2.5, 6, 2, PALETTE.outline);
      break;
    }

    case "plant_pot": {
      pxRect(ctx, 8, 25, 16, 4, PALETTE.shadow);
      const pVariant = variant % 3;
      const potColor = pVariant === 1 ? "#C97B55" : pVariant === 2 ? "#64748B" : "#E2E8F0";
      const potShade = pVariant === 1 ? "#A35D3B" : pVariant === 2 ? "#475569" : "#CBD5E1";

      pixelBox(ctx, 9, 18, 14, 9, PALETTE.outline, potColor);
      pxRect(ctx, 8.5, 17.5, 15, 2.5, PALETTE.outline);
      pxRect(ctx, 9.5, 18, 13, 1.5, potColor);
      pxRect(ctx, 10, 24, 12, 2, potShade);

      // Rimbunan daun bertingkat (bukan 1 lingkaran polos)
      const leaves = [
        [10.5, 12.5, 5.5],
        [21.5, 12.5, 5.5],
        [16, 9, 6.5],
        [12, 8, 4.5],
        [20, 8, 4.5],
      ];
      for (const [lx, ly, lr] of leaves) {
        ctx.fillStyle = PALETTE.outline;
        ctx.beginPath();
        ctx.arc(lx!, ly!, lr! + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const [lx, ly, lr] of leaves) {
        ctx.fillStyle = PALETTE.plantDark;
        ctx.beginPath();
        ctx.arc(lx!, ly!, lr!, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.plantGreen;
        ctx.beginPath();
        ctx.arc(lx!, ly! - 1, lr! - 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.plantLight;
      ctx.beginPath();
      ctx.arc(16.5, 7.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
      pxRect(ctx, 15.5, 6, 2, 1.5, PALETTE.plantHighlight);
      break;
    }

    case "bamboo": {
      // Pot batu gelap + batang bambu beruas + daun bambu rimbun ala referensi tengah
      pxRect(ctx, 3, 27, 26, 3, PALETTE.shadow);
      pixelBox(ctx, 3, 20, 26, 8.5, PALETTE.outline, "#475569");
      pxRect(ctx, 4.5, 21.5, 23, 5.5, "#64748B");

      const stalks = [6.5, 11.5, 16.5, 21.5];
      for (const sx of stalks) {
        pxRect(ctx, sx, 4, 3, 17, PALETTE.outline);
        pxRect(ctx, sx + 0.5, 4.5, 2, 16, PALETTE.plantGreen);
        pxRect(ctx, sx + 0.5, 9, 2, 0.5, PALETTE.plantDark);
        pxRect(ctx, sx + 0.5, 14, 2, 0.5, PALETTE.plantDark);
      }
      // Daun bambu berlapis
      const leafSpots = [
        [5, 4, 7, 4],
        [12, 2, 8, 4.5],
        [20, 4.5, 7, 4],
        [8, 8.5, 7, 3.5],
        [17, 9, 7, 3.5],
      ];
      for (const [lx, ly, lw, lh] of leafSpots) {
        pixelBox(ctx, lx!, ly!, lw!, lh!, PALETTE.outline, PALETTE.plantGreen);
        pxRect(ctx, lx! + 1, ly! + 1, lw! - 2, 1.5, PALETTE.plantLight);
      }
      break;
    }

    case "pingpong": {
      // Meja pingpong hijau berbingkai putih + net di tengah + bet & bola
      pxRect(ctx, 2, 26.5, 28, 4, PALETTE.shadow);
      pxRect(ctx, 5, 25, 2, 3, PALETTE.outline);
      pxRect(ctx, 25, 25, 2, 3, PALETTE.outline);

      pixelBox(ctx, 2, 4, 28, 22, PALETTE.outline, "#FFFFFF");
      pxRect(ctx, 3.5, 5.5, 25, 19, "#2D7A4D");
      pxRect(ctx, 4.5, 6.5, 23, 17, "#3B9B63");
      // Garis tengah putih
      pxRect(ctx, 15.5, 6.5, 1, 17, "#E2E8F0");
      // Net melintang horizontal dengan tiang kiri-kanan
      pxRect(ctx, 1.5, 14, 29, 2.5, "#1E293B");
      pxRect(ctx, 3, 14.5, 26, 1.5, "#F8FAFC");
      // Bet & bola
      pxRect(ctx, 7, 9, 3, 3, "#EF4444");
      pxRect(ctx, 8, 12, 1, 2, "#92400E");
      pxRect(ctx, 21, 19, 1.5, 1.5, "#FFFFFF");
      break;
    }

    case "aquarium": {
      pxRect(ctx, 2, 26.5, 28, 4, PALETTE.shadow);
      pixelBox(ctx, 2, 4, 28, 23, PALETTE.outline, "#3F495A");
      pxRect(ctx, 3.5, 5.5, 25, 14.5, "#38BDF8");
      pxRect(ctx, 4.5, 6.5, 23, 3, "#BAE6FD");
      // Pasir & tanaman air
      pxRect(ctx, 3.5, 17.5, 25, 2.5, "#E2C799");
      pxRect(ctx, 6, 13, 2.5, 5, PALETTE.plantGreen);
      pxRect(ctx, 22.5, 12, 2.5, 6, PALETTE.plantGreen);
      // Ikan kecil
      pxRect(ctx, 10, 11.5, 3.5, 2, PALETTE.accentOrange);
      pxRect(ctx, 17, 13.5, 3.5, 2, "#F472B6");
      pxRect(ctx, 13, 9, 1, 1, "#FFFFFF");
      break;
    }

    case "quest_board": {
      pixelBox(ctx, 2, 7, 28, 29, PALETTE.outline, "#B87A4B");
      pxRect(ctx, 4.5, 9.5, 23, 23, "#F5D9A6");
      pxRect(ctx, 6.5, 11.5, 5, 5, "#FEF08A");
      pxRect(ctx, 13.5, 11.5, 5, 5, PALETTE.grassPrimary);
      pxRect(ctx, 20.5, 12.5, 4.5, 5, PALETTE.accentOrange);
      pxRect(ctx, 6.5, 19.5, 18.5, 9, "#FFFFFF");
      pxRect(ctx, 8, 21.5, 12, 1, "#94A3B8");
      pxRect(ctx, 8, 24.5, 15, 1, "#CBD5E1");
      break;
    }

    case "quiz_machine":
    case "arcade_console": {
      pxRect(ctx, 4, 35, 24, 4, PALETTE.shadow);
      pixelBox(ctx, 4, 4, 24, 32, PALETTE.outline, "#7E78C9");
      pxRect(ctx, 5.5, 5.5, 21, 29, PALETTE.carpetLavender);
      pixelBox(ctx, 7.5, 8.5, 17, 13, PALETTE.outline, type === "quiz_machine" ? PALETTE.plantGreen : "#38BDF8");
      pxRect(ctx, 9.5, 10.5, 7, 2, "#FFFFFF");
      // Joystick & tombol
      pxRect(ctx, 8.5, 24.5, 3, 4, "#EF4444");
      pxRect(ctx, 17.5, 25, 3, 2.5, PALETTE.accentOrange);
      pxRect(ctx, 21.5, 25, 3, 2.5, PALETTE.accentBlue);
      break;
    }

    case "leaderboard": {
      pixelBox(ctx, 2, 7, 28, 28, PALETTE.outline, "#3F495A");
      pxRect(ctx, 4, 9, 24, 24, "#1E293B");
      pxRect(ctx, 12, 11, 8, 6, "#FBBF24");
      pxRect(ctx, 6, 20.5, 20, 2, PALETTE.accentCyan);
      pxRect(ctx, 6, 25, 15, 2, "#E2E8F0");
      break;
    }

    case "whiteboard": {
      pxRect(ctx, 4, 35, 24, 3.5, PALETTE.shadow);
      pxRect(ctx, 6, 30, 3, 6, PALETTE.outline);
      pxRect(ctx, 23, 30, 3, 6, PALETTE.outline);
      pixelBox(ctx, 2, 5, 28, 26, PALETTE.outline, "#94A3B8");
      pxRect(ctx, 4, 7, 24, 22, "#FFFFFF");
      pxRect(ctx, 7, 11, 10, 2, PALETTE.accentBlue);
      pxRect(ctx, 9, 16, 14, 2, PALETTE.accentOrange);
      pxRect(ctx, 7, 21, 8, 2, PALETTE.plantGreen);
      break;
    }

    case "board_game": {
      pxRect(ctx, 2, 26, 28, 4, PALETTE.shadow);
      pixelBox(ctx, 2, 4, 28, 23, PALETTE.outline, "#B87A4B");
      pxRect(ctx, 4.5, 6.5, 23, 18, PALETTE.woodLight);
      pxRect(ctx, 8, 10, 5, 5, PALETTE.accentOrange);
      pxRect(ctx, 19, 10, 5, 5, PALETTE.accentBlue);
      pxRect(ctx, 13, 17, 6, 5, PALETTE.plantGreen);
      break;
    }

    case "info_board": {
      pixelBox(ctx, 2, 7, 28, 28, PALETTE.outline, PALETTE.accentBlue);
      pxRect(ctx, 4.5, 9.5, 23, 23, "#F8FAFC");
      pxRect(ctx, 14, 12, 4, 4, PALETTE.accentBlue);
      pxRect(ctx, 7, 20, 18, 2, PALETTE.carpetSlate);
      pxRect(ctx, 7, 25, 14, 2, PALETTE.carpetSlate);
      break;
    }

    case "custom_embed": {
      pixelBox(ctx, 2, 4, 28, 24, PALETTE.outline, PALETTE.structureDark);
      pxRect(ctx, 4.5, 6.5, 23, 16, PALETTE.accentCyan);
      pxRect(ctx, 11, 12, 10, 4, "#E8FAFD");
      break;
    }

    case "cone": {
      pixelBox(ctx, 8, 21, 16, 7, PALETTE.outline, PALETTE.accentOrange);
      pxRect(ctx, 11, 14, 10, 8, PALETTE.accentOrange);
      pxRect(ctx, 12, 11, 8, 3, "#FFFFFF");
      pxRect(ctx, 13, 7, 6, 4, PALETTE.accentOrange);
      break;
    }

    case "speed_boost": {
      pxRect(ctx, 2, 2, 28, 28, "rgba(101, 185, 121, 0.28)");
      pxRect(ctx, 8, 10, 4, 12, PALETTE.plantGreen);
      pxRect(ctx, 12, 13, 4, 6, PALETTE.plantGreen);
      pxRect(ctx, 18, 10, 4, 12, PALETTE.plantGreen);
      pxRect(ctx, 22, 13, 4, 6, PALETTE.plantGreen);
      break;
    }

    default: {
      pixelBox(ctx, 4, 4, 24, 24, PALETTE.outline, PALETTE.carpetSlate);
    }
  }

  if (color) {
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = color;
    ctx.fillRect(-32, -32, 160, 160);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  ctx.restore();
}


/**
 * Menggambar lapisan depan kursi (sandaran belakang atau lengan samping) yang berada
 * di depan avatar saat duduk menghadap ke atas ("up") atau samping ("left" / "right").
 */
export function drawSeatFrontOverlay(
  ctx: CanvasRenderingContext2D,
  type: string,
  direction: "up" | "down" | "left" | "right",
): void {
  if (direction === "down") return;

  const chairSchemes: Record<string, { main: string; hi: string; rim: string; arm: string }> = {
    chair: { main: "#444D5E", hi: "#5D687E", rim: "#2E3542", arm: "#5A657A" },
    chair_red: { main: "#DC5562", hi: "#F07A85", rim: "#A63742", arm: "#8C333C" },
    chair_green: { main: "#498C64", hi: "#67AD83", rim: "#316345", arm: "#3B7050" },
    chair_blue: { main: "#4B80BC", hi: "#6FA2DA", rim: "#345C8A", arm: "#3F6999" },
  };

  if (type === "lounge_chair_wood") {
    if (direction === "up") {
      pxRect(ctx, 8, 22, 2.5, 4, PALETTE.outline);
      pxRect(ctx, 21.5, 22, 2.5, 4, PALETTE.outline);
      pixelBox(ctx, 7.5, 13, 17, 10, PALETTE.outline, "#B67E4B");
      pxRect(ctx, 9, 14, 14, 7.5, "#DFB07D");
      pxRect(ctx, 10, 15, 12, 2, "#EECA9F");
    } else {
      // Samping kiri/kanan: rangka lengan & kaki depan menutupi pinggul/kaki
      pxRect(ctx, 8, 22, 2.5, 4, PALETTE.outline);
      pxRect(ctx, 21.5, 22, 2.5, 4, PALETTE.outline);
      pixelBox(ctx, 7.5, 18, 17, 4.5, PALETTE.outline, "#C9925B");
      pxRect(ctx, 9, 19, 14, 2, "#E8C194");
      const armX = direction === "right" ? 7.5 : 21.5;
      pixelBox(ctx, armX, 14, 3, 7, PALETTE.outline, "#B67E4B");
    }
    return;
  }

  const sc = chairSchemes[type];
  if (!sc) return;

  if (direction === "up") {
    // Roda kaki bintang 5 + sandaran tangan + sandaran punggung di depan punggung avatar
    pxRect(ctx, 15, 21.5, 2, 3.5, PALETTE.outline);
    pxRect(ctx, 9.5, 24.5, 13, 1.5, PALETTE.outline);
    pxRect(ctx, 8.5, 25.5, 2.5, 2, "#2A303B");
    pxRect(ctx, 21, 25.5, 2.5, 2, "#2A303B");
    pxRect(ctx, 14.5, 26, 3, 2, "#2A303B");
    pxRect(ctx, 10.5, 24.5, 11, 1, "#647084");

    pixelBox(ctx, 6.5, 14, 3, 7, PALETTE.outline, "#434C5C");
    pxRect(ctx, 7, 14.5, 2, 4.5, sc.arm);
    pixelBox(ctx, 22.5, 14, 3, 7, PALETTE.outline, "#434C5C");
    pxRect(ctx, 23, 14.5, 2, 4.5, sc.arm);

    pixelBox(ctx, 9, 12.5, 14, 10.5, PALETTE.outline, sc.rim);
    pxRect(ctx, 10, 13.5, 12, 8.5, sc.main);
    pxRect(ctx, 11, 14, 10, 5, sc.hi);
    pxRect(ctx, 12, 16.5, 8, 0.5, sc.rim);
    pxRect(ctx, 12, 19, 8, 0.5, sc.rim);
  } else {
    // Samping kiri/kanan: bibir dudukan + kaki roda + sandaran belakang di sisi berlawanan
    pxRect(ctx, 15, 22, 2, 3, PALETTE.outline);
    pxRect(ctx, 10, 24.5, 12, 1.5, PALETTE.outline);
    pxRect(ctx, 9, 25.5, 2.5, 2, "#2A303B");
    pxRect(ctx, 20.5, 25.5, 2.5, 2, "#2A303B");
    pixelBox(ctx, 8.5, 18.5, 15, 4, PALETTE.outline, sc.rim);
    pxRect(ctx, 9.5, 19.5, 13, 2, sc.main);
    const armX = direction === "right" ? 7.5 : 21.5;
    pixelBox(ctx, armX, 14.5, 3, 6.5, PALETTE.outline, sc.arm);
  }
}
