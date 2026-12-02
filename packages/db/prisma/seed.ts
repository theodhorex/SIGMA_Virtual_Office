import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import type { RoomData } from "@virtual-office/shared";

const prisma = new PrismaClient();

function createLobbyRoomData(): RoomData {
  const w = 34;
  const h = 24;
  const floor = Array.from({ length: w * h }, () => 1);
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

  // Halaman rumput kiri (kolom 0..3)
  setFloorRect(0, 0, 4, h, 2);

  // 3 Ruang Rapat / Privat di sisi kiri (kolom 4..10)
  setFloorRect(4, 1, 7, 6, 3); // Ruang Rapat Atas (karpet ungu)
  setFloorRect(4, 7, 7, 7, 4); // Ruang Diskusi Tengah (keramik putih bermotif)
  setFloorRect(4, 14, 7, 8, 5); // Ruang Fokus Bawah (karpet abu-biru)

  // Zona Tim Produk (tengah atas)
  setFloorRect(13, 6, 10, 6, 5);

  // Zona Santai / Lounge Tengah (karpet ungu-biru)
  setFloorRect(13, 14, 10, 5, 3);

  // Zona Lounge Kanan Atas -> Taman Kolam Ikan & Pulau Kerja (identitas original)
  setFloorRect(25, 4, 8, 8, 2); // Rumput taman dalam
  setFloorRect(26, 5, 6, 6, 6); // Air kolam (tileId = 6)
  setFloorRect(27, 6, 4, 4, 1); // Pulau kayu tengah kolam
  // Jembatan kayu melintasi kolam (tileId = 7)
  setFloorRect(25, 7, 2, 2, 7); // Jembatan kiri
  setFloorRect(28, 10, 2, 2, 7); // Jembatan bawah

  // Zona Tim Kreatif Kanan Bawah (karpet abu-biru)
  setFloorRect(26, 14, 7, 6, 5);

  // Dinding luar bangunan (mulai x=4 sampai x=33)
  setWallLine(4, 0, 33, 0, 1);
  setWallLine(4, 23, 33, 23, 1);
  setWallLine(4, 0, 4, 23, 1);
  setWallLine(33, 0, 33, 23, 1);

  // Jendela besar di dinding atas dan bawah ruang kiri
  setWallLine(6, 0, 8, 0, 2);
  setWallLine(23, 0, 26, 0, 2);
  setWallLine(30, 0, 32, 0, 2);
  setWallLine(6, 23, 8, 23, 2);

  // Sekat vertikal antara 3 ruang kiri dan area utama (x=10) dengan pintu
  setWallLine(10, 1, 10, 22, 1);
  setWall(10, 4, 0); // Pintu ruang rapat atas
  setWall(10, 10, 0); // Pintu ruang diskusi tengah
  setWall(10, 11, 0);
  setWall(10, 17, 0); // Pintu ruang fokus bawah
  setWall(10, 18, 0);

  // Sekat horizontal antar ruang kiri
  setWallLine(5, 7, 9, 7, 1);
  setWallLine(5, 14, 9, 14, 1);

  // Sekat bawah area lobi (ruang arcade & pantry bawah)
  setWallLine(11, 20, 15, 20, 1);
  setWallLine(19, 20, 23, 20, 1);

  const objects: RoomData["objects"] = [
    // Pohon di halaman rumput kiri
    { id: "tree-1", type: "tree", x: 1, y: 3, rotation: 0, solid: true },
    { id: "tree-2", type: "tree", x: 1, y: 11, rotation: 0, solid: true },
    { id: "pine-1", type: "pine_tree", x: 2, y: 17, rotation: 0, solid: true },
    { id: "tree-3", type: "tree", x: 1, y: 20, rotation: 0, solid: true },

    // Ruang Rapat Atas (x: 5..9, y: 2..6)
    { id: "exec-desk-1", type: "meeting_table", x: 6, y: 3, rotation: 0, solid: true },
    { id: "exec-desk-2", type: "meeting_table", x: 7, y: 3, rotation: 0, solid: true },
    { id: "exec-chair-1", type: "chair", x: 6, y: 4, rotation: 0, solid: false },
    { id: "exec-chair-2", type: "chair", x: 7, y: 4, rotation: 0, solid: false },
    { id: "exec-chair-3", type: "chair", x: 8, y: 4, rotation: 0, solid: false },

    // Ruang Diskusi Tengah (x: 5..9, y: 8..13)
    { id: "mid-table", type: "round_table", x: 7, y: 10, rotation: 0, solid: true },
    { id: "mid-plant", type: "plant_pot", x: 9, y: 8, rotation: 0, solid: true },
    { id: "mid-coffee", type: "coffee_bar", x: 5, y: 8, rotation: 0, solid: true },

    // Ruang Fokus Bawah (x: 5..9, y: 15..21)
    { id: "bot-shelf", type: "bookshelf", x: 5, y: 15, rotation: 0, solid: true },
    { id: "bot-table", type: "round_table", x: 7, y: 18, rotation: 0, solid: true },
    { id: "bot-plant", type: "plant_pot", x: 9, y: 15, rotation: 0, solid: true },

    // Dinding atas & Pantry (y: 1..2)
    { id: "aquarium-1", type: "aquarium", x: 12, y: 2, rotation: 0, solid: true },
    { id: "coffee-main-1", type: "coffee_bar", x: 21, y: 1, rotation: 0, solid: true },
    { id: "coffee-main-2", type: "coffee_bar", x: 22, y: 1, rotation: 0, solid: true },
    { id: "water-top", type: "water_cooler", x: 24, y: 1, rotation: 0, solid: true },
    { id: "plant-top-1", type: "plant_pot", x: 27, y: 1, rotation: 0, solid: true },
    { id: "plant-top-2", type: "plant_pot", x: 30, y: 1, rotation: 0, solid: true },

    // Objek Interaktif Utama (terintegrasi rapi di area kantor)
    { id: "quest-board-1", type: "quest_board", x: 16, y: 1, rotation: 0, solid: true },
    { id: "leaderboard-1", type: "leaderboard", x: 18, y: 1, rotation: 0, solid: true },
    { id: "quiz-machine-1", type: "quiz_machine", x: 12, y: 21, rotation: 0, solid: true },
    { id: "arcade-deco", type: "arcade_console", x: 14, y: 21, rotation: 0, solid: true },

    // Zona Tim Produk (x: 13..22, y: 6..11) — 6 meja kerja komputer
    { id: "prod-desk-1", type: "desk_dual", x: 14, y: 6, rotation: 0, solid: true },
    { id: "prod-desk-2", type: "desk_dual", x: 15, y: 6, rotation: 0, solid: true },
    { id: "prod-desk-3", type: "desk_dual", x: 17, y: 6, rotation: 0, solid: true },
    { id: "prod-desk-4", type: "desk_dual", x: 18, y: 6, rotation: 0, solid: true },
    { id: "prod-desk-5", type: "desk_monitor", x: 20, y: 6, rotation: 0, solid: true },
    { id: "prod-desk-6", type: "desk_monitor", x: 21, y: 6, rotation: 0, solid: true },
    { id: "prod-chair-1", type: "chair", x: 14, y: 7, rotation: 0, solid: false },
    { id: "prod-chair-2", type: "chair", x: 17, y: 7, rotation: 0, solid: false },
    { id: "prod-chair-3", type: "chair", x: 20, y: 7, rotation: 0, solid: false },

    { id: "prod-desk-7", type: "desk_dual", x: 14, y: 10, rotation: 0, solid: true },
    { id: "prod-desk-8", type: "desk_dual", x: 15, y: 10, rotation: 0, solid: true },
    { id: "prod-desk-9", type: "desk_monitor", x: 17, y: 10, rotation: 0, solid: true },
    { id: "prod-desk-10", type: "desk_monitor", x: 18, y: 10, rotation: 0, solid: true },
    { id: "prod-desk-11", type: "desk_dual", x: 20, y: 10, rotation: 0, solid: true },
    { id: "prod-desk-12", type: "desk_dual", x: 21, y: 10, rotation: 0, solid: true },
    { id: "prod-chair-4", type: "chair", x: 14, y: 11, rotation: 0, solid: false },
    { id: "prod-chair-5", type: "chair", x: 17, y: 11, rotation: 0, solid: false },
    { id: "prod-chair-6", type: "chair", x: 20, y: 11, rotation: 0, solid: false },

    // Zona Lounge Tengah (x: 13..22, y: 14..18)
    { id: "lounge-bamboo", type: "bamboo", x: 14, y: 14, rotation: 0, solid: true },
    { id: "lounge-pingpong", type: "pingpong", x: 14, y: 17, rotation: 0, solid: true },
    { id: "lounge-sofa-top", type: "sofa_h", x: 18, y: 14, rotation: 0, solid: true },
    { id: "lounge-sofa-top-2", type: "sofa_h", x: 19, y: 14, rotation: 0, solid: true },
    { id: "lounge-chair-o1", type: "sofa_orange", x: 20, y: 14, rotation: 0, solid: true },
    { id: "lounge-table", type: "round_table", x: 19, y: 16, rotation: 0, solid: true },
    { id: "lounge-sofa-bot", type: "sofa_h", x: 18, y: 18, rotation: 0, solid: true },
    { id: "lounge-sofa-bot-2", type: "sofa_h", x: 19, y: 18, rotation: 0, solid: true },
    { id: "lounge-plant", type: "plant_pot", x: 22, y: 14, rotation: 0, solid: true },

    // Zona Pulau Kolam Taman Kanan Atas (x: 27..30, y: 6..9)
    { id: "island-desk-1", type: "desk_dual", x: 28, y: 7, rotation: 0, solid: true },
    { id: "island-desk-2", type: "desk_monitor", x: 29, y: 7, rotation: 0, solid: true },
    { id: "island-chair-1", type: "chair", x: 28, y: 8, rotation: 0, solid: false },
    { id: "island-plant-1", type: "plant_pot", x: 27, y: 6, rotation: 0, solid: true },
    { id: "island-plant-2", type: "plant_pot", x: 30, y: 6, rotation: 0, solid: true },
    { id: "garden-tree-1", type: "tree", x: 32, y: 4, rotation: 0, solid: true },
    { id: "garden-pine-1", type: "pine_tree", x: 32, y: 11, rotation: 0, solid: true },

    // Zona Tim Kanan Bawah (x: 26..32, y: 14..19)
    { id: "cx-desk-1", type: "desk_monitor", x: 27, y: 15, rotation: 0, solid: true },
    { id: "cx-desk-2", type: "desk_monitor", x: 28, y: 15, rotation: 0, solid: true },
    { id: "cx-desk-3", type: "desk_monitor", x: 30, y: 15, rotation: 0, solid: true },
    { id: "cx-desk-4", type: "desk_monitor", x: 31, y: 15, rotation: 0, solid: true },
    { id: "cx-desk-5", type: "desk_dual", x: 27, y: 18, rotation: 0, solid: true },
    { id: "cx-desk-6", type: "desk_dual", x: 28, y: 18, rotation: 0, solid: true },
    { id: "cx-desk-7", type: "desk_dual", x: 30, y: 18, rotation: 0, solid: true },
    { id: "cx-desk-8", type: "desk_dual", x: 31, y: 18, rotation: 0, solid: true },
    { id: "cx-chair-1", type: "chair", x: 27, y: 14, rotation: 0, solid: false },
    { id: "cx-chair-2", type: "chair", x: 30, y: 14, rotation: 0, solid: false },
    { id: "cx-chair-3", type: "chair", x: 27, y: 19, rotation: 0, solid: false },
    { id: "cx-chair-4", type: "chair", x: 30, y: 19, rotation: 0, solid: false },

    // Area bawah kanan (dispenser & tanaman)
    { id: "water-bot", type: "water_cooler", x: 23, y: 21, rotation: 0, solid: true },
    { id: "plant-bot", type: "plant_pot", x: 25, y: 21, rotation: 0, solid: true },
  ];

  return {
    size: { w, h },
    tiles: { floor, wall },
    objects,
    zones: [
      { id: "ruang-rapat", type: "private", x: 5, y: 1, w: 5, h: 6 },
      { id: "ruang-diskusi", type: "private", x: 5, y: 8, w: 5, h: 6 },
      { id: "ruang-fokus", type: "private", x: 5, y: 15, w: 5, h: 7 },
    ],
    spawns: [{ x: 12, y: 5 }],
    portals: [{ x: 17, y: 21, toRoomId: "meeting-hall", toX: 12, toY: 12 }],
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

  const memberEmail = "member@virtualoffice.local";
  const memberPassword = process.env.SEED_MEMBER_PASSWORD ?? "Member123!";
  const memberPasswordHash = await bcrypt.hash(memberPassword, 12);

  await prisma.user.upsert({
    where: { email: memberEmail },
    update: { passwordHash: memberPasswordHash, isActive: true },
    create: {
      email: memberEmail,
      passwordHash: memberPasswordHash,
      displayName: "Karyawan Contoh",
      role: "MEMBER",
      isActive: true,
    },
  });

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

  console.log("Seed selesai: Kantor Utama multi-zona, admin, member, kuis, dan misi siap.");
}

main()
  .catch((error) => {
    console.error("Gagal menjalankan seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
