"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Download,
  Eraser,
  Eye,
  Grid,
  Layers,
  LayoutTemplate,
  MousePointer2,
  Paintbrush,
  Play,
  Plus,
  Redo2,
  RotateCw,
  Save,
  Search,
  ShieldCheck,
  SquareDashedBottom,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { isPositionWalkable } from "@virtual-office/domain";
import { StudioTemplateModal } from "@/components/studio-template-modal";
import {
  DEFAULT_AVATAR_CONFIG,
  TILE_SIZE,
  type Direction,
  type RoomData,
} from "@virtual-office/shared";
import { drawLayeredAvatarFrame } from "@/lib/avatar-sprites";
import {
  drawDoorFrameTile,
  drawFloorTile,
  drawOfficeObject,
  drawWallTile,
  getObjectSpriteSpec,
} from "@/lib/office-tiles";
import {
  IDLE_TOOL,
  canPlaceCatalogItem,
  rotatePlaceTool,
  toggleCatalogTool,
  type StudioTool,
} from "@/lib/studio-editor";
import {
  STUDIO_CATALOG,
  STUDIO_CUSTOM_PALETTE,
  type StudioCatalogItem,
  type StudioCategory,
} from "@/lib/studio-catalog";

interface StudioClientProps {
  user: { id: string; displayName: string; role: string };
}

type RightTab = "catalog" | "color";

function PixelCatalogPreview({
  item,
  customColor,
  applyColor,
}: {
  item: StudioCatalogItem;
  customColor: string;
  applyColor: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 48;
    canvas.width = size * 2;
    canvas.height = size * 2;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(2, 2);

    if (item.kind === "object" && item.objectType) {
      const spec = getObjectSpriteSpec(item.objectType);
      const scale = Math.min((size - 8) / spec.w, (size - 8) / spec.h, 1.25);
      const drawW = spec.w * scale;
      const drawH = spec.h * scale;
      ctx.translate((size - drawW) / 2 - spec.ox * scale, (size - drawH) / 2 - spec.oy * scale);
      ctx.scale(scale, scale);
      drawOfficeObject(ctx, item.objectType, 0, 0, {
        color: applyColor && item.colorable ? customColor : undefined,
      });
    } else if (item.kind === "floor" && item.tileId) {
      ctx.translate(8, 8);
      drawFloorTile(ctx, item.tileId, 0, 0);
      if (applyColor && item.colorable) {
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = customColor;
        ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
      }
    } else if (item.kind === "wall" && item.tileId) {
      ctx.translate(8, 8);
      drawWallTile(ctx, item.tileId, 0, 0, false, false);
    } else if (item.kind === "tint_tile") {
      ctx.fillStyle = customColor;
      ctx.fillRect(8, 8, 32, 32);
      ctx.strokeStyle = "#353D4B";
      ctx.lineWidth = 2;
      ctx.strokeRect(8, 8, 32, 32);
    } else {
      ctx.fillStyle = item.id.startsWith("area_") ? "#E0E7FF" : "#FEF3C7";
      ctx.fillRect(8, 8, 32, 32);
      ctx.strokeStyle = item.id.startsWith("area_") ? "#4F56DF" : "#D97706";
      ctx.lineWidth = 2;
      ctx.strokeRect(8, 8, 32, 32);
    }

    ctx.restore();
  }, [item, customColor, applyColor]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: 48, height: 48, imageRendering: "pixelated" }}
      className="mx-auto block"
    />
  );
}

export function StudioClient({ user }: StudioClientProps) {
  const router = useRouter();
  const [rooms, setRooms] = useState<Array<{ id: string; slug: string; name: string }>>([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [history, setHistory] = useState<RoomData[]>([]);
  const [redoStack, setRedoStack] = useState<RoomData[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [rightTab, setRightTab] = useState<RightTab>("catalog");
  const [category, setCategory] = useState<StudioCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [tool, setTool] = useState<StudioTool>(IDLE_TOOL);
  const [hoverTile, setHoverTile] = useState<{ x: number; y: number } | null>(null);

  const [customColor, setCustomColor] = useState("#4F56DF");
  const [applyCustomColor, setApplyCustomColor] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [blueprintMode, setBlueprintMode] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [roomDragStart, setRoomDragStart] = useState<{ x: number; y: number } | null>(null);
  const initialRoomDataRef = useRef<RoomData | null>(null);

  const [previewMode, setPreviewMode] = useState(false);
  const [previewAvatar, setPreviewAvatar] = useState<{
    x: number;
    y: number;
    direction: Direction;
    walkFrame: number;
  }>({ x: 2, y: 2, direction: "down", walkFrame: 0 });
  const savedViewportRef = useRef<{
    zoom: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  const [spacePressed, setSpacePressed] = useState(false);
  const panDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({ active: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });
  const scrollContainerRef = useRef<HTMLElement | null>(null);

  const [zoneName, setZoneName] = useState("Ruang Rapat Baru");
  const [zoneCapacity, setZoneCapacity] = useState(6);
  const [portalTarget, setPortalTarget] = useState("meeting-hall");

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paintingRef = useRef(false);

  const selectedObjectId = tool.mode === "select" ? tool.selectedId : null;

  const loadRoom = useCallback(async (slug: string) => {
    const res = await fetch(`/api/rooms/${slug}`);
    if (!res.ok) return;
    const d = (await res.json()) as { room?: { data: RoomData } };
    if (d.room?.data) {
      if (!initialRoomDataRef.current) {
        initialRoomDataRef.current = structuredClone(d.room.data);
      }
      setRoomData(d.room.data);
      setHistory([]);
      setRedoStack([]);
      setTool(IDLE_TOOL);
      setHasUnsavedChanges(false);
    }
  }, []);

  useEffect(() => {
    void fetch("/api/rooms")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { rooms?: Array<{ id: string; slug: string; name: string }> } | null) => {
        if (d?.rooms) {
          setRooms(d.rooms);
          if (d.rooms[0]) setSelectedSlug(d.rooms[0].slug);
        }
      });
  }, []);

  useEffect(() => {
    if (!selectedSlug) return;
    void loadRoom(selectedSlug);
  }, [selectedSlug, loadRoom]);

  const commitChange = useCallback(
    (updater: (prev: RoomData) => RoomData) => {
      if (!roomData) return;
      const next = updater(structuredClone(roomData));
      setHistory((h) => [...h.slice(-19), roomData]);
      setRedoStack([]);
      setRoomData(next);
      setHasUnsavedChanges(true);
    },
    [roomData],
  );

  const enterPreviewMode = useCallback(() => {
    if (!roomData) return;
    const container = scrollContainerRef.current;
    savedViewportRef.current = {
      zoom,
      scrollLeft: container?.scrollLeft ?? 0,
      scrollTop: container?.scrollTop ?? 0,
    };
    const spawn = roomData.spawns[0] ?? { x: 2, y: 2 };
    setPreviewAvatar({ x: spawn.x, y: spawn.y, direction: "down", walkFrame: 0 });
    setHoverTile(null);
    setPreviewMode(true);
  }, [roomData, zoom]);

  const exitPreviewMode = useCallback(() => {
    setPreviewMode(false);
    const saved = savedViewportRef.current;
    if (saved) {
      setZoom(saved.zoom);
      requestAnimationFrame(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollLeft = saved.scrollLeft;
          scrollContainerRef.current.scrollTop = saved.scrollTop;
        }
      });
    }
  }, []);

  // Autosave draft lokal dengan debounce 2 detik
  useEffect(() => {
    if (!hasUnsavedChanges || !roomData || !selectedSlug) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(`vo_studio_draft_${selectedSlug}`, JSON.stringify(roomData));
      } catch {
        // Abaikan jika kuota penyimpanan lokal penuh
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [hasUnsavedChanges, roomData, selectedSlug]);

  // Peringatan keluar halaman saat ada perubahan yang belum dipublikasikan
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedChanges]);

  // Pintasan keyboard Editor & Preview (Esc, Q, Space pan, WASD/Panah saat Preview)
  useEffect(() => {
    const isInputFocused = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      return Boolean(
        el &&
          (el.tagName === "INPUT" ||
            el.tagName === "TEXTAREA" ||
            el.tagName === "SELECT" ||
            el.isContentEditable),
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (previewMode) {
          exitPreviewMode();
        } else {
          setTool(IDLE_TOOL);
          setHoverTile(null);
        }
        return;
      }

      if (isInputFocused(e.target)) return;

      if (previewMode && roomData) {
        let dx = 0;
        let dy = 0;
        let dir: Direction | null = null;
        const k = e.key.toLowerCase();
        if (k === "w" || e.key === "ArrowUp") {
          dy = -1;
          dir = "up";
        } else if (k === "s" || e.key === "ArrowDown") {
          dy = 1;
          dir = "down";
        } else if (k === "a" || e.key === "ArrowLeft") {
          dx = -1;
          dir = "left";
        } else if (k === "d" || e.key === "ArrowRight") {
          dx = 1;
          dir = "right";
        }
        if (dir) {
          e.preventDefault();
          setPreviewAvatar((prev) => {
            const nx = prev.x + dx;
            const ny = prev.y + dy;
            const canWalk = isPositionWalkable(roomData, nx, ny);
            return {
              x: canWalk ? nx : prev.x,
              y: canWalk ? ny : prev.y,
              direction: dir!,
              walkFrame: (prev.walkFrame + 1) % 3,
            };
          });
        }
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (e.key.toLowerCase() === "q") {
        e.preventDefault();
        setTool((prev) => rotatePlaceTool(prev));
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setSpacePressed(false);
        panDragRef.current.active = false;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [previewMode, roomData, exitPreviewMode]);

  const handleUndo = () => {
    if (history.length === 0 || !roomData) return;
    const prev = history[history.length - 1]!;
    setHistory((h) => h.slice(0, -1));
    setRedoStack((r) => [...r, roomData]);
    setRoomData(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !roomData) return;
    const next = redoStack[redoStack.length - 1]!;
    setRedoStack((r) => r.slice(0, -1));
    setHistory((h) => [...h, roomData]);
    setRoomData(next);
  };

  const selectedCatalogItem = useMemo(
    () =>
      tool.mode === "place"
        ? (STUDIO_CATALOG.find((item) => item.id === tool.catalogId) ?? null)
        : null,
    [tool],
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STUDIO_CATALOG.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (q && !item.label.toLowerCase().includes(q) && !item.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [category, searchQuery]);

  const applyToolAt = useCallback(
    (x: number, y: number) => {
      if (!roomData || previewMode) return;
      if (x < 0 || y < 0 || x >= roomData.size.w || y >= roomData.size.h) return;

      if (tool.mode === "select") {
        const hit = roomData.objects.find((o) => o.x === x && o.y === y);
        setTool({ mode: "select", selectedId: hit ? hit.id : null });
        return;
      }

      if (tool.mode === "place" && selectedCatalogItem) {
        const check = canPlaceCatalogItem(roomData, selectedCatalogItem, x, y);
        if (!check.valid) {
          setStatusMsg(check.reason ?? "Posisi tidak valid.");
          return;
        }
      }

      const idx = y * roomData.size.w + x;
      commitChange((draft) => {
        const fx = draft.effects ?? { impassable: [], spotlight: [], speedBoost: [] };
        draft.effects = fx;
        const tileColors = draft.customTileColors ?? {};
        draft.customTileColors = tileColors;

        if (tool.mode === "erase") {
          draft.objects = draft.objects.filter((o) => !(o.x === x && o.y === y));
          delete tileColors[`${x},${y}`];
          return draft;
        }

        const item = selectedCatalogItem;
        if (!item) return draft;

        if (item.kind === "floor" && item.tileId) {
          draft.tiles.floor[idx] = item.tileId;
          if (applyCustomColor) {
            tileColors[`${x},${y}`] = customColor;
          }
        } else if (item.kind === "tint_tile") {
          tileColors[`${x},${y}`] = customColor;
        } else if (item.kind === "clear_tint") {
          delete tileColors[`${x},${y}`];
        } else if (item.kind === "wall" && item.tileId) {
          draft.tiles.wall[idx] = item.tileId;
        } else if (item.kind === "erase_wall") {
          draft.tiles.wall[idx] = 0;
        } else if (item.kind === "object" && item.objectType) {
          draft.objects = draft.objects.filter((o) => !(o.x === x && o.y === y));
          draft.objects.push({
            id: `${item.objectType}-${x}-${y}-${Date.now().toString(36)}`,
            type: item.objectType,
            x,
            y,
            rotation: tool.mode === "place" ? tool.rotation : 0,
            solid: item.solid ?? true,
            ...(applyCustomColor && item.colorable ? { color: customColor } : {}),
          });
        } else if (item.id === "fx_impassable") {
          fx.impassable = fx.impassable.includes(idx)
            ? fx.impassable.filter((i) => i !== idx)
            : [...fx.impassable, idx];
        } else if (item.id === "fx_spotlight") {
          fx.spotlight = fx.spotlight.includes(idx)
            ? fx.spotlight.filter((i) => i !== idx)
            : [...fx.spotlight, idx];
        } else if (item.id === "fx_spawn") {
          draft.spawns = [{ x, y }, ...draft.spawns.slice(0, 3)];
        } else if (item.id === "fx_portal") {
          draft.portals.push({ x, y, toRoomId: portalTarget, toX: 5, toY: 5 });
        } else if (
          item.id === "area_private" ||
          item.id === "area_meeting" ||
          item.id === "area_team"
        ) {
          draft.zones.push({
            id: `zone-${Date.now().toString(36)}`,
            type:
              item.id === "area_meeting"
                ? "meeting_room"
                : item.id === "area_team"
                  ? "team"
                  : "private",
            x,
            y,
            w: 4,
            h: 4,
            name: zoneName,
            capacity: zoneCapacity,
          });
        }

        return draft;
      });
    },
    [
      roomData,
      previewMode,
      tool,
      selectedCatalogItem,
      applyCustomColor,
      customColor,
      portalTarget,
      zoneName,
      zoneCapacity,
      commitChange,
    ],
  );

  // Render kanvas denah (Pixel Art HD atau Blueprint garis arsitektur)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !roomData) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const HD = 2;
    const rw = roomData.size.w;
    const rh = roomData.size.h;
    const worldW = rw * TILE_SIZE;
    const worldH = rh * TILE_SIZE;
    canvas.width = worldW * HD;
    canvas.height = worldH * HD;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(HD, HD);

    if (blueprintMode) {
      // Tampilan Blueprint garis hitam-putih seperti referensi gambar ke-2
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, worldW, worldH);
      for (let y = 0; y < rh; y++) {
        for (let x = 0; x < rw; x++) {
          const idx = y * rw + x;
          const floorId = roomData.tiles.floor[idx] ?? 1;
          const wallId = roomData.tiles.wall[idx] ?? 0;
          const customTile = roomData.customTileColors?.[`${x},${y}`];
          if (customTile) {
            ctx.save();
            ctx.globalAlpha = 0.25;
            ctx.fillStyle = customTile;
            ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
            ctx.restore();
          } else if (floorId === 2) {
            ctx.fillStyle = "#F8FAFC";
            ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          }
          if (wallId > 0) {
            ctx.fillStyle = wallId === 2 ? "#94A3B8" : "#1E293B";
            ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          }
        }
      }
      // Garis objek sederhana pada mode blueprint
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1;
      for (const obj of roomData.objects) {
        ctx.fillStyle = obj.color ? `${obj.color}33` : "#F1F5F9";
        ctx.fillRect(obj.x * TILE_SIZE + 3, obj.y * TILE_SIZE + 3, TILE_SIZE - 6, TILE_SIZE - 6);
        ctx.strokeRect(obj.x * TILE_SIZE + 3, obj.y * TILE_SIZE + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      }
    } else {
      // Tampilan Pixel Art Penuh (sama persis dengan /office)
      for (let y = 0; y < rh; y++) {
        for (let x = 0; x < rw; x++) {
          const idx = y * rw + x;
          const floorId = roomData.tiles.floor[idx] ?? 1;
          if (floorId > 0) {
            drawFloorTile(ctx, floorId, x, y);
            const customColor = roomData.customTileColors?.[`${x},${y}`];
            if (customColor) {
              ctx.save();
              ctx.globalAlpha = 0.48;
              ctx.fillStyle = customColor;
              ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
              ctx.restore();
            }
          }
        }
      }

      for (let y = 0; y < rh; y++) {
        for (let x = 0; x < rw; x++) {
          const idx = y * rw + x;
          const wallId = roomData.tiles.wall[idx] ?? 0;
          if (wallId > 0) {
            const leftW = x > 0 ? (roomData.tiles.wall[y * rw + (x - 1)] ?? 0) : 0;
            const rightW = x < rw - 1 ? (roomData.tiles.wall[y * rw + (x + 1)] ?? 0) : 0;
            drawWallTile(ctx, wallId, x, y, leftW === 2 && wallId === 2, rightW === 2 && wallId === 2);
          } else {
            const up = y > 0 ? (roomData.tiles.wall[(y - 1) * rw + x] ?? 0) : 0;
            const down = y < rh - 1 ? (roomData.tiles.wall[(y + 1) * rw + x] ?? 0) : 0;
            if (up > 0 && down > 0) {
              drawDoorFrameTile(ctx, x, y, { up: true, down: true });
            }
          }
        }
      }

      const isDeskLike = (t: string) =>
        t === "desk_clean" || t === "desk_dual" || t === "desk_monitor" || t === "desk_reception";
      const sortedObjects = [...roomData.objects].sort((a, b) => a.y - b.y || a.x - b.x);
      for (const obj of sortedObjects) {
        const joinLeft = roomData.objects.some(
          (o) =>
            o.y === obj.y &&
            o.x === obj.x - 1 &&
            (o.type === obj.type || (isDeskLike(obj.type) && isDeskLike(o.type))),
        );
        const joinRight = roomData.objects.some(
          (o) =>
            o.y === obj.y &&
            o.x === obj.x + 1 &&
            (o.type === obj.type || (isDeskLike(obj.type) && isDeskLike(o.type))),
        );
        const variant =
          obj.type === "beanbag"
            ? (obj.x + obj.y) % 3
            : (obj.x * 7 + obj.y * 13) % 4;
        drawOfficeObject(ctx, obj.type, obj.x, obj.y, {
          variant,
          joinLeft,
          joinRight,
          color: obj.color,
        });
      }
    }

    // Overlay zona, spawn, portal, dan grid disembunyikan saat Preview
    if (!previewMode) {
      for (const zone of roomData.zones) {
        ctx.strokeStyle =
          zone.type === "team" ? "#20A46B" : zone.type === "meeting_room" ? "#4F56DF" : "#F59E0B";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(
          zone.x * TILE_SIZE + 1,
          zone.y * TILE_SIZE + 1,
          zone.w * TILE_SIZE - 2,
          zone.h * TILE_SIZE - 2,
        );
        if (zone.name) {
          ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
          ctx.fillRect(zone.x * TILE_SIZE + 4, zone.y * TILE_SIZE + 4, zone.name.length * 6 + 10, 14);
          ctx.fillStyle = "#FFFFFF";
          ctx.font = "bold 9px sans-serif";
          ctx.fillText(zone.name, zone.x * TILE_SIZE + 9, zone.y * TILE_SIZE + 14);
        }
      }

      for (const sp of roomData.spawns) {
        ctx.fillStyle = "rgba(32, 164, 107, 0.45)";
        ctx.fillRect(sp.x * TILE_SIZE + 4, sp.y * TILE_SIZE + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      }

      if (selectedObjectId) {
        const sel = roomData.objects.find((o) => o.id === selectedObjectId);
        if (sel) {
          ctx.strokeStyle = "#4F56DF";
          ctx.lineWidth = 2;
          ctx.strokeRect(sel.x * TILE_SIZE + 1, sel.y * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2);
        }
      }

      if (showGrid) {
        ctx.strokeStyle = blueprintMode ? "rgba(148, 163, 184, 0.45)" : "rgba(53, 61, 75, 0.14)";
        ctx.lineWidth = 0.5;
        for (let x = 0; x <= rw; x++) {
          ctx.beginPath();
          ctx.moveTo(x * TILE_SIZE, 0);
          ctx.lineTo(x * TILE_SIZE, worldH);
          ctx.stroke();
        }
        for (let y = 0; y <= rh; y++) {
          ctx.beginPath();
          ctx.moveTo(0, y * TILE_SIZE);
          ctx.lineTo(worldW, y * TILE_SIZE);
          ctx.stroke();
        }
      }

      // Ghost preview drag ruangan (tampilkan ukuran W x H)
      if (roomDragStart && hoverTile) {
        const minX = Math.min(roomDragStart.x, hoverTile.x);
        const maxX = Math.max(roomDragStart.x, hoverTile.x);
        const minY = Math.min(roomDragStart.y, hoverTile.y);
        const maxY = Math.max(roomDragStart.y, hoverTile.y);
        const rwTiles = maxX - minX + 1;
        const rhTiles = maxY - minY + 1;
        const valid = rwTiles >= 2 && rhTiles >= 2;
        ctx.save();
        ctx.fillStyle = valid ? "rgba(79, 86, 223, 0.22)" : "rgba(226, 92, 101, 0.28)";
        ctx.strokeStyle = valid ? "#4F56DF" : "#E25C65";
        ctx.lineWidth = 2;
        ctx.fillRect(minX * TILE_SIZE, minY * TILE_SIZE, rwTiles * TILE_SIZE, rhTiles * TILE_SIZE);
        ctx.strokeRect(minX * TILE_SIZE, minY * TILE_SIZE, rwTiles * TILE_SIZE, rhTiles * TILE_SIZE);
        ctx.fillStyle = "#1E293B";
        ctx.fillRect(minX * TILE_SIZE + 4, minY * TILE_SIZE + 4, 42, 16);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 10px sans-serif";
        ctx.fillText(`${rwTiles} × ${rhTiles}`, minX * TILE_SIZE + 9, minY * TILE_SIZE + 15);
        ctx.restore();
      }

      // Ghost preview saat mode place (hijau = valid, merah = tidak valid)
      if (hoverTile && tool.mode === "place" && selectedCatalogItem && !spacePressed) {
        const check = canPlaceCatalogItem(roomData, selectedCatalogItem, hoverTile.x, hoverTile.y);
        ctx.save();
        ctx.fillStyle = check.valid ? "rgba(32, 164, 107, 0.32)" : "rgba(226, 92, 101, 0.36)";
        ctx.strokeStyle = check.valid ? "#20A46B" : "#E25C65";
        ctx.lineWidth = 1.5;
        ctx.fillRect(
          hoverTile.x * TILE_SIZE,
          hoverTile.y * TILE_SIZE,
          TILE_SIZE,
          TILE_SIZE,
        );
        ctx.strokeRect(
          hoverTile.x * TILE_SIZE + 0.5,
          hoverTile.y * TILE_SIZE + 0.5,
          TILE_SIZE - 1,
          TILE_SIZE - 1,
        );
        if (selectedCatalogItem.kind === "object" && selectedCatalogItem.objectType) {
          ctx.globalAlpha = 0.65;
          drawOfficeObject(ctx, selectedCatalogItem.objectType, hoverTile.x, hoverTile.y, {
            color: applyCustomColor && selectedCatalogItem.colorable ? customColor : undefined,
          });
        }
        ctx.restore();
      }
    } else {
      // Avatar berjalan di mode Preview
      drawLayeredAvatarFrame(
        ctx,
        DEFAULT_AVATAR_CONFIG,
        previewAvatar.direction,
        previewAvatar.walkFrame,
        previewAvatar.x * TILE_SIZE,
        previewAvatar.y * TILE_SIZE,
        false,
      );
    }

    ctx.restore();
  }, [
    roomData,
    showGrid,
    blueprintMode,
    selectedObjectId,
    previewMode,
    previewAvatar,
    hoverTile,
    tool,
    selectedCatalogItem,
    spacePressed,
    applyCustomColor,
    customColor,
    roomDragStart,
  ]);

  const getTileFromPointer = (e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas || !roomData) return null;
    const rect = canvas.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const tx = Math.floor(rx * roomData.size.w);
    const ty = Math.floor(ry * roomData.size.h);
    if (tx < 0 || ty < 0 || tx >= roomData.size.w || ty >= roomData.size.h) return null;
    return { x: tx, y: ty };
  };

  const handlePublish = async () => {
    if (!roomData) return;
    if (roomData.spawns.length === 0) {
      setStatusMsg("Error: Minimal harus ada satu titik Spawn sebelum Publish.");
      return;
    }
    setPublishing(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/rooms/${selectedSlug}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: roomData }),
      });
      if (res.ok) {
        setHasUnsavedChanges(false);
        setStatusMsg("Perubahan ruangan berhasil disimpan dan dipublikasikan ke seluruh kantor.");
      } else {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setStatusMsg(d.error ?? "Gagal mempublikasikan ruangan.");
      }
    } finally {
      setPublishing(false);
    }
  };

  const selectedObj = roomData?.objects.find((o) => o.id === selectedObjectId) ?? null;

  return (
    <div className="flex h-screen flex-col bg-[#F7F8FA] text-[#20262E]">
      {/* Toolbar Atas ala Studio Editor */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E9ED] bg-white px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#4F56DF] text-white">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold leading-tight text-[#20262E]">
              Studio Tata Kelola Ruangan
            </h1>
            <p className="text-[11px] text-[#747D89]">
              Editor: {user.displayName} ({user.role})
            </p>
          </div>
          <select
            aria-label="Pilih ruangan"
            value={selectedSlug}
            onChange={(e) => {
              const nextSlug = e.target.value;
              if (
                hasUnsavedChanges &&
                !window.confirm("Ada perubahan belum disimpan. Yakin pindah ruangan?")
              ) {
                return;
              }
              setSelectedSlug(nextSlug);
            }}
            className="ml-2 rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] px-3 py-1.5 text-xs font-medium text-[#20262E] focus:outline-none"
          >
            {rooms.map((r) => (
              <option key={r.id} value={r.slug}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        {/* Kontrol Toolbar Tengah */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setTool(IDLE_TOOL)}
            title="Pilih & Edit Objek (Esc)"
            className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-medium ${
              tool.mode === "select"
                ? "bg-[#4F56DF] text-white"
                : "border border-[#E7E9ED] bg-white text-[#20262E] hover:bg-[#F1F3F5]"
            }`}
          >
            <MousePointer2 className="h-3.5 w-3.5" />
            Pilih
          </button>
          <button
            type="button"
            onClick={() => setTool({ mode: "erase" })}
            title="Hapus Objek / Cat"
            className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-medium ${
              tool.mode === "erase"
                ? "bg-[#E25C65] text-white"
                : "border border-[#E7E9ED] bg-white text-[#20262E] hover:bg-[#F1F3F5]"
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            Hapus
          </button>
          <div className="mx-1 h-5 w-px bg-[#E7E9ED]" />
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            title="Urungkan (Undo)"
            className="rounded-xl border border-[#E7E9ED] bg-white p-1.5 text-[#20262E] hover:bg-[#F1F3F5] disabled:opacity-40"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Ulangi (Redo)"
            className="rounded-xl border border-[#E7E9ED] bg-white p-1.5 text-[#20262E] hover:bg-[#F1F3F5] disabled:opacity-40"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowTemplates(true)}
            disabled={previewMode}
            className="flex items-center gap-1 rounded-xl border border-[#E7E9ED] bg-white px-2.5 py-1.5 font-medium text-[#20262E] hover:bg-[#F1F3F5] disabled:opacity-40"
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-[#4F56DF]" />
            Template
          </button>
          <button
            type="button"
            onClick={() => setTool({ mode: "place", catalogId: "build_room_drag", rotation: 0 })}
            disabled={previewMode}
            title="Buat Ruangan (Drag Persegi)"
            className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-medium ${
              tool.mode === "place" && tool.catalogId === "build_room_drag"
                ? "bg-[#4F56DF] text-white"
                : "border border-[#E7E9ED] bg-white text-[#20262E] hover:bg-[#F1F3F5]"
            }`}
          >
            <SquareDashedBottom className="h-3.5 w-3.5" />
            Ruang
          </button>
          <button
            type="button"
            onClick={() => {
              if (!roomData) return;
              const blob = new Blob([JSON.stringify(roomData, null, 2)], {
                type: "application/json",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `${selectedSlug || "layout"}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            title="Ekspor JSON Layout"
            className="rounded-xl border border-[#E7E9ED] bg-white p-1.5 text-[#20262E] hover:bg-[#F1F3F5]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!roomData) return;
              const hasSpawn = roomData.spawns.length > 0;
              setStatusMsg(
                hasSpawn
                  ? `Validasi lolos: ${roomData.size.w}×${roomData.size.h} tile, ${roomData.objects.length} objek, ${roomData.zones.length} zona.`
                  : "Error: Minimal harus ada satu titik Spawn.",
              );
            }}
            title="Validasi Layout"
            className="rounded-xl border border-[#E7E9ED] bg-white p-1.5 text-[#20A46B] hover:bg-[#F1F3F5]"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
          </button>
          <div className="mx-1 h-5 w-px bg-[#E7E9ED]" />
          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-medium ${
              showGrid
                ? "bg-[#4F56DF]/10 text-[#4F56DF]"
                : "border border-[#E7E9ED] bg-white text-[#747D89]"
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => setBlueprintMode((b) => !b)}
            className={`rounded-xl px-2.5 py-1.5 font-medium ${
              blueprintMode
                ? "bg-[#20262E] text-white"
                : "border border-[#E7E9ED] bg-white text-[#20262E] hover:bg-[#F1F3F5]"
            }`}
          >
            {blueprintMode ? "Mode Pixel Art" : "Mode Denah"}
          </button>
          <div className="flex items-center rounded-xl border border-[#E7E9ED] bg-white">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 text-[#747D89] hover:text-[#20262E]"
              title="Perkecil"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-semibold tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 text-[#747D89] hover:text-[#20262E]"
              title="Perbesar"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            disabled={!roomData}
            onClick={() => (previewMode ? exitPreviewMode() : enterPreviewMode())}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-semibold disabled:opacity-50 ${
              previewMode
                ? "bg-[#4F56DF] text-white hover:bg-[#4148C6]"
                : "border border-[#E7E9ED] bg-white text-[#20262E] hover:bg-[#F1F3F5]"
            }`}
          >
            {previewMode ? (
              <>
                <Eye className="h-3.5 w-3.5" />
                Kembali Edit (Esc)
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Preview
              </>
            )}
          </button>
          <button
            type="button"
            disabled={publishing || !roomData || previewMode}
            onClick={() => void handlePublish()}
            className="flex items-center gap-1.5 rounded-xl bg-[#20A46B] px-3.5 py-1.5 font-semibold text-white hover:bg-[#1B8E5C] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {publishing ? "Menyimpan..." : "Simpan & Publikasikan"}
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                hasUnsavedChanges &&
                !window.confirm("Ada perubahan belum disimpan. Yakin kembali ke kantor?")
              ) {
                return;
              }
              router.push("/office");
            }}
            className="rounded-xl border border-[#E7E9ED] bg-white px-3 py-1.5 font-medium text-[#20262E] hover:bg-[#F1F3F5]"
          >
            Kembali ke Kantor
          </button>
        </div>
      </header>

      {statusMsg && (
        <div className="border-b border-[#20A46B]/30 bg-[#20A46B]/10 px-4 py-2 text-xs font-medium text-[#166534]">
          {statusMsg}
        </div>
      )}

      {/* Workspace Utama: Kanvas Kiri/Tengah + Panel Katalog Kanan */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Kanvas Denah Pixel Art */}
        <section
          ref={scrollContainerRef}
          className="relative flex-1 overflow-auto bg-[#EEF1F5] p-6"
        >
          {previewMode && (
            <div className="mb-3 inline-flex items-center gap-2 rounded-xl border border-[#4F56DF]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#20262E] shadow-sm">
              <span>Mode Preview (draft di memori): gunakan WASD atau tombol panah untuk berjalan, Esc untuk kembali edit.</span>
            </div>
          )}
          {roomData ? (
            <div className="inline-block rounded-2xl border border-[#D8DCE3] bg-white p-3 shadow-sm">
              <canvas
                ref={canvasRef}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setTool(IDLE_TOOL);
                  setHoverTile(null);
                }}
                onMouseDown={(e) => {
                  if (previewMode) return;
                  if (e.button === 2) {
                    setTool(IDLE_TOOL);
                    setHoverTile(null);
                    return;
                  }
                  if (spacePressed && scrollContainerRef.current) {
                    panDragRef.current = {
                      active: true,
                      startX: e.clientX,
                      startY: e.clientY,
                      scrollLeft: scrollContainerRef.current.scrollLeft,
                      scrollTop: scrollContainerRef.current.scrollTop,
                    };
                    return;
                  }
                  if (e.button !== 0) return;
                  if (tool.mode === "place" && tool.catalogId === "build_room_drag") {
                    const pt = getTileFromPointer(e);
                    if (pt) setRoomDragStart(pt);
                    return;
                  }
                  paintingRef.current = true;
                  const pt = getTileFromPointer(e);
                  if (pt) applyToolAt(pt.x, pt.y);
                }}
                onMouseMove={(e) => {
                  if (previewMode) return;
                  if (panDragRef.current.active && scrollContainerRef.current) {
                    const dx = e.clientX - panDragRef.current.startX;
                    const dy = e.clientY - panDragRef.current.startY;
                    scrollContainerRef.current.scrollLeft = panDragRef.current.scrollLeft - dx;
                    scrollContainerRef.current.scrollTop = panDragRef.current.scrollTop - dy;
                    return;
                  }
                  const pt = getTileFromPointer(e);
                  setHoverTile(pt);
                  if (roomDragStart) return;
                  if (!paintingRef.current || tool.mode === "select" || spacePressed) return;
                  if (pt) applyToolAt(pt.x, pt.y);
                }}
                onMouseUp={(e) => {
                  if (roomDragStart && roomData) {
                    const pt = getTileFromPointer(e) ?? hoverTile ?? roomDragStart;
                    const minX = Math.min(roomDragStart.x, pt.x);
                    const maxX = Math.max(roomDragStart.x, pt.x);
                    const minY = Math.min(roomDragStart.y, pt.y);
                    const maxY = Math.max(roomDragStart.y, pt.y);
                    setRoomDragStart(null);
                    if (maxX - minX + 1 >= 2 && maxY - minY + 1 >= 2) {
                      commitChange((draft) => {
                        for (let y = minY; y <= maxY; y++) {
                          for (let x = minX; x <= maxX; x++) {
                            const idx = y * draft.size.w + x;
                            const isEdge = x === minX || x === maxX || y === minY || y === maxY;
                            draft.tiles.floor[idx] = 3;
                            if (isEdge) {
                              draft.tiles.wall[idx] = 1;
                            }
                          }
                        }
                        // Pasang pintu otomatis di tengah sisi bawah
                        const doorX = Math.floor((minX + maxX) / 2);
                        draft.tiles.wall[maxY * draft.size.w + doorX] = 0;
                        draft.zones.push({
                          id: `zone-${Date.now().toString(36)}`,
                          type: "meeting_room",
                          x: minX + 1,
                          y: minY + 1,
                          w: Math.max(1, maxX - minX - 1),
                          h: Math.max(1, maxY - minY - 1),
                          name: zoneName,
                          capacity: zoneCapacity,
                        });
                        return draft;
                      });
                    } else {
                      setStatusMsg("Ukuran ruangan minimal 2 × 2 petak.");
                    }
                  }
                  paintingRef.current = false;
                  panDragRef.current.active = false;
                }}
                onMouseLeave={() => {
                  paintingRef.current = false;
                  panDragRef.current.active = false;
                  setHoverTile(null);
                }}
                style={{
                  width: roomData.size.w * TILE_SIZE * zoom,
                  height: roomData.size.h * TILE_SIZE * zoom,
                  imageRendering: "pixelated",
                }}
                className={`${spacePressed ? "cursor-grab" : previewMode ? "cursor-default" : "cursor-crosshair"} block`}
              />
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[#747D89]">
              Memuat denah ruangan...
            </div>
          )}

          {/* Bilah Inspektor Objek Terpilih */}
          {selectedObj && (
            <div className="fixed bottom-5 left-6 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-[#E7E9ED] bg-white px-4 py-2.5 text-xs shadow-lg">
              <div>
                <p className="font-semibold text-[#20262E]">{selectedObj.type}</p>
                <p className="text-[11px] text-[#747D89]">
                  Posisi ({selectedObj.x}, {selectedObj.y})
                </p>
              </div>
              <label className="flex items-center gap-1.5">
                <span className="text-[#747D89]">Warna:</span>
                <input
                  type="color"
                  value={selectedObj.color ?? customColor}
                  onChange={(e) => {
                    const nextColor = e.target.value;
                    commitChange((draft) => {
                      const target = draft.objects.find((o) => o.id === selectedObj.id);
                      if (target) target.color = nextColor;
                      return draft;
                    });
                  }}
                  className="h-6 w-8 cursor-pointer rounded border border-[#E7E9ED]"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  commitChange((draft) => {
                    const target = draft.objects.find((o) => o.id === selectedObj.id);
                    if (target) delete target.color;
                    return draft;
                  });
                }}
                className="rounded-lg border border-[#E7E9ED] px-2 py-1 text-[11px] hover:bg-[#F1F3F5]"
              >
                Reset Warna
              </button>
              <button
                type="button"
                onClick={() => {
                  commitChange((draft) => {
                    const target = draft.objects.find((o) => o.id === selectedObj.id);
                    if (target) target.rotation = (target.rotation + 90) % 360;
                    return draft;
                  });
                }}
                className="flex items-center gap-1 rounded-lg border border-[#E7E9ED] px-2 py-1 text-[11px] hover:bg-[#F1F3F5]"
              >
                <RotateCw className="h-3 w-3" />
                Putar
              </button>
              <button
                type="button"
                onClick={() => {
                  commitChange((draft) => {
                    draft.objects = draft.objects.filter((o) => o.id !== selectedObj.id);
                    return draft;
                  });
                  setTool(IDLE_TOOL);
                }}
                className="flex items-center gap-1 rounded-lg bg-[#E25C65]/10 px-2 py-1 text-[11px] font-semibold text-[#E25C65] hover:bg-[#E25C65]/20"
              >
                <Trash2 className="h-3 w-3" />
                Hapus
              </button>
            </div>
          )}
        </section>

        {/* Panel Katalog Kanan (disembunyikan saat mode Preview) */}
        {!previewMode && (
          <aside className="flex w-[340px] shrink-0 flex-col border-l border-[#E7E9ED] bg-white">
          {/* Tab Katalog / Warna Kustom */}
          <div className="grid grid-cols-2 border-b border-[#E7E9ED] bg-[#F7F8FA] p-1 text-xs">
            <button
              type="button"
              onClick={() => setRightTab("catalog")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-semibold ${
                rightTab === "catalog"
                  ? "bg-white text-[#4F56DF] shadow-sm"
                  : "text-[#747D89] hover:text-[#20262E]"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              Katalog
            </button>
            <button
              type="button"
              onClick={() => setRightTab("color")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-semibold ${
                rightTab === "color"
                  ? "bg-white text-[#4F56DF] shadow-sm"
                  : "text-[#747D89] hover:text-[#20262E]"
              }`}
            >
              <Paintbrush className="h-3.5 w-3.5" />
              Warna
            </button>
          </div>

          {rightTab === "catalog" && (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Pencarian & Filter Kategori */}
              <div className="space-y-2 border-b border-[#E7E9ED] p-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#9AA2AC]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari furnitur, dekorasi, ubin..."
                    className="w-full rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] py-1.5 pr-3 pl-8 text-xs focus:border-[#4F56DF] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ["all", "Semua"],
                      ["furniture", "Furnitur"],
                      ["decor", "Dekorasi"],
                      ["interactive", "Interaktif"],
                      ["tiles", "Ubin"],
                      ["zones", "Zona"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCategory(id)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                        category === id
                          ? "bg-[#4F56DF] text-white"
                          : "bg-[#F1F3F5] text-[#747D89] hover:text-[#20262E]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {category === "zones" && (
                  <div className="space-y-1.5 rounded-xl bg-[#F7F8FA] p-2 text-[11px]">
                    <input
                      type="text"
                      value={zoneName}
                      onChange={(e) => setZoneName(e.target.value)}
                      placeholder="Nama zona / ruang"
                      className="w-full rounded-lg border border-[#E7E9ED] bg-white px-2 py-1"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={zoneCapacity}
                        onChange={(e) => setZoneCapacity(Number(e.target.value) || 4)}
                        className="w-20 rounded-lg border border-[#E7E9ED] bg-white px-2 py-1"
                        title="Kapasitas maksimal"
                      />
                      <input
                        type="text"
                        value={portalTarget}
                        onChange={(e) => setPortalTarget(e.target.value)}
                        placeholder="Slug target portal"
                        className="flex-1 rounded-lg border border-[#E7E9ED] bg-white px-2 py-1"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Grid Katalog Barang Pixel Art */}
              <div className="grid flex-1 grid-cols-3 content-start gap-2 overflow-y-auto p-3">
                {filteredCatalog.map((item) => {
                  const isActive = tool.mode === "place" && tool.catalogId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTool((prev) => toggleCatalogTool(prev, item.id))}
                      className={`group relative flex flex-col items-center rounded-xl border p-2 text-center transition-all ${
                        isActive
                          ? "border-[#4F56DF] bg-[#4F56DF]/8 ring-1 ring-[#4F56DF]"
                          : "border-[#E7E9ED] bg-white hover:border-[#C7CED8] hover:bg-[#F7F8FA]"
                      }`}
                    >
                      <PixelCatalogPreview
                        item={item}
                        customColor={customColor}
                        applyColor={applyCustomColor}
                      />
                      <span className="mt-1 line-clamp-2 text-[10px] font-medium leading-tight text-[#20262E]">
                        {item.label}
                      </span>
                      {item.colorable && (
                        <span
                          className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full border border-white shadow-sm"
                          style={{
                            backgroundColor: applyCustomColor ? customColor : "#94A3B8",
                          }}
                          title="Mendukung warna kustom"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {rightTab === "color" && (
            <div className="space-y-4 overflow-y-auto p-4 text-xs">
              <div>
                <h2 className="font-semibold text-[#20262E]">Warna Kustom Ubin & Furnitur</h2>
                <p className="mt-0.5 text-[11px] text-[#747D89]">
                  Pilih warna bebas untuk mewarnai ubin lantai, kursi, sofa, meja, atau dekorasi.
                </p>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] p-3">
                <input
                  type="color"
                  aria-label="Pemilih warna kustom"
                  value={customColor}
                  onChange={(e) => setCustomColor(e.target.value)}
                  className="h-10 w-14 cursor-pointer rounded-lg border border-[#E7E9ED] bg-white"
                />
                <div className="flex-1">
                  <p className="font-semibold uppercase text-[#20262E]">{customColor}</p>
                  <label className="mt-1 flex cursor-pointer items-center gap-2 text-[11px] text-[#747D89]">
                    <input
                      type="checkbox"
                      checked={applyCustomColor}
                      onChange={(e) => setApplyCustomColor(e.target.checked)}
                      className="rounded border-[#E7E9ED] text-[#4F56DF]"
                    />
                    Terapkan otomatis saat menaruh item
                  </label>
                </div>
              </div>

              <div>
                <p className="mb-2 font-semibold text-[#747D89]">Palet Cepat</p>
                <div className="grid grid-cols-5 gap-2">
                  {STUDIO_CUSTOM_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCustomColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`flex h-8 items-center justify-center rounded-xl border ${
                        customColor.toLowerCase() === hex.toLowerCase()
                          ? "border-[#20262E] ring-2 ring-[#4F56DF]/40"
                          : "border-white shadow-sm"
                      }`}
                      title={hex}
                    >
                      {customColor.toLowerCase() === hex.toLowerCase() && (
                        <Check className="h-3.5 w-3.5 text-white drop-shadow" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-[#E7E9ED] pt-3">
                <p className="font-semibold text-[#747D89]">Alat Cat Ubin</p>
                <button
                  type="button"
                  onClick={() => setTool((prev) => toggleCatalogTool(prev, "tint_tile"))}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 font-medium ${
                    tool.mode === "place" && tool.catalogId === "tint_tile"
                      ? "border-[#4F56DF] bg-[#4F56DF]/10 text-[#4F56DF]"
                      : "border-[#E7E9ED] bg-white hover:bg-[#F7F8FA]"
                  }`}
                >
                  <span>Cat Warna Ubin di Kanvas</span>
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-[#E7E9ED]"
                    style={{ backgroundColor: customColor }}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setTool((prev) => toggleCatalogTool(prev, "clear_tint"))}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 font-medium ${
                    tool.mode === "place" && tool.catalogId === "clear_tint"
                      ? "border-[#E25C65] bg-[#E25C65]/10 text-[#E25C65]"
                      : "border-[#E7E9ED] bg-white hover:bg-[#F7F8FA]"
                  }`}
                >
                  <span>Hapus Warna Kustom Ubin</span>
                  <Eraser className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
          </aside>
        )}
      </div>

      {showTemplates && (
        <StudioTemplateModal
          initialRoomData={initialRoomDataRef.current}
          onClose={() => setShowTemplates(false)}
          onApplyTemplate={(tplData, tplName) => {
            commitChange(() => tplData);
            setStatusMsg(
              `Template "${tplName}" diterapkan ke draf (belum disimpan ke server, dapat di-Undo 1 langkah).`,
            );
          }}
        />
      )}
    </div>
  );
}
