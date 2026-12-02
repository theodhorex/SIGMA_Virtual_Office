import { TILE_SIZE } from "@virtual-office/shared";

/**
 * Menggambar tekstur lantai & dinding 32x32 bergaya cozy pixel-art office.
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
    // Rumput hijau pastel halaman luar
    ctx.fillStyle = "#d8f2db";
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    if ((x * 7 + y * 13) % 5 === 0) {
      ctx.fillStyle = "#bce3c2";
      ctx.fillRect(px + 6, py + 12, 3, 2);
      ctx.fillRect(px + 8, py + 10, 2, 2);
    }
    return;
  }

  if (tileId === 3) {
    // Karpet ungu-biru pastel
    ctx.fillStyle = (x + y) % 2 === 0 ? "#9597d8" : "#8d8fd3";
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(px + 4, py + 4, 4, 4);
    ctx.fillRect(px + 20, py + 20, 4, 4);
    return;
  }

  if (tileId === 4) {
    // Keramik putih bermotif lembut
    ctx.fillStyle = "#eef0f8";
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#dfe3f2";
    ctx.fillRect(px + 14, py + 2, 4, 4);
    ctx.fillRect(px + 2, py + 14, 4, 4);
    ctx.fillRect(px + 14, py + 26, 4, 4);
    ctx.fillRect(px + 26, py + 14, 4, 4);
    return;
  }

  if (tileId === 5) {
    // Karpet abu-abu kebiruan (zona tim)
    ctx.fillStyle = (x + y) % 2 === 0 ? "#a3aeb8" : "#9ba6b1";
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "rgba(255,255,255,0.09)";
    ctx.fillRect(px + 2, py + 2, 12, 12);
    ctx.fillRect(px + 18, py + 18, 12, 12);
    return;
  }

  if (tileId === 6) {
    // Air kolam tropis jernih (dasar biru-tosca + batu tepi halus)
    ctx.fillStyle = (x + y) % 2 === 0 ? "#38bdf8" : "#2eb3ec";
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctx.fillRect(px + 5, py + 8, 8, 2);
    ctx.fillRect(px + 18, py + 22, 9, 2);
    return;
  }

  if (tileId === 7) {
    // Jembatan kayu melintasi kolam
    ctx.fillStyle = "#925c36";
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#c08253";
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(px + 1, py + i * 8 + 1, TILE_SIZE - 2, 6);
    }
    ctx.fillStyle = "#784625";
    ctx.fillRect(px, py, TILE_SIZE, 2);
    ctx.fillRect(px, py + TILE_SIZE - 2, TILE_SIZE, 2);
    return;
  }

  // Default (1): Parket kayu krem hangat
  ctx.fillStyle = "#f4e6d2";
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = "#ebd8be";
  ctx.fillRect(px, py + 7, TILE_SIZE, 1);
  ctx.fillRect(px, py + 15, TILE_SIZE, 1);
  ctx.fillRect(px, py + 23, TILE_SIZE, 1);
  ctx.fillRect(px, py + 31, TILE_SIZE, 1);
  const seam = (y % 2) * 16 + ((x * 5) % 8);
  ctx.fillRect(px + seam, py, 1, 8);
  ctx.fillRect(px + ((seam + 14) % 30), py + 16, 1, 8);
}

export function drawWallTile(
  ctx: CanvasRenderingContext2D,
  wallId: number,
  x: number,
  y: number,
): void {
  const px = x * TILE_SIZE;
  const py = y * TILE_SIZE;

  // Bayangan tipis di bawah dinding
  ctx.fillStyle = "rgba(30, 41, 59, 0.14)";
  ctx.fillRect(px, py + TILE_SIZE, TILE_SIZE, 5);

  if (wallId === 2) {
    // Jendela kaca biru-teal terang
    ctx.fillStyle = "#525866";
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(px + 3, py + 4, TILE_SIZE - 6, TILE_SIZE - 8);
    ctx.fillStyle = "#bae6fd";
    ctx.fillRect(px + 5, py + 6, 8, TILE_SIZE - 14);
    ctx.fillStyle = "#475569";
    ctx.fillRect(px + 15, py + 4, 2, TILE_SIZE - 8);
    ctx.fillRect(px + 3, py + 15, TILE_SIZE - 6, 2);
    return;
  }

  // Dinding 2.5D ungu-abu lembut ala Gather
  ctx.fillStyle = "#6c718f";
  ctx.fillRect(px, py, TILE_SIZE, 10);
  ctx.fillStyle = "#8a90b0";
  ctx.fillRect(px, py + 10, TILE_SIZE, 18);
  ctx.fillStyle = "#565a75";
  ctx.fillRect(px, py + 28, TILE_SIZE, 4);
}

/**
 * Menggambar furnitur & objek kantor pixel art (32x32) buatan sendiri secara prosedural.
 */
export function drawOfficeObject(
  ctx: CanvasRenderingContext2D,
  type: string,
  x: number,
  y: number,
): void {
  const px = x * TILE_SIZE;
  const py = y * TILE_SIZE;
  ctx.save();
  ctx.translate(px, py);

  switch (type) {
    case "tree": {
      // Pohon rimbun hijau terang
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      ctx.fillRect(5, 24, 22, 6);
      ctx.fillStyle = "#7c5338";
      ctx.fillRect(12, 18, 8, 10);
      ctx.fillStyle = "#2f855a";
      ctx.fillRect(2, 4, 28, 18);
      ctx.fillStyle = "#48bb78";
      ctx.fillRect(4, 2, 24, 15);
      ctx.fillStyle = "#68d391";
      ctx.fillRect(7, 4, 14, 8);
      break;
    }
    case "pine_tree": {
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      ctx.fillRect(7, 25, 18, 5);
      ctx.fillStyle = "#6b4423";
      ctx.fillRect(13, 21, 6, 7);
      ctx.fillStyle = "#276749";
      ctx.fillRect(5, 14, 22, 9);
      ctx.fillStyle = "#2f855a";
      ctx.fillRect(8, 8, 16, 8);
      ctx.fillStyle = "#48bb78";
      ctx.fillRect(11, 2, 10, 8);
      break;
    }
    case "desk_dual":
    case "desk_monitor": {
      // Meja putih bersih dengan monitor & keyboard
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      ctx.fillRect(1, 27, 30, 4);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(1, 4, 30, 24);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(2, 5, 28, 18);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(2, 23, 28, 4);
      // Monitor
      if (type === "desk_dual") {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(4, 7, 11, 8);
        ctx.fillRect(17, 7, 11, 8);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(5, 8, 9, 6);
        ctx.fillStyle = "#818cf8";
        ctx.fillRect(18, 8, 9, 6);
      } else {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(8, 7, 16, 9);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(9, 8, 14, 7);
      }
      // Keyboard
      ctx.fillStyle = "#64748b";
      ctx.fillRect(9, 18, 14, 3);
      break;
    }
    case "chair": {
      ctx.fillStyle = "rgba(15, 23, 42, 0.15)";
      ctx.fillRect(9, 23, 14, 4);
      ctx.fillStyle = "#334155";
      ctx.fillRect(9, 8, 14, 14);
      ctx.fillStyle = "#475569";
      ctx.fillRect(10, 9, 12, 10);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(11, 6, 10, 3);
      break;
    }
    case "meeting_table": {
      ctx.fillStyle = "#925c36";
      ctx.fillRect(1, 5, 30, 22);
      ctx.fillStyle = "#c08253";
      ctx.fillRect(2, 6, 28, 17);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(11, 10, 10, 7);
      break;
    }
    case "round_table": {
      ctx.fillStyle = "rgba(15, 23, 42, 0.15)";
      ctx.fillRect(5, 24, 22, 5);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(6, 6, 20, 20);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(8, 8, 16, 15);
      // Cangkir / buku kecil di meja
      ctx.fillStyle = "#3b82f6";
      ctx.fillRect(12, 12, 4, 4);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(18, 14, 4, 3);
      break;
    }
    case "sofa_h": {
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      ctx.fillRect(2, 26, 28, 4);
      ctx.fillStyle = "#b47b52";
      ctx.fillRect(1, 5, 30, 21);
      ctx.fillStyle = "#e4b68c";
      ctx.fillRect(3, 7, 26, 15);
      ctx.fillStyle = "#c9956b";
      ctx.fillRect(3, 15, 26, 2);
      break;
    }
    case "sofa_orange": {
      ctx.fillStyle = "#c2410c";
      ctx.fillRect(3, 5, 26, 22);
      ctx.fillStyle = "#f97316";
      ctx.fillRect(5, 7, 22, 16);
      break;
    }
    case "beanbag": {
      ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
      ctx.fillRect(6, 23, 20, 5);
      ctx.fillStyle = (x + y) % 2 === 0 ? "#8b5cf6" : "#ec4899";
      ctx.fillRect(6, 8, 20, 16);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(9, 10, 8, 5);
      break;
    }
    case "bookshelf": {
      ctx.fillStyle = "#475569";
      ctx.fillRect(2, 2, 28, 28);
      ctx.fillStyle = "#334155";
      ctx.fillRect(4, 4, 24, 22);
      const colors = ["#ef4444", "#3b82f6", "#f59e0b", "#10b981", "#a855f7"];
      for (let row = 0; row < 3; row++) {
        for (let b = 0; b < 6; b++) {
          ctx.fillStyle = colors[(row * 3 + b) % colors.length] ?? "#38bdf8";
          ctx.fillRect(5 + b * 4, 5 + row * 7, 3, 5);
        }
      }
      break;
    }
    case "coffee_bar": {
      ctx.fillStyle = "#64748b";
      ctx.fillRect(2, 4, 28, 24);
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(3, 5, 26, 13);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(6, 6, 8, 9);
      ctx.fillStyle = "#8b5cf6";
      ctx.fillRect(19, 9, 4, 4);
      ctx.fillRect(24, 10, 4, 4);
      break;
    }
    case "water_cooler": {
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(8, 12, 16, 17);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(9, 3, 14, 11);
      ctx.fillStyle = "#bae6fd";
      ctx.fillRect(11, 5, 4, 6);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(11, 17, 3, 2);
      ctx.fillStyle = "#2563eb";
      ctx.fillRect(18, 17, 3, 2);
      break;
    }
    case "plant_pot": {
      ctx.fillStyle = "#b45309";
      ctx.fillRect(10, 19, 12, 10);
      ctx.fillStyle = "#2f855a";
      ctx.fillRect(6, 6, 20, 14);
      ctx.fillStyle = "#48bb78";
      ctx.fillRect(9, 4, 14, 10);
      break;
    }
    case "bamboo": {
      ctx.fillStyle = "#475569";
      ctx.fillRect(3, 19, 26, 10);
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(6, 4, 4, 16);
      ctx.fillRect(14, 2, 4, 18);
      ctx.fillRect(22, 5, 4, 15);
      break;
    }
    case "pingpong": {
      ctx.fillStyle = "#15803d";
      ctx.fillRect(2, 4, 28, 24);
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(4, 6, 24, 20);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(4, 15, 24, 2);
      ctx.fillRect(15, 6, 2, 20);
      break;
    }
    case "aquarium": {
      ctx.fillStyle = "#334155";
      ctx.fillRect(2, 4, 28, 24);
      ctx.fillStyle = "#0ea5e9";
      ctx.fillRect(4, 6, 24, 14);
      ctx.fillStyle = "#fb923c";
      ctx.fillRect(9, 11, 4, 2);
      ctx.fillRect(18, 14, 4, 2);
      break;
    }
    case "quest_board": {
      // Papan Misi (kayu dengan sticky notes)
      ctx.fillStyle = "#78350f";
      ctx.fillRect(2, 3, 28, 25);
      ctx.fillStyle = "#d97706";
      ctx.fillRect(4, 5, 24, 20);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(6, 7, 6, 6);
      ctx.fillStyle = "#bbf7d0";
      ctx.fillRect(14, 7, 6, 6);
      ctx.fillStyle = "#fecdd3";
      ctx.fillRect(21, 8, 5, 6);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(7, 16, 18, 6);
      break;
    }
    case "quiz_machine":
    case "arcade_console": {
      // Mesin Kuis / Arcade ungu-hijau
      ctx.fillStyle = "#4c1d95";
      ctx.fillRect(4, 2, 24, 28);
      ctx.fillStyle = "#7c3aed";
      ctx.fillRect(6, 4, 20, 23);
      ctx.fillStyle = type === "quiz_machine" ? "#10b981" : "#38bdf8";
      ctx.fillRect(8, 6, 16, 10);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(9, 19, 4, 3);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(18, 19, 4, 3);
      break;
    }
    case "leaderboard": {
      // Papan Peringkat dengan trofi emas
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(2, 3, 28, 25);
      ctx.fillStyle = "#334155";
      ctx.fillRect(4, 5, 24, 20);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(12, 7, 8, 6);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(6, 16, 20, 2);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(6, 20, 15, 2);
      break;
    }
    default: {
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(4, 4, 24, 24);
    }
  }

  ctx.restore();
}
