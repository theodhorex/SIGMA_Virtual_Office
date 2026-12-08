import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import type { RoomData } from "@virtual-office/shared";

const prisma = new PrismaClient();

function createLobbyRoomData(): RoomData {
  const w = 44;
  const h = 29;
  const floor = Array.from({ length: w * h }, () => 2); // Default hamparan rumput luar gedung
  const wall = Array.from({ length: w * h }, () => 0);

  const setFloorRect = (
    x0: number,
    y0: number,
    rw: number,
    rh: number,
    tileId: number,
  ) => {
    for (let y = y0; y < y0 + rh; y++) {
      for (let x = x0; x < x0 + rw; x++) {
        if (x >= 0 && y >= 0 && x < w && y < h) {
          floor[y * w + x] = tileId;
        }
      }
    }
  };

  const setWall = (x: number, y: number, tileId = 1) => {
    if (x >= 0 && y >= 0 && x < w && y < h) {
      wall[y * w + x] = tileId;
    }
  };

  const setWallLine = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    tileId = 1,
  ) => {
    const dx = Math.sign(x1 - x0);
    const dy = Math.sign(y1 - y0);
    let x = x0;
    let y = y0;
    while (true) {
      setWall(x, y, tileId);
      if (x === x1 && y === y1) break;
      x += dx;
      y += dy;
    }
  };

  // Lantai Dasar Gedung Utama (x: 5..38, y: 9..21)
  setFloorRect(5, 9, 34, 13, 1);

  // Baris Atas (y: 3..8): 6 Ruang Fokus Lavender + Taman Kolam Koi Tengah (x: 19..24)
  setFloorRect(4, 3, 5, 6, 3);
  setFloorRect(9, 3, 5, 6, 3);
  setFloorRect(14, 3, 5, 6, 3);
  setFloorRect(19, 3, 6, 6, 2); // Taman Tengah Kolam Koi
  setFloorRect(25, 3, 5, 6, 3);
  setFloorRect(30, 3, 5, 6, 3);
  setFloorRect(35, 3, 5, 6, 3);

  // Sisi Kiri Menjorok (x: 1..5, y: 9..22): Pantry Atas & Perpustakaan Bawah
  setFloorRect(1, 9, 4, 6, 4);
  setFloorRect(1, 15, 4, 7, 5);

  // Area Tengah: Pod Tim 1 (Slate), Central Couches (Slate), Pod Tim 2 (Lavender)
  setFloorRect(8, 12, 8, 7, 5);
  setFloorRect(18, 12, 8, 8, 5);
  setFloorRect(27, 12, 9, 7, 3);

  // Sisi Kanan Menjorok (x: 39..42, y: 9..22): Lounge Teal & Ruang Whiteboard
  setFloorRect(39, 9, 4, 6, 5);
  setFloorRect(39, 15, 4, 7, 4);

  // Baris Bawah (y: 22..27)
  setFloorRect(5, 22, 10, 6, 3);   // Ruang Kerja Kursi Merah
  setFloorRect(15, 22, 8, 6, 4);   // Lounge Sofa Biru
  setFloorRect(23, 22, 7, 6, 1);   // Resepsionis
  setFloorRect(30, 22, 9, 6, 6);   // Ruang Rapat Besar Karpet Krem Bermotif

  // Dinding Ruang Atas (y=3..8)
  setWallLine(4, 3, 18, 3, 1);
  setWallLine(25, 3, 39, 3, 1);
  setWallLine(4, 3, 4, 8, 1);
  setWallLine(9, 4, 9, 8, 1);
  setWallLine(14, 4, 14, 8, 1);
  setWallLine(19, 3, 19, 8, 1);
  setWallLine(25, 3, 25, 8, 1);
  setWallLine(30, 4, 30, 8, 1);
  setWallLine(35, 4, 35, 8, 1);
  setWallLine(39, 3, 39, 8, 1);

  // Jendela Lebar 3-ubin di tiap ruang atas
  setWallLine(5, 3, 7, 3, 2);
  setWallLine(10, 3, 12, 3, 2);
  setWallLine(15, 3, 17, 3, 2);
  setWallLine(26, 3, 28, 3, 2);
  setWallLine(31, 3, 33, 3, 2);
  setWallLine(36, 3, 38, 3, 2);

  // Sekat Horizontal y=8 (pintu tiap ruang atas & jalan masuk taman 2-ubin)
  setWallLine(5, 8, 38, 8, 1);
  setWall(6, 8, 0);
  setWall(11, 8, 0);
  setWall(16, 8, 0);
  setWall(21, 8, 0);
  setWall(22, 8, 0);
  setWall(27, 8, 0);
  setWall(32, 8, 0);
  setWall(37, 8, 0);

  // Dinding Sisi Kiri (x: 1..5, y: 9..22)
  setWallLine(1, 9, 4, 9, 1);
  setWallLine(2, 9, 3, 9, 2); // Jendela kiri atas
  setWallLine(1, 9, 1, 22, 1);
  setWallLine(1, 22, 4, 22, 1);
  setWallLine(2, 22, 3, 22, 2); // Jendela kiri bawah
  setWallLine(2, 15, 4, 15, 1);
  setWallLine(5, 9, 5, 22, 1);
  setWall(5, 11, 0);
  setWall(5, 12, 0);
  setWall(5, 18, 0);
  setWall(5, 19, 0);

  // Dinding Sisi Kanan (x: 39..42, y: 9..22)
  setWallLine(39, 9, 42, 9, 1);
  setWallLine(40, 9, 41, 9, 2); // Jendela kanan atas
  setWallLine(42, 9, 42, 22, 1);
  setWallLine(39, 22, 42, 22, 1);
  setWallLine(40, 22, 41, 22, 2); // Jendela kanan bawah
  setWallLine(39, 15, 41, 15, 1);
  setWallLine(38, 9, 38, 22, 1);
  setWall(38, 11, 0);
  setWall(38, 12, 0);
  setWall(38, 18, 0);
  setWall(38, 19, 0);

  // Dinding Baris Bawah (y: 21..27)
  setWallLine(5, 21, 38, 21, 1);
  setWall(9, 21, 0);
  setWall(10, 21, 0);
  setWall(18, 21, 0);
  setWall(19, 21, 0);
  setWall(26, 21, 0);
  setWall(27, 21, 0);
  setWall(34, 21, 0);
  setWall(35, 21, 0);

  setWallLine(5, 22, 5, 27, 1);
  setWallLine(14, 22, 14, 27, 1);
  setWallLine(22, 22, 22, 27, 1);
  setWallLine(30, 22, 30, 27, 1);
  setWallLine(38, 22, 38, 27, 1);
  setWallLine(5, 27, 38, 27, 1);
  setWallLine(7, 27, 9, 27, 2);
  setWallLine(33, 27, 35, 27, 2);

  const objects: RoomData["objects"] = [
    // Pepohonan luar di sekeliling gedung (atas, kiri, kanan, bawah)
    { id: "pine-top-1", type: "pine_tree", x: 8, y: 1, rotation: 0, solid: true },
    { id: "pine-top-2", type: "pine_tree", x: 34, y: 1, rotation: 0, solid: true },
    { id: "pine-left-1", type: "pine_tree", x: 2, y: 5, rotation: 0, solid: true },
    { id: "tree-right-1", type: "tree", x: 41, y: 5, rotation: 0, solid: true },
    { id: "tree-bl-1", type: "tree", x: 2, y: 25, rotation: 0, solid: true },
    { id: "pine-bl-1", type: "pine_tree", x: 3, y: 27, rotation: 0, solid: true },
    { id: "pine-br-1", type: "pine_tree", x: 41, y: 26, rotation: 0, solid: true },

    // 6 Ruang Fokus Atas (masing-masing meja 2-ubin menyambung + kursi + pot)
    { id: "f1-d1", type: "desk_clean", x: 6, y: 5, rotation: 0, solid: true },
    { id: "f1-d2", type: "desk_clean", x: 7, y: 5, rotation: 0, solid: true },
    { id: "f1-c", type: "chair", x: 6, y: 6, rotation: 0, solid: false },
    { id: "f1-p", type: "plant_pot", x: 8, y: 4, rotation: 0, solid: true },

    { id: "f2-d1", type: "desk_clean", x: 11, y: 5, rotation: 0, solid: true },
    { id: "f2-d2", type: "desk_clean", x: 12, y: 5, rotation: 0, solid: true },
    { id: "f2-c", type: "chair", x: 11, y: 6, rotation: 0, solid: false },
    { id: "f2-p", type: "plant_pot", x: 13, y: 4, rotation: 0, solid: true },

    { id: "f3-d1", type: "desk_clean", x: 16, y: 5, rotation: 0, solid: true },
    { id: "f3-d2", type: "desk_clean", x: 17, y: 5, rotation: 0, solid: true },
    { id: "f3-c", type: "chair", x: 16, y: 6, rotation: 0, solid: false },
    { id: "f3-p", type: "plant_pot", x: 18, y: 4, rotation: 0, solid: true },

    // Taman & Kolam Koi Tengah (x: 19..24, y: 3..7)
    { id: "koi-pond-main", type: "koi_pond", x: 20, y: 4, rotation: 0, solid: true },
    { id: "g-c1", type: "chair_blue", x: 21, y: 3, rotation: 0, solid: false },
    { id: "g-c2", type: "lounge_chair_wood", x: 22, y: 3, rotation: 0, solid: false },
    { id: "g-c3", type: "lounge_chair_wood", x: 20, y: 7, rotation: 0, solid: false },
    { id: "g-c4", type: "chair_blue", x: 23, y: 7, rotation: 0, solid: false },

    { id: "f4-d1", type: "desk_clean", x: 27, y: 5, rotation: 0, solid: true },
    { id: "f4-d2", type: "desk_clean", x: 28, y: 5, rotation: 0, solid: true },
    { id: "f4-c", type: "chair", x: 27, y: 6, rotation: 0, solid: false },
    { id: "f4-p", type: "plant_pot", x: 29, y: 4, rotation: 0, solid: true },

    { id: "f5-d1", type: "desk_clean", x: 32, y: 5, rotation: 0, solid: true },
    { id: "f5-d2", type: "desk_clean", x: 33, y: 5, rotation: 0, solid: true },
    { id: "f5-c", type: "chair", x: 32, y: 6, rotation: 0, solid: false },
    { id: "f5-p", type: "plant_pot", x: 34, y: 4, rotation: 0, solid: true },

    { id: "f6-d1", type: "desk_clean", x: 36, y: 5, rotation: 0, solid: true },
    { id: "f6-d2", type: "desk_clean", x: 37, y: 5, rotation: 0, solid: true },
    { id: "f6-c", type: "chair", x: 37, y: 6, rotation: 0, solid: false },
    { id: "f6-p", type: "plant_pot", x: 38, y: 4, rotation: 0, solid: true },

    // Sisi Kiri: Pantry & Perpustakaan
    { id: "left-coffee", type: "coffee_bar", x: 2, y: 10, rotation: 0, solid: true },
    { id: "left-plant", type: "plant_pot", x: 4, y: 10, rotation: 0, solid: true },
    { id: "left-tbl", type: "round_table", x: 3, y: 12, rotation: 0, solid: true },
    { id: "left-lc1", type: "lounge_chair_wood", x: 2, y: 12, rotation: 0, solid: false },
    { id: "left-lc2", type: "lounge_chair_wood", x: 4, y: 12, rotation: 0, solid: false },

    { id: "lib-s1", type: "bookshelf", x: 2, y: 16, rotation: 0, solid: true },
    { id: "lib-art", type: "wall_art_mondrian", x: 3, y: 16, rotation: 0, solid: true },
    { id: "lib-tbl", type: "round_table", x: 3, y: 19, rotation: 0, solid: true },
    { id: "lib-cb1", type: "chair_blue", x: 2, y: 19, rotation: 0, solid: false },
    { id: "lib-cb2", type: "chair_blue", x: 4, y: 19, rotation: 0, solid: false },

    // Koridor Atas Utama (y=9)
    { id: "cor-bamboo", type: "bamboo", x: 6, y: 9, rotation: 0, solid: true },
    { id: "arcade-1", type: "arcade_console", x: 8, y: 9, rotation: 0, solid: true },
    { id: "aquarium-1", type: "aquarium", x: 9, y: 9, rotation: 0, solid: true },
    { id: "cor-shelf-1", type: "bookshelf", x: 12, y: 9, rotation: 0, solid: true },
    { id: "water-top", type: "water_cooler", x: 14, y: 9, rotation: 0, solid: true },
    { id: "coffee-main-1", type: "coffee_bar", x: 17, y: 9, rotation: 0, solid: true },
    { id: "coffee-main-2", type: "coffee_bar", x: 18, y: 9, rotation: 0, solid: true },
    { id: "cor-plant-1", type: "plant_pot", x: 20, y: 9, rotation: 0, solid: true },
    { id: "whiteboard-main", type: "whiteboard", x: 24, y: 9, rotation: 0, solid: true, label: "Papan Tulis Tim" },
    { id: "cone-1", type: "cone", x: 25, y: 9, rotation: 0, solid: true },
    { id: "coat-1", type: "coat_rack", x: 26, y: 9, rotation: 0, solid: true },
    { id: "quest-board-1", type: "quest_board", x: 29, y: 9, rotation: 0, solid: true },
    { id: "leaderboard-1", type: "leaderboard", x: 30, y: 9, rotation: 0, solid: true },
    { id: "infoboard-lobby", type: "info_board", x: 33, y: 9, rotation: 0, solid: true, label: "Papan Informasi" },
    { id: "cor-plant-2", type: "plant_pot", x: 37, y: 9, rotation: 0, solid: true },

    // Pod Tim 1 (Kiri, x: 8..15, y: 12..18) — 3 meja 2-ubin menyambung atas & bawah
    { id: "p1-d1", type: "desk_clean", x: 9, y: 13, rotation: 0, solid: true },
    { id: "p1-d2", type: "desk_clean", x: 10, y: 13, rotation: 0, solid: true },
    { id: "p1-d3", type: "desk_dual", x: 11, y: 13, rotation: 0, solid: true },
    { id: "p1-d4", type: "desk_clean", x: 12, y: 13, rotation: 0, solid: true },
    { id: "p1-d5", type: "desk_monitor", x: 13, y: 13, rotation: 0, solid: true },
    { id: "p1-d6", type: "desk_clean", x: 14, y: 13, rotation: 0, solid: true },
    { id: "p1-c1", type: "chair", x: 9, y: 14, rotation: 0, solid: false },
    { id: "p1-c2", type: "chair", x: 11, y: 14, rotation: 0, solid: false },
    { id: "p1-c3", type: "chair", x: 13, y: 14, rotation: 0, solid: false },

    { id: "p1-d7", type: "desk_clean", x: 9, y: 16, rotation: 0, solid: true },
    { id: "p1-d8", type: "desk_clean", x: 10, y: 16, rotation: 0, solid: true },
    { id: "p1-d9", type: "desk_monitor", x: 11, y: 16, rotation: 0, solid: true },
    { id: "p1-d10", type: "desk_clean", x: 12, y: 16, rotation: 0, solid: true },
    { id: "p1-d11", type: "desk_dual", x: 13, y: 16, rotation: 0, solid: true },
    { id: "p1-d12", type: "desk_clean", x: 14, y: 16, rotation: 0, solid: true },
    { id: "p1-c4", type: "chair", x: 9, y: 17, rotation: 0, solid: false },
    { id: "p1-c5", type: "chair", x: 11, y: 17, rotation: 0, solid: false },
    { id: "p1-c6", type: "chair", x: 13, y: 17, rotation: 0, solid: false },

    // Central Couches Lounge (x: 18..25, y: 12..19)
    { id: "cc-s1", type: "bookshelf", x: 18, y: 12, rotation: 0, solid: true },
    { id: "cc-s2", type: "bookshelf", x: 19, y: 12, rotation: 0, solid: true },
    { id: "cc-s3", type: "bookshelf", x: 24, y: 12, rotation: 0, solid: true },
    { id: "cc-s4", type: "bookshelf", x: 25, y: 12, rotation: 0, solid: true },
    { id: "cc-st1", type: "sofa_h", x: 20, y: 13, rotation: 0, solid: true },
    { id: "cc-st2", type: "sofa_h", x: 21, y: 13, rotation: 0, solid: true },
    { id: "cc-st3", type: "sofa_h", x: 22, y: 13, rotation: 0, solid: true },
    { id: "cc-p1", type: "plant_pot", x: 19, y: 14, rotation: 0, solid: true },
    { id: "cc-p2", type: "plant_pot", x: 24, y: 14, rotation: 0, solid: true },
    { id: "cc-b1", type: "beanbag", x: 18, y: 15, rotation: 0, solid: false },
    { id: "cc-b2", type: "beanbag", x: 18, y: 17, rotation: 0, solid: false },
    { id: "cc-b3", type: "beanbag", x: 25, y: 15, rotation: 0, solid: false },
    { id: "cc-b4", type: "beanbag", x: 25, y: 17, rotation: 0, solid: false },
    { id: "cc-tbl", type: "round_table", x: 21, y: 15, rotation: 0, solid: true },
    { id: "boardgame-lounge", type: "board_game", x: 22, y: 15, rotation: 0, solid: true, label: "Meja Board Game" },
    { id: "cc-sb1", type: "sofa_h", x: 20, y: 18, rotation: 0, solid: true },
    { id: "cc-sb2", type: "sofa_h", x: 21, y: 18, rotation: 0, solid: true },
    { id: "cc-sb3", type: "sofa_h", x: 22, y: 18, rotation: 0, solid: true },
    { id: "cc-p3", type: "plant_pot", x: 19, y: 18, rotation: 0, solid: true },

    // Pod Tim 2 (Kanan, x: 27..35, y: 12..18) — 8 meja menyambung karpet lavender
    { id: "p2-d1", type: "desk_clean", x: 27, y: 13, rotation: 0, solid: true },
    { id: "p2-d2", type: "desk_monitor", x: 28, y: 13, rotation: 0, solid: true },
    { id: "p2-d3", type: "desk_clean", x: 29, y: 13, rotation: 0, solid: true },
    { id: "p2-d4", type: "desk_dual", x: 30, y: 13, rotation: 0, solid: true },
    { id: "p2-d5", type: "desk_clean", x: 31, y: 13, rotation: 0, solid: true },
    { id: "p2-d6", type: "desk_clean", x: 32, y: 13, rotation: 0, solid: true },
    { id: "p2-d7", type: "desk_monitor", x: 33, y: 13, rotation: 0, solid: true },
    { id: "p2-d8", type: "desk_clean", x: 34, y: 13, rotation: 0, solid: true },
    { id: "p2-c1", type: "chair", x: 27, y: 14, rotation: 0, solid: false },
    { id: "p2-c2", type: "chair", x: 29, y: 14, rotation: 0, solid: false },
    { id: "p2-c3", type: "chair", x: 31, y: 14, rotation: 0, solid: false },
    { id: "p2-c4", type: "chair", x: 33, y: 14, rotation: 0, solid: false },

    { id: "p2-d9", type: "desk_clean", x: 27, y: 16, rotation: 0, solid: true },
    { id: "p2-d10", type: "desk_clean", x: 28, y: 16, rotation: 0, solid: true },
    { id: "p2-d11", type: "desk_dual", x: 29, y: 16, rotation: 0, solid: true },
    { id: "p2-d12", type: "desk_clean", x: 30, y: 16, rotation: 0, solid: true },
    { id: "p2-d13", type: "desk_monitor", x: 31, y: 16, rotation: 0, solid: true },
    { id: "p2-d14", type: "desk_clean", x: 32, y: 16, rotation: 0, solid: true },
    { id: "p2-d15", type: "desk_clean", x: 33, y: 16, rotation: 0, solid: true },
    { id: "p2-d16", type: "desk_monitor", x: 34, y: 16, rotation: 0, solid: true },
    { id: "p2-c5", type: "chair", x: 27, y: 17, rotation: 0, solid: false },
    { id: "p2-c6", type: "chair", x: 29, y: 17, rotation: 0, solid: false },
    { id: "p2-c7", type: "chair", x: 31, y: 17, rotation: 0, solid: false },
    { id: "p2-c8", type: "chair", x: 33, y: 17, rotation: 0, solid: false },

    // Sisi Kanan: Lounge Teal & Ruang Whiteboard
    { id: "r1-aqua", type: "aquarium", x: 39, y: 10, rotation: 0, solid: true },
    { id: "r1-plant", type: "plant_pot", x: 41, y: 10, rotation: 0, solid: true },
    { id: "r1-tbl", type: "round_table", x: 40, y: 12, rotation: 0, solid: true },
    { id: "r1-cb1", type: "chair_blue", x: 39, y: 12, rotation: 0, solid: false },
    { id: "r1-cb2", type: "chair_blue", x: 41, y: 12, rotation: 0, solid: false },

    { id: "r2-wb", type: "whiteboard", x: 39, y: 16, rotation: 0, solid: true, label: "Whiteboard Kanan" },
    { id: "r2-tbl", type: "round_table", x: 40, y: 19, rotation: 0, solid: true },
    { id: "r2-lc1", type: "lounge_chair_wood", x: 39, y: 19, rotation: 0, solid: false },
    { id: "r2-lc2", type: "lounge_chair_wood", x: 41, y: 19, rotation: 0, solid: false },

    // Baris Bawah: Ruang Komputer Kursi Merah, Lounge Biru, Resepsionis, Ruang Rapat Besar
    { id: "quiz-machine-1", type: "quiz_machine", x: 6, y: 22, rotation: 0, solid: true },
    { id: "embed-docs", type: "custom_embed", x: 7, y: 22, rotation: 0, solid: true, label: "Portal Embed Kustom", customUrl: "https://en.wikipedia.org/wiki/Virtual_office" },
    { id: "bl-tv1", type: "wall_tv", x: 8, y: 22, rotation: 0, solid: true },
    { id: "bl-locker", type: "locker", x: 11, y: 22, rotation: 0, solid: true },
    { id: "bot-water", type: "water_cooler", x: 13, y: 22, rotation: 0, solid: true },
    { id: "bl-m1", type: "desk_clean", x: 8, y: 24, rotation: 0, solid: true },
    { id: "bl-m2", type: "desk_clean", x: 9, y: 24, rotation: 0, solid: true },
    { id: "bl-m3", type: "desk_clean", x: 10, y: 24, rotation: 0, solid: true },
    { id: "bl-cr1", type: "chair_red", x: 8, y: 23, rotation: 0, solid: false },
    { id: "bl-cr2", type: "chair_red", x: 9, y: 23, rotation: 0, solid: false },
    { id: "bl-cr3", type: "chair_red", x: 10, y: 23, rotation: 0, solid: false },
    { id: "bl-cr4", type: "chair_red", x: 8, y: 25, rotation: 0, solid: false },
    { id: "bl-cr5", type: "chair_red", x: 9, y: 25, rotation: 0, solid: false },
    { id: "bl-cr6", type: "chair_red", x: 10, y: 25, rotation: 0, solid: false },

    { id: "mb-plant", type: "plant_pot", x: 15, y: 22, rotation: 0, solid: true },
    { id: "mb-tv", type: "wall_tv", x: 16, y: 22, rotation: 0, solid: true },
    { id: "mb-art", type: "wall_art_wave", x: 17, y: 22, rotation: 0, solid: true },
    { id: "mb-sb1", type: "sofa_blue", x: 17, y: 24, rotation: 0, solid: true },
    { id: "mb-sb2", type: "sofa_blue", x: 18, y: 24, rotation: 0, solid: true },
    { id: "mb-tbl", type: "round_table", x: 18, y: 25, rotation: 0, solid: true },
    { id: "mb-pp", type: "pingpong", x: 20, y: 25, rotation: 0, solid: true },

    { id: "rec-art", type: "wall_art_mondrian", x: 24, y: 22, rotation: 0, solid: true },
    { id: "rec-chair", type: "chair_blue", x: 25, y: 22, rotation: 0, solid: false },
    { id: "rec-shelf", type: "bookshelf", x: 28, y: 22, rotation: 0, solid: true },
    { id: "rec-d1", type: "desk_reception", x: 25, y: 24, rotation: 0, solid: true },
    { id: "rec-d2", type: "desk_reception", x: 26, y: 24, rotation: 0, solid: true },

    { id: "br-s1", type: "bookshelf", x: 31, y: 22, rotation: 0, solid: true },
    { id: "br-p1", type: "plant_pot", x: 32, y: 22, rotation: 0, solid: true },
    { id: "br-p2", type: "plant_pot", x: 36, y: 22, rotation: 0, solid: true },
    { id: "br-s2", type: "bookshelf", x: 37, y: 22, rotation: 0, solid: true },
    { id: "br-t1", type: "meeting_table", x: 34, y: 24, rotation: 0, solid: true },
    { id: "br-t2", type: "meeting_table", x: 34, y: 25, rotation: 0, solid: true },
    { id: "br-cg1", type: "chair_green", x: 33, y: 24, rotation: 0, solid: false },
    { id: "br-cg2", type: "chair_green", x: 35, y: 24, rotation: 0, solid: false },
    { id: "br-cg3", type: "chair_green", x: 33, y: 25, rotation: 0, solid: false },
    { id: "br-cg4", type: "chair_green", x: 35, y: 25, rotation: 0, solid: false },
    { id: "br-cg5", type: "chair_green", x: 34, y: 23, rotation: 0, solid: false },

    // Speed boost & cone di koridor
    { id: "cone-2", type: "cone", x: 26, y: 19, rotation: 0, solid: true },
    { id: "boost-1", type: "speed_boost", x: 15, y: 20, rotation: 0, solid: false },
    { id: "boost-2", type: "speed_boost", x: 30, y: 20, rotation: 0, solid: false },
  ];

  return {
    size: { w, h },
    tiles: { floor, wall },
    objects,
    zones: [
      { id: "ruang-fokus-1", type: "private", x: 4, y: 3, w: 5, h: 5, name: "Ruang Fokus 1", capacity: 3 },
      { id: "ruang-fokus-2", type: "private", x: 9, y: 3, w: 5, h: 5, name: "Ruang Fokus 2", capacity: 3 },
      { id: "ruang-fokus-3", type: "private", x: 14, y: 3, w: 5, h: 5, name: "Ruang Fokus 3", capacity: 3 },
      { id: "ruang-fokus-4", type: "private", x: 25, y: 3, w: 5, h: 5, name: "Ruang Fokus 4", capacity: 3 },
      { id: "ruang-fokus-5", type: "private", x: 30, y: 3, w: 5, h: 5, name: "Ruang Fokus 5", capacity: 3 },
      { id: "ruang-fokus-6", type: "private", x: 35, y: 3, w: 5, h: 5, name: "Ruang Fokus 6", capacity: 3 },
      { id: "ruang-rapat-besar", type: "private", x: 30, y: 22, w: 8, h: 5, name: "Ruang Rapat Besar", capacity: 10 },
      { id: "spotlight-podium", type: "spotlight", x: 21, y: 10, w: 2, h: 2, name: "Podium Spotlight" },
    ],
    effects: {
      impassable: [],
      spotlight: [10 * w + 21, 10 * w + 22, 11 * w + 21, 11 * w + 22],
      speedBoost: [20 * w + 15, 20 * w + 30],
    },
    spawns: [{ x: 11, y: 11 }],
    portals: [{ x: 26, y: 26, toRoomId: "meeting-hall", toX: 12, toY: 12 }],
    theme: "classic",
    deskStyle: "HYBRID",
  };
}

function createMeetingHallRoomData(): RoomData {
  const w = 24;
  const h = 16;
  const floor = Array.from({ length: w * h }, () => 1);
  const wall = Array.from({ length: w * h }, (_, idx) => {
    const x = idx % w;
    const y = Math.floor(idx / w);
    if (y === 0 && x >= 8 && x <= 15) return 2; // jendela besar atas
    return x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : 0;
  });

  // Karpet ruang rapat kiri & area arcade kanan
  for (let y = 3; y <= 11; y++) {
    for (let x = 2; x <= 11; x++) floor[y * w + x] = 3;
    for (let x = 14; x <= 21; x++) floor[y * w + x] = 5;
  }

  return {
    size: { w, h },
    tiles: { floor, wall },
    objects: [
      { id: "mh-table-1", type: "meeting_table", x: 5, y: 6, rotation: 0, solid: true },
      { id: "mh-table-2", type: "meeting_table", x: 6, y: 6, rotation: 0, solid: true },
      { id: "mh-table-3", type: "meeting_table", x: 7, y: 6, rotation: 0, solid: true },
      { id: "mh-table-4", type: "meeting_table", x: 8, y: 6, rotation: 0, solid: true },
      { id: "mh-chair-1", type: "chair", x: 5, y: 5, rotation: 0, solid: false },
      { id: "mh-chair-2", type: "chair", x: 7, y: 5, rotation: 0, solid: false },
      { id: "mh-chair-3", type: "chair", x: 6, y: 7, rotation: 0, solid: false },
      { id: "mh-chair-4", type: "chair", x: 8, y: 7, rotation: 0, solid: false },
      { id: "mh-quiz-1", type: "quiz_machine", x: 16, y: 4, rotation: 0, solid: true },
      { id: "mh-quiz-2", type: "quiz_machine", x: 18, y: 4, rotation: 0, solid: true },
      { id: "mh-leaderboard", type: "leaderboard", x: 20, y: 4, rotation: 0, solid: true },
      { id: "mh-sofa-1", type: "sofa_h", x: 16, y: 9, rotation: 0, solid: true },
      { id: "mh-sofa-2", type: "sofa_h", x: 17, y: 9, rotation: 0, solid: true },
      { id: "mh-plant-1", type: "plant_pot", x: 2, y: 2, rotation: 0, solid: true },
      { id: "mh-plant-2", type: "plant_pot", x: 21, y: 2, rotation: 0, solid: true },
    ],
    zones: [{ id: "aula-rapat", type: "private", x: 2, y: 3, w: 10, h: 9 }],
    spawns: [{ x: 12, y: 12 }],
    portals: [{ x: 12, y: 14, toRoomId: "lobby", toX: 17, toY: 19 }],
  };
}

async function main() {
  const adminEmail = "admin@virtualoffice.local";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin123!";
  const adminPasswordHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { passwordHash: adminPasswordHash, isActive: true },
    create: {
      email: adminEmail,
      passwordHash: adminPasswordHash,
      displayName: "Admin Kantor",
      role: "ADMIN",
      isActive: true,
    },
  });

  const memberPassword = process.env.SEED_MEMBER_PASSWORD ?? "Member123!";
  const memberPasswordHash = await bcrypt.hash(memberPassword, 12);

  const regularMembers = [
    {
      email: "member@virtualoffice.local",
      displayName: "Karyawan Contoh",
      jobTitle: "Staff Operasional",
    },
    {
      email: "budi@virtualoffice.local",
      displayName: "Budi Santoso",
      jobTitle: "Backend Engineer",
    },
    {
      email: "sari@virtualoffice.local",
      displayName: "Sari Wijaya",
      jobTitle: "Product Designer",
    },
    {
      email: "dimas@virtualoffice.local",
      displayName: "Dimas Pratama",
      jobTitle: "QA Engineer",
    },
  ];

  for (const member of regularMembers) {
    await prisma.user.upsert({
      where: { email: member.email },
      update: {
        passwordHash: memberPasswordHash,
        displayName: member.displayName,
        jobTitle: member.jobTitle,
        role: "MEMBER",
        isActive: true,
      },
      create: {
        email: member.email,
        passwordHash: memberPasswordHash,
        displayName: member.displayName,
        jobTitle: member.jobTitle,
        role: "MEMBER",
        isActive: true,
      },
    });
  }

  const lobby = await prisma.room.upsert({
    where: { slug: "lobby" },
    update: {},
    create: {
      slug: "lobby",
      name: "Kantor Utama",
      isLobby: true,
    },
  });

  const roomData = createLobbyRoomData();
  const version = await prisma.roomVersion.upsert({
    where: { roomId_version: { roomId: lobby.id, version: 1 } },
    update: {
      data: roomData,
      status: "PUBLISHED",
    },
    create: {
      roomId: lobby.id,
      version: 1,
      data: roomData,
      status: "PUBLISHED",
      createdBy: admin.id,
    },
  });

  await prisma.room.update({
    where: { id: lobby.id },
    data: { name: "Kantor Utama", publishedVersionId: version.id },
  });

  const meetingHall = await prisma.room.upsert({
    where: { slug: "meeting-hall" },
    update: {},
    create: {
      slug: "meeting-hall",
      name: "Aula Rapat & Arcade",
      isLobby: false,
    },
  });

  const meetingHallData = createMeetingHallRoomData();
  const mhVersion = await prisma.roomVersion.upsert({
    where: { roomId_version: { roomId: meetingHall.id, version: 1 } },
    update: { data: meetingHallData, status: "PUBLISHED" },
    create: {
      roomId: meetingHall.id,
      version: 1,
      data: meetingHallData,
      status: "PUBLISHED",
      createdBy: admin.id,
    },
  });

  await prisma.room.update({
    where: { id: meetingHall.id },
    data: { name: "Aula Rapat & Arcade", publishedVersionId: mhVersion.id },
  });

  // Seed katalog item Toko Avatar (AVA-3)
  const shopItems = [
    { assetKey: "top-5", name: "Jas Kantor Eksekutif", slot: "TOP" as const, price: 40 },
    { assetKey: "top-6", name: "Hoodie Zamrud Studio", slot: "TOP" as const, price: 30 },
    { assetKey: "scarf", name: "Syal Merah Hangat", slot: "ACCESSORY" as const, price: 25 },
    { assetKey: "crown", name: "Mahkota Emas", slot: "ACCESSORY" as const, price: 80 },
  ];
  for (const item of shopItems) {
    await prisma.item.upsert({
      where: { assetKey: item.assetKey },
      update: { name: item.name, price: item.price, isActive: true },
      create: item,
    });
  }

  // Reset posisi tersimpan user ke spawn baru agar tidak terjebak furnitur lama
  await prisma.user.updateMany({
    data: { lastRoomId: lobby.id, lastX: 12, lastY: 5 },
  });

  const existingQuestions = await prisma.question.count();
  if (existingQuestions === 0) {
    await prisma.question.createMany({
      data: [
        {
          prompt: "Ukuran grid dasar peta Virtual Office adalah?",
          options: ["16 px", "32 px", "64 px", "128 px"],
          correctIndex: 1,
        },
        {
          prompt: "Tombol untuk berinteraksi dengan objek di peta adalah?",
          options: ["Q", "E", "R", "F"],
          correctIndex: 1,
        },
        {
          prompt: "Batas harian koin dari mini game kuis adalah?",
          options: ["50 koin", "100 koin", "150 koin", "200 koin"],
          correctIndex: 1,
        },
        {
          prompt: "Status otomatis setelah 5 menit tidak bergerak adalah?",
          options: ["Busy", "Away", "In meeting", "Offline"],
          correctIndex: 1,
        },
        {
          prompt: "Berapa jawaban benar minimal untuk memenangkan kuis?",
          options: ["2 soal", "3 soal", "4 soal", "5 soal"],
          correctIndex: 2,
        },
      ],
    });
  }

  const existingQuests = await prisma.quest.count();
  if (existingQuests === 0) {
    await prisma.quest.createMany({
      data: [
        {
          title: "Absen Masuk Kantor",
          description: "Masuk ke kantor virtual hari ini.",
          type: "AUTO",
          eventKey: "login_daily",
          target: 1,
          reward: 10,
          period: "DAILY",
        },
        {
          title: "Selesaikan Mini Game Kuis",
          description: "Mainkan dan selesaikan 1 sesi kuis.",
          type: "AUTO",
          eventKey: "finish_game",
          target: 1,
          reward: 15,
          period: "DAILY",
        },
      ],
    });
  }

  // Seed Chat Channels (PRD Seksi 5)
  const defaultChannels = [
    { slug: "general", name: "Umum", isPrivate: false },
    { slug: "engineering", name: "Engineering", isPrivate: false },
    { slug: "random", name: "Santai", isPrivate: false },
    { slug: "leadership", name: "Pimpinan (Privat)", isPrivate: true },
  ];
  for (const ch of defaultChannels) {
    await prisma.chatChannel.upsert({
      where: { slug: ch.slug },
      update: { name: ch.name, isPrivate: ch.isPrivate },
      create: ch,
    });
  }

  // Seed Space Event (PRD Seksi 12)
  const now = new Date();
  const inTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  await prisma.spaceEvent.upsert({
    where: { slug: "townhall-mingguan" },
    update: {},
    create: {
      slug: "townhall-mingguan",
      title: "Townhall & Product Showcase",
      description:
        "Sesi berkumpul seluruh tim di Kantor Utama. Gunakan podium Spotlight untuk siaran seluruh ruangan.",
      announcement:
        "Selamat datang di Virtual Office! Klaim meja Anda, tekan Shift atau X untuk Go-Kart, dan gunakan '/' untuk chat sekitar.",
      startsAt: now,
      endsAt: inTwoHours,
      agenda: [
        { time: "10:00 WIB", title: "Pembukaan di Podium Spotlight", speaker: "Admin Kantor", roomSlug: "lobby" },
        { time: "10:30 WIB", title: "Demo Produk & Tanya Jawab", speaker: "Tim Produk", roomSlug: "lobby" },
        { time: "11:15 WIB", title: "Sesi Santai & Board Game", speaker: "Semua Anggota", roomSlug: "meeting-hall" },
      ],
      isActive: true,
    },
  });

  // Seed Calendar Event (PRD Seksi 8)
  const existingEvents = await prisma.calendarEvent.count();
  if (existingEvents === 0) {
    const startSoon = new Date(now.getTime() + 4 * 60 * 1000);
    const endSoon = new Date(startSoon.getTime() + 30 * 60 * 1000);
    await prisma.calendarEvent.create({
      data: {
        title: "Daily Standup Tim Produk",
        description: "Sinkronisasi harian 15 menit di Ruang Rapat Eksekutif.",
        roomId: lobby.id,
        startsAt: startSoon,
        endsAt: endSoon,
        creatorId: admin.id,
        attendees: [admin.email, "member@virtualoffice.local"],
      },
    });
  }

  console.log("Seed selesai: Kantor Utama multi-zona, admin, member, kuis, misi, channel, dan acara siap.");
}

main()
  .catch((error) => {
    console.error("Gagal menjalankan seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
