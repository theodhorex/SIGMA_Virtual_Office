import type { RoomData } from "@virtual-office/shared";

export interface StudioTemplateMeta {
  id: string;
  name: string;
  description: string;
  capacity: number | null;
  width: number;
  height: number;
  data: RoomData;
}

function createBaseGrid(w: number, h: number, defaultFloor = 1): { floor: number[]; wall: number[] } {
  const floor = Array.from({ length: w * h }, () => defaultFloor);
  const wall = Array.from({ length: w * h }, (_, idx) => {
    const x = idx % w;
    const y = Math.floor(idx / w);
    return x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : 0;
  });
  return { floor, wall };
}

function fillRectFloor(
  floor: number[],
  w: number,
  x0: number,
  y0: number,
  rw: number,
  rh: number,
  tileId: number,
): void {
  for (let y = y0; y < y0 + rh; y++) {
    for (let x = x0; x < x0 + rw; x++) {
      floor[y * w + x] = tileId;
    }
  }
}

function drawRoomBox(
  wall: number[],
  w: number,
  x0: number,
  y0: number,
  rw: number,
  rh: number,
  doorPositions: Array<{ x: number; y: number }>,
): void {
  for (let x = x0; x < x0 + rw; x++) {
    wall[y0 * w + x] = 1;
    wall[(y0 + rh - 1) * w + x] = 1;
  }
  for (let y = y0; y < y0 + rh; y++) {
    wall[y * w + x0] = 1;
    wall[y * w + (x0 + rw - 1)] = 1;
  }
  for (const d of doorPositions) {
    wall[d.y * w + d.x] = 0;
  }
}

function addDeskWithChair(
  objects: RoomData["objects"],
  prefix: string,
  x: number,
  y: number,
  chairDy = 1,
  deskType = "desk_clean",
  chairType = "chair",
): void {
  objects.push({
    id: `${prefix}-d-${x}-${y}`,
    type: deskType,
    x,
    y,
    rotation: 0,
    solid: true,
  });
  objects.push({
    id: `${prefix}-c-${x}-${y}`,
    type: chairType,
    x,
    y: y + chairDy,
    rotation: 0,
    solid: false,
  });
}

function buildKosong(): RoomData {
  const w = 30;
  const h = 20;
  const { floor, wall } = createBaseGrid(w, h, 1);
  return {
    size: { w, h },
    tiles: { floor, wall },
    objects: [],
    zones: [],
    spawns: [{ x: 4, y: 10 }],
    portals: [],
  };
}

function buildStartupKecil(): RoomData {
  const w = 30;
  const h = 20;
  const { floor, wall } = createBaseGrid(w, h, 1);
  const objects: RoomData["objects"] = [];
  const zones: RoomData["zones"] = [];

  // Ruang rapat kiri atas (dijauhkan dari lounge kanan bawah)
  fillRectFloor(floor, w, 1, 1, 9, 7, 3);
  drawRoomBox(wall, w, 1, 1, 9, 7, [{ x: 5, y: 7 }]);
  zones.push({
    id: "startup-meeting",
    type: "meeting_room",
    x: 2,
    y: 2,
    w: 7,
    h: 5,
    name: "Ruang Rapat",
    capacity: 6,
  });
  objects.push(
    { id: "sm-t1", type: "meeting_table", x: 4, y: 4, rotation: 0, solid: true },
    { id: "sm-t2", type: "meeting_table", x: 5, y: 4, rotation: 0, solid: true },
    { id: "sm-c1", type: "chair_blue", x: 4, y: 3, rotation: 180, solid: false },
    { id: "sm-c2", type: "chair_blue", x: 5, y: 3, rotation: 180, solid: false },
    { id: "sm-c3", type: "chair_blue", x: 4, y: 5, rotation: 0, solid: false },
    { id: "sm-c4", type: "chair_blue", x: 5, y: 5, rotation: 0, solid: false },
    { id: "sm-wb", type: "whiteboard", x: 7, y: 2, rotation: 0, solid: true },
  );

  // 8 meja kerja open di tengah (koridor >= 2 tile)
  fillRectFloor(floor, w, 12, 2, 10, 9, 5);
  for (let i = 0; i < 4; i++) {
    addDeskWithChair(objects, "st-a", 13 + i * 2, 4, 1, "desk_dual");
    addDeskWithChair(objects, "st-b", 13 + i * 2, 8, 1, "desk_clean");
  }

  // Pantry di kiri bawah
  fillRectFloor(floor, w, 2, 13, 6, 5, 4);
  objects.push(
    { id: "st-coffee", type: "coffee_bar", x: 3, y: 14, rotation: 0, solid: true },
    { id: "st-water", type: "water_cooler", x: 4, y: 14, rotation: 0, solid: true },
    { id: "st-plant1", type: "plant_pot", x: 6, y: 14, rotation: 0, solid: true },
  );

  // Lounge di kanan bawah
  fillRectFloor(floor, w, 20, 13, 8, 5, 3);
  objects.push(
    { id: "st-sofa1", type: "sofa_h", x: 22, y: 14, rotation: 0, solid: true },
    { id: "st-sofa2", type: "sofa_h", x: 23, y: 14, rotation: 0, solid: true },
    { id: "st-bb1", type: "beanbag", x: 25, y: 16, rotation: 0, solid: true },
    { id: "st-plant2", type: "plant_pot", x: 21, y: 16, rotation: 0, solid: true },
  );

  return {
    size: { w, h },
    tiles: { floor, wall },
    objects,
    zones,
    spawns: [{ x: 11, y: 15 }],
    portals: [],
  };
}

function buildOpenOffice(): RoomData {
  const w = 44;
  const h = 30;
  const { floor, wall } = createBaseGrid(w, h, 1);
  const objects: RoomData["objects"] = [];
  const zones: RoomData["zones"] = [];

  // 2 ruang fokus kiri atas
  for (let i = 0; i < 2; i++) {
    const rx = 2 + i * 7;
    fillRectFloor(floor, w, rx, 2, 6, 6, 3);
    drawRoomBox(wall, w, rx, 2, 6, 6, [{ x: rx + 3, y: 7 }]);
    zones.push({
      id: `oo-focus-${i + 1}`,
      type: "private",
      x: rx + 1,
      y: 3,
      w: 4,
      h: 4,
      name: `Ruang Fokus ${i + 1}`,
      capacity: 2,
    });
    objects.push({
      id: `oo-f-wb-${i}`,
      type: "whiteboard",
      x: rx + 2,
      y: 3,
      rotation: 0,
      solid: true,
    });
  }

  // 1 ruang rapat besar di kanan atas
  fillRectFloor(floor, w, 30, 2, 12, 8, 6);
  drawRoomBox(wall, w, 30, 2, 12, 8, [{ x: 35, y: 9 }, { x: 36, y: 9 }]);
  zones.push({
    id: "oo-meeting",
    type: "meeting_room",
    x: 31,
    y: 3,
    w: 10,
    h: 6,
    name: "Ruang Rapat Utama",
    capacity: 10,
  });
  for (let mx = 34; mx <= 37; mx++) {
    objects.push({ id: `oo-mt-${mx}`, type: "meeting_table", x: mx, y: 5, rotation: 0, solid: true });
    objects.push({ id: `oo-mc1-${mx}`, type: "chair_green", x: mx, y: 4, rotation: 180, solid: false });
    objects.push({ id: `oo-mc2-${mx}`, type: "chair_green", x: mx, y: 6, rotation: 0, solid: false });
  }

  // 3 klaster @8 meja (total 24 meja) dengan koridor >= 2 tile
  const clusterXs = [4, 17, 30];
  clusterXs.forEach((cx, cIdx) => {
    fillRectFloor(floor, w, cx - 1, 12, 10, 9, 5);
    zones.push({
      id: `oo-team-${cIdx + 1}`,
      type: "team",
      x: cx - 1,
      y: 12,
      w: 10,
      h: 9,
      name: `Klaster Tim ${cIdx + 1}`,
    });
    for (let i = 0; i < 4; i++) {
      addDeskWithChair(objects, `oo-k${cIdx}-a`, cx + i * 2, 14, 1, "desk_dual");
      addDeskWithChair(objects, `oo-k${cIdx}-b`, cx + i * 2, 18, 1, "desk_clean");
    }
  });

  // Lounge di bawah tengah
  fillRectFloor(floor, w, 16, 23, 12, 5, 3);
  objects.push(
    { id: "oo-s1", type: "sofa_h", x: 19, y: 24, rotation: 0, solid: true },
    { id: "oo-s2", type: "sofa_h", x: 20, y: 24, rotation: 0, solid: true },
    { id: "oo-coffee", type: "coffee_bar", x: 17, y: 24, rotation: 0, solid: true },
    { id: "oo-plant", type: "plant_pot", x: 26, y: 24, rotation: 0, solid: true },
  );

  return {
    size: { w, h },
    tiles: { floor, wall },
    objects,
    zones,
    spawns: [{ x: 14, y: 25 }],
    portals: [],
  };
}

function buildFokusPrivat(): RoomData {
  const w = 44;
  const h = 30;
  const { floor, wall } = createBaseGrid(w, h, 1);
  const objects: RoomData["objects"] = [];
  const zones: RoomData["zones"] = [];

  const customTileColors: NonNullable<RoomData["customTileColors"]> = {};

  function tint(x: number, y: number, width: number, height: number, color: string) {
    for (let row = y; row < y + height; row++) {
      for (let col = x; col < x + width; col++) customTileColors[`${col},${row}`] = color;
    }
  }

  function furnish(type: string, x: number, y: number, solid = true) {
    objects.push({ id: `fp-${type}-${x}-${y}`, type, x, y, solid, rotation: 0 });
  }

  tint(1, 1, 42, 28, "#ca956b");
  tint(2, 8, 40, 2, "#eacb9e");
  tint(2, 20, 40, 2, "#eacb9e");

  // Bilik kaca dan karpet lembut mengapit taman tengah.
  for (let i = 0; i < 6; i++) {
    const rx = 2 + i * 6;
    fillRectFloor(floor, w, rx, 2, 5, 6, 3);
    tint(rx + 1, 3, 3, 4, i % 2 ? "#88a3aa" : "#7ca489");
    drawRoomBox(wall, w, rx, 2, 5, 6, [{ x: rx + 2, y: 7 }]);
    wall[7 * w + rx + 1] = 2;
    wall[7 * w + rx + 3] = 2;
    furnish("plant_pot", rx + 1, 3);
    furnish("wall_art_wave", rx + 3, 3, false);
    zones.push({
      id: `fp-top-${i + 1}`,
      type: "private",
      x: rx + 1,
      y: 3,
      w: 3,
      h: 4,
      name: `Fokus ${i + 1}`,
      capacity: 1,
    });
    addDeskWithChair(objects, `fp-t${i}`, rx + 2, 4, 1, "desk_clean");

    const by = 22;
    fillRectFloor(floor, w, rx, by, 5, 6, 3);
    tint(rx + 1, by + 1, 3, 4, i % 2 ? "#7ca489" : "#88a3aa");
    drawRoomBox(wall, w, rx, by, 5, 6, [{ x: rx + 2, y: by }]);
    wall[by * w + rx + 1] = 2;
    wall[by * w + rx + 3] = 2;
    furnish("plant_pot", rx + 3, by + 4);
    zones.push({
      id: `fp-bot-${i + 1}`,
      type: "private",
      x: rx + 1,
      y: by + 1,
      w: 3,
      h: 4,
      name: `Fokus ${i + 7}`,
      capacity: 1,
    });
    addDeskWithChair(objects, `fp-b${i}`, rx + 2, by + 2, 1, "desk_clean");
  }

  // Teras kopi, taman koi, dan lounge di sisi barat.
  fillRectFloor(floor, w, 4, 11, 16, 8, 2);
  tint(4, 11, 16, 8, "#91b578");
  fillRectFloor(floor, w, 4, 11, 4, 7, 4);
  tint(4, 11, 4, 7, "#d2c3a4");
  fillRectFloor(floor, w, 8, 16, 8, 1, 7);
  fillRectFloor(floor, w, 16, 13, 4, 6, 5);
  tint(16, 13, 4, 6, "#537f77");
  furnish("coffee_bar", 5, 12);
  furnish("water_cooler", 6, 12);
  furnish("round_table", 6, 15);
  furnish("lounge_chair_wood", 6, 16, false);
  furnish("bamboo", 4, 17);
  furnish("koi_pond", 10, 13);
  furnish("tree", 9, 12);
  furnish("bamboo", 14, 12);
  furnish("plant_pot", 9, 17);
  furnish("plant_pot", 13, 17);
  furnish("sofa_h", 16, 14);
  furnish("sofa_h", 18, 14);
  furnish("round_table", 17, 16);
  furnish("beanbag", 18, 17, false);
  furnish("bamboo", 19, 18);
  furnish("desk_reception", 24, 10);
  furnish("chair_green", 24, 11, false);
  furnish("bookshelf", 25, 10);
  furnish("plant_pot", 41, 12);
  furnish("bamboo", 41, 18);

  fillRectFloor(floor, w, 39, 3, 4, 5, 5);
  tint(39, 3, 4, 5, "#668a89");
  furnish("aquarium", 40, 4);
  furnish("sofa_h", 40, 6);
  furnish("plant_pot", 42, 6);
  fillRectFloor(floor, w, 39, 23, 4, 5, 5);
  tint(39, 23, 4, 5, "#b79279");
  furnish("bookshelf", 40, 24);
  furnish("round_table", 40, 26);
  furnish("lounge_chair_wood", 41, 26, false);
  furnish("bamboo", 42, 27);

  // Ruang rapat berbingkai kaca dengan tempat duduk di kedua sisi meja.
  fillRectFloor(floor, w, 26, 11, 14, 8, 6);
  tint(27, 12, 12, 6, "#bfa687");
  drawRoomBox(wall, w, 26, 11, 14, 8, [{ x: 26, y: 15 }]);
  for (let x = 28; x < 38; x++) wall[11 * w + x] = 2;
  furnish("wall_art_mondrian", 32, 12, false);
  furnish("bookshelf", 28, 12);
  furnish("plant_pot", 37, 12);
  furnish("bamboo", 38, 16);

  zones.push({
    id: "fp-meeting",
    type: "meeting_room",
    x: 27,
    y: 12,
    w: 12,
    h: 6,
    name: "Ruang Rapat",
    capacity: 8,
  });
  for (let mx = 31; mx <= 34; mx++) {
    furnish("meeting_table", mx, 14);
    furnish("chair_green", mx, 13, false);
    furnish("chair_green", mx, 15, false);
  }

  return {
    size: { w, h },
    tiles: { floor, wall },
    objects,
    zones,
    spawns: [{ x: 22, y: 15 }],
    portals: [],
    customTileColors,
  };
}

function buildHybrid(): RoomData {
  const w = 44;
  const h = 32;
  const { floor, wall } = createBaseGrid(w, h, 1);
  const objects: RoomData["objects"] = [];
  const zones: RoomData["zones"] = [];

  // 6 ruang fokus atas (masing-masing 1 meja)
  for (let i = 0; i < 6; i++) {
    const rx = 2 + i * 6;
    fillRectFloor(floor, w, rx, 2, 5, 6, 3);
    drawRoomBox(wall, w, rx, 2, 5, 6, [{ x: rx + 2, y: 7 }]);
    zones.push({
      id: `hy-focus-${i + 1}`,
      type: "private",
      x: rx + 1,
      y: 3,
      w: 3,
      h: 4,
      name: `Ruang Fokus ${i + 1}`,
      capacity: 1,
    });
    addDeskWithChair(objects, `hy-f${i}`, rx + 2, 4, 1, "desk_clean");
  }

  // Podium Spotlight
  fillRectFloor(floor, w, 39, 3, 3, 4, 4);
  zones.push({
    id: "hy-spotlight",
    type: "spotlight",
    x: 39,
    y: 3,
    w: 3,
    h: 4,
    name: "Podium Spotlight",
  });

  // 18 meja open (2 klaster @9 meja)
  for (let k = 0; k < 2; k++) {
    const baseX = 3 + k * 14;
    fillRectFloor(floor, w, baseX - 1, 11, 12, 9, 5);
    for (let i = 0; i < 5; i++) {
      addDeskWithChair(objects, `hy-m1-${k}`, baseX + i * 2, 13, 1, "desk_dual");
    }
    for (let i = 0; i < 4; i++) {
      addDeskWithChair(objects, `hy-m2-${k}`, baseX + i * 2, 17, 1, "desk_clean");
    }
  }

  // Lounge kanan tengah
  fillRectFloor(floor, w, 30, 11, 12, 9, 3);
  objects.push(
    { id: "hy-s1", type: "sofa_blue", x: 33, y: 13, rotation: 0, solid: true },
    { id: "hy-s2", type: "sofa_blue", x: 34, y: 13, rotation: 0, solid: true },
    { id: "hy-bb", type: "beanbag", x: 37, y: 16, rotation: 0, solid: true },
    { id: "hy-plant", type: "plant_pot", x: 32, y: 16, rotation: 0, solid: true },
  );

  // Ruang rapat besar bawah
  fillRectFloor(floor, w, 12, 23, 20, 7, 6);
  drawRoomBox(wall, w, 12, 23, 20, 7, [{ x: 21, y: 23 }, { x: 22, y: 23 }]);
  zones.push({
    id: "hy-meeting-big",
    type: "meeting_room",
    x: 13,
    y: 24,
    w: 18,
    h: 5,
    name: "Ruang Rapat Besar",
    capacity: 12,
  });
  for (let mx = 18; mx <= 25; mx++) {
    objects.push({ id: `hy-mt-${mx}`, type: "meeting_table", x: mx, y: 26, rotation: 0, solid: true });
    objects.push({ id: `hy-mc-${mx}`, type: "chair_green", x: mx, y: 27, rotation: 0, solid: false });
  }

  return {
    size: { w, h },
    tiles: { floor, wall },
    objects,
    zones,
    spawns: [{ x: 6, y: 25 }],
    portals: [],
  };
}

function buildKelasLab(): RoomData {
  const w = 40;
  const h = 28;
  const { floor, wall } = createBaseGrid(w, h, 4);
  const objects: RoomData["objects"] = [];
  const zones: RoomData["zones"] = [];

  // Podium pengajar di depan (atas)
  fillRectFloor(floor, w, 15, 2, 10, 3, 6);
  zones.push({
    id: "kl-podium",
    type: "spotlight",
    x: 15,
    y: 2,
    w: 10,
    h: 3,
    name: "Podium Pengajar",
  });
  objects.push(
    { id: "kl-wb", type: "whiteboard", x: 19, y: 2, rotation: 0, solid: true },
    { id: "kl-p1", type: "plant_pot", x: 16, y: 2, rotation: 0, solid: true },
  );

  // 30 meja menghadap podium (3 baris x 10 meja)
  for (let row = 0; row < 3; row++) {
    const my = 7 + row * 4;
    for (let col = 0; col < 10; col++) {
      const mx = 4 + col * 3;
      addDeskWithChair(objects, `kl-${row}-${col}`, mx, my, 1, "desk_monitor", "chair_blue");
    }
  }

  // 3 ruang diskusi di bagian bawah
  for (let i = 0; i < 3; i++) {
    const dx = 3 + i * 12;
    fillRectFloor(floor, w, dx, 20, 10, 6, 3);
    drawRoomBox(wall, w, dx, 20, 10, 6, [{ x: dx + 5, y: 20 }]);
    zones.push({
      id: `kl-diskusi-${i + 1}`,
      type: "meeting_room",
      x: dx + 1,
      y: 21,
      w: 8,
      h: 4,
      name: `Ruang Diskusi ${i + 1}`,
      capacity: 6,
    });
    objects.push({
      id: `kl-rt-${i}`,
      type: "round_table",
      x: dx + 5,
      y: 23,
      rotation: 0,
      solid: true,
    });
    objects.push({
      id: `kl-rc-${i}`,
      type: "chair",
      x: dx + 4,
      y: 23,
      rotation: 90,
      solid: false,
    });
  }

  return {
    size: { w, h },
    tiles: { floor, wall },
    objects,
    zones,
    spawns: [{ x: 2, y: 12 }],
    portals: [],
  };
}

function buildCoworkingSantai(): RoomData {
  const w = 36;
  const h = 26;
  const { floor, wall } = createBaseGrid(w, h, 1);
  const objects: RoomData["objects"] = [];
  const zones: RoomData["zones"] = [];

  // Kolam koi taman di kanan atas
  fillRectFloor(floor, w, 24, 2, 10, 8, 2);
  objects.push(
    { id: "cw-koi", type: "koi_pond", x: 27, y: 4, rotation: 0, solid: true },
    { id: "cw-tree", type: "tree", x: 25, y: 4, rotation: 0, solid: true },
  );

  // 16 meja santai (4 klaster @4 meja bundar / kerja)
  const spots = [
    [5, 5],
    [15, 5],
    [5, 14],
    [15, 14],
  ];
  spots.forEach(([sx, sy], idx) => {
    fillRectFloor(floor, w, sx! - 1, sy! - 1, 7, 7, 5);
    for (let i = 0; i < 4; i++) {
      addDeskWithChair(
        objects,
        `cw-d${idx}`,
        sx! + (i % 2) * 3,
        sy! + Math.floor(i / 2) * 3,
        1,
        "desk_clean",
        "lounge_chair_wood",
      );
    }
  });

  // Area sofa & beanbag di kanan bawah
  fillRectFloor(floor, w, 24, 13, 10, 10, 3);
  objects.push(
    { id: "cw-s1", type: "sofa_h", x: 27, y: 15, rotation: 0, solid: true },
    { id: "cw-s2", type: "sofa_h", x: 28, y: 15, rotation: 0, solid: true },
    { id: "cw-bb1", type: "beanbag", x: 26, y: 19, rotation: 0, solid: true },
    { id: "cw-bb2", type: "beanbag", x: 30, y: 19, rotation: 0, solid: true },
    { id: "cw-coffee", type: "coffee_bar", x: 25, y: 14, rotation: 0, solid: true },
  );

  return {
    size: { w, h },
    tiles: { floor, wall },
    objects,
    zones,
    spawns: [{ x: 12, y: 11 }],
    portals: [],
  };
}

export const STUDIO_TEMPLATES: StudioTemplateMeta[] = [
  {
    id: "kosong",
    name: "Kosong",
    description: "Kanvas bersih dengan lantai kayu, dinding luar, dan 1 titik spawn.",
    capacity: null,
    width: 30,
    height: 20,
    data: buildKosong(),
  },
  {
    id: "startup-kecil",
    name: "Startup Kecil",
    description: "8 meja open, 1 ruang rapat privat, pantry kopi, dan sudut lounge.",
    capacity: 8,
    width: 30,
    height: 20,
    data: buildStartupKecil(),
  },
  {
    id: "open-office",
    name: "Open Office",
    description: "3 klaster @8 meja kerja, 1 ruang rapat utama, 2 ruang fokus, dan lounge.",
    capacity: 24,
    width: 44,
    height: 30,
    data: buildOpenOffice(),
  },
  {
    id: "fokus-privat",
    name: "Fokus & Privat",
    description: "12 bilik fokus, ruang rapat kaca, taman koi, lounge, dan teras kopi.",
    capacity: 12,
    width: 44,
    height: 30,
    data: buildFokusPrivat(),
  },
  {
    id: "hybrid",
    name: "Hybrid",
    description: "6 ruang fokus, 18 meja open, ruang rapat besar, lounge, dan podium spotlight.",
    capacity: 24,
    width: 44,
    height: 32,
    data: buildHybrid(),
  },
  {
    id: "kelas-lab",
    name: "Kelas / Lab",
    description: "30 meja komputer menghadap podium pengajar serta 3 ruang diskusi.",
    capacity: 30,
    width: 40,
    height: 28,
    data: buildKelasLab(),
  },
  {
    id: "coworking-santai",
    name: "Co-working Santai",
    description: "16 meja kerja santai, sofa lounge, beanbag, pantri, dan kolam koi.",
    capacity: 16,
    width: 36,
    height: 26,
    data: buildCoworkingSantai(),
  },
];
