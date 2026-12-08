export type StudioCategory =
  | "all"
  | "furniture"
  | "decor"
  | "interactive"
  | "tiles"
  | "zones";

export interface StudioCatalogItem {
  id: string;
  label: string;
  category: Exclude<StudioCategory, "all">;
  kind: "object" | "floor" | "wall" | "erase_wall" | "erase_obj" | "zone" | "effect" | "tint_tile" | "clear_tint";
  objectType?: string;
  tileId?: number;
  solid?: boolean;
  colorable?: boolean;
}

export const STUDIO_CUSTOM_PALETTE = [
  "#4F56DF",
  "#20A46B",
  "#E25C65",
  "#F0974E",
  "#38BDF8",
  "#A855F7",
  "#EC4899",
  "#EAB308",
  "#64748B",
  "#1E293B",
];

export const STUDIO_CATALOG: StudioCatalogItem[] = [
  // Furnitur Kerja & Duduk
  { id: "obj_desk_clean", label: "Meja Kerja", category: "furniture", kind: "object", objectType: "desk_clean", solid: true, colorable: true },
  { id: "obj_desk_dual", label: "Meja Ganda", category: "furniture", kind: "object", objectType: "desk_dual", solid: true, colorable: true },
  { id: "obj_desk_monitor", label: "Meja Monitor", category: "furniture", kind: "object", objectType: "desk_monitor", solid: true, colorable: true },
  { id: "obj_desk_reception", label: "Meja Resepsionis", category: "furniture", kind: "object", objectType: "desk_reception", solid: true, colorable: true },
  { id: "obj_meeting_table", label: "Meja Rapat", category: "furniture", kind: "object", objectType: "meeting_table", solid: true, colorable: true },
  { id: "obj_round_table", label: "Meja Bundar", category: "furniture", kind: "object", objectType: "round_table", solid: true, colorable: true },
  { id: "obj_chair", label: "Kursi Kerja", category: "furniture", kind: "object", objectType: "chair", solid: false, colorable: true },
  { id: "obj_chair_red", label: "Kursi Merah", category: "furniture", kind: "object", objectType: "chair_red", solid: false, colorable: true },
  { id: "obj_chair_green", label: "Kursi Hijau", category: "furniture", kind: "object", objectType: "chair_green", solid: false, colorable: true },
  { id: "obj_chair_blue", label: "Kursi Biru", category: "furniture", kind: "object", objectType: "chair_blue", solid: false, colorable: true },
  { id: "obj_lounge_chair_wood", label: "Kursi Kayu", category: "furniture", kind: "object", objectType: "lounge_chair_wood", solid: true, colorable: true },
  { id: "obj_sofa_h", label: "Sofa Peach", category: "furniture", kind: "object", objectType: "sofa_h", solid: true, colorable: true },
  { id: "obj_sofa_blue", label: "Sofa Biru", category: "furniture", kind: "object", objectType: "sofa_blue", solid: true, colorable: true },
  { id: "obj_sofa_orange", label: "Sofa Oranye", category: "furniture", kind: "object", objectType: "sofa_orange", solid: true, colorable: true },
  { id: "obj_beanbag", label: "Beanbag", category: "furniture", kind: "object", objectType: "beanbag", solid: true, colorable: true },
  { id: "obj_bookshelf", label: "Rak Buku", category: "furniture", kind: "object", objectType: "bookshelf", solid: true, colorable: true },
  { id: "obj_locker", label: "Loker", category: "furniture", kind: "object", objectType: "locker", solid: true, colorable: true },

  // Dekorasi & Alam
  { id: "obj_plant_pot", label: "Pot Tanaman", category: "decor", kind: "object", objectType: "plant_pot", solid: true, colorable: true },
  { id: "obj_bamboo", label: "Bambu Hias", category: "decor", kind: "object", objectType: "bamboo", solid: true, colorable: true },
  { id: "obj_tree", label: "Pohon Oak", category: "decor", kind: "object", objectType: "tree", solid: true, colorable: true },
  { id: "obj_pine_tree", label: "Pohon Cemara", category: "decor", kind: "object", objectType: "pine_tree", solid: true, colorable: true },
  { id: "obj_koi_pond", label: "Kolam Koi", category: "decor", kind: "object", objectType: "koi_pond", solid: true, colorable: false },
  { id: "obj_aquarium", label: "Akuarium", category: "decor", kind: "object", objectType: "aquarium", solid: true, colorable: true },
  { id: "obj_wall_art_mondrian", label: "Lukisan Geometri", category: "decor", kind: "object", objectType: "wall_art_mondrian", solid: true, colorable: false },
  { id: "obj_wall_art_wave", label: "Lukisan Ombak", category: "decor", kind: "object", objectType: "wall_art_wave", solid: true, colorable: false },
  { id: "obj_wall_tv", label: "TV Dinding", category: "decor", kind: "object", objectType: "wall_tv", solid: true, colorable: false },
  { id: "obj_coat_rack", label: "Gantungan Jaket", category: "decor", kind: "object", objectType: "coat_rack", solid: true, colorable: true },

  // Interaktif & Hiburan
  { id: "obj_whiteboard", label: "Papan Tulis", category: "interactive", kind: "object", objectType: "whiteboard", solid: true, colorable: true },
  { id: "obj_quest_board", label: "Papan Misi", category: "interactive", kind: "object", objectType: "quest_board", solid: true, colorable: false },
  { id: "obj_info_board", label: "Papan Info", category: "interactive", kind: "object", objectType: "info_board", solid: true, colorable: false },
  { id: "obj_leaderboard", label: "Papan Peringkat", category: "interactive", kind: "object", objectType: "leaderboard", solid: true, colorable: false },
  { id: "obj_coffee_bar", label: "Mesin Kopi", category: "interactive", kind: "object", objectType: "coffee_bar", solid: true, colorable: true },
  { id: "obj_water_cooler", label: "Dispenser Air", category: "interactive", kind: "object", objectType: "water_cooler", solid: true, colorable: false },
  { id: "obj_pingpong", label: "Meja Pingpong", category: "interactive", kind: "object", objectType: "pingpong", solid: true, colorable: true },
  { id: "obj_arcade_console", label: "Konsol Arkade", category: "interactive", kind: "object", objectType: "arcade_console", solid: true, colorable: true },
  { id: "obj_quiz_machine", label: "Mesin Kuis", category: "interactive", kind: "object", objectType: "quiz_machine", solid: true, colorable: true },
  { id: "obj_board_game", label: "Permainan Papan", category: "interactive", kind: "object", objectType: "board_game", solid: true, colorable: true },
  { id: "obj_cone", label: "Cone Go-Kart", category: "interactive", kind: "object", objectType: "cone", solid: true, colorable: true },
  { id: "obj_speed_boost", label: "Speed Boost", category: "interactive", kind: "object", objectType: "speed_boost", solid: false, colorable: true },

  // Ubin & Struktur
  { id: "floor_1", label: "Parket Kayu", category: "tiles", kind: "floor", tileId: 1, colorable: true },
  { id: "floor_2", label: "Rumput Taman", category: "tiles", kind: "floor", tileId: 2, colorable: true },
  { id: "floor_3", label: "Karpet Lavender", category: "tiles", kind: "floor", tileId: 3, colorable: true },
  { id: "floor_4", label: "Keramik Berlian", category: "tiles", kind: "floor", tileId: 4, colorable: true },
  { id: "floor_5", label: "Karpet Tim", category: "tiles", kind: "floor", tileId: 5, colorable: true },
  { id: "floor_6", label: "Karpet Krem", category: "tiles", kind: "floor", tileId: 6, colorable: true },
  { id: "floor_7", label: "Jembatan Kayu", category: "tiles", kind: "floor", tileId: 7, colorable: true },
  { id: "tint_tile", label: "Cat Warna Ubin", category: "tiles", kind: "tint_tile", colorable: true },
  { id: "clear_tint", label: "Hapus Cat Ubin", category: "tiles", kind: "clear_tint", colorable: false },
  { id: "wall_1", label: "Dinding Slate", category: "tiles", kind: "wall", tileId: 1, colorable: false },
  { id: "wall_2", label: "Jendela Kaca", category: "tiles", kind: "wall", tileId: 2, colorable: false },
  { id: "wall_0", label: "Hapus Dinding", category: "tiles", kind: "erase_wall", colorable: false },

  // Zona & Efek
  { id: "area_private", label: "Area Privat", category: "zones", kind: "zone", colorable: false },
  { id: "area_meeting", label: "Ruang Rapat", category: "zones", kind: "zone", colorable: false },
  { id: "area_team", label: "Area Tim", category: "zones", kind: "zone", colorable: false },
  { id: "fx_spotlight", label: "Spotlight", category: "zones", kind: "effect", colorable: false },
  { id: "fx_impassable", label: "Impassable", category: "zones", kind: "effect", colorable: false },
  { id: "fx_spawn", label: "Titik Spawn", category: "zones", kind: "effect", colorable: false },
  { id: "fx_portal", label: "Portal Ruangan", category: "zones", kind: "effect", colorable: false },
];
