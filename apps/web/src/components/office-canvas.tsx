"use client";

import { useEffect, useRef } from "react";
import * as Phaser from "phaser";
import {
  TILE_SIZE,
  type AvatarConfigInput,
  type Direction,
  type EmoteKey,
  type PlayerSnapshot,
  type PlayerStatus,
  type RoomData,
} from "@virtual-office/shared";
import { drawLayeredAvatarFrame } from "@/lib/avatar-sprites";
import {
  drawFloorTile,
  drawOfficeObject,
  drawWallTile,
} from "@/lib/office-tiles";

interface RemoteVisual {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  halo?: Phaser.GameObjects.Graphics;
  pillBg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  targetX: number;
  targetY: number;
  direction: Direction;
  status: PlayerStatus;
  displayName: string;
  avatar: AvatarConfigInput;
}

export interface EmoteEvent {
  id: number;
  userId: string;
  emote: EmoteKey;
}

export interface OfficeCanvasProps {
  roomData: RoomData;
  selfUserId: string;
  players: PlayerSnapshot[];
  zoom: number;
  latestEmote: EmoteEvent | null;
  onMove: (x: number, y: number, direction: Direction) => void;
  onInteract: (objectType: string) => void;
  onPortalEnter: (toRoomId: string) => void;
}

const INTERACTIVE_TYPES = new Set([
  "quest_board",
  "quiz_machine",
  "leaderboard",
]);

const SEAT_TYPES = new Set(["chair", "beanbag"]);

const EMOTE_ICON: Record<EmoteKey, string> = {
  wave: "👋",
  fire: "🔥",
  coffee: "☕",
  party: "🎉",
  idea: "💡",
};

function getStatusIndicator(status: PlayerStatus): {
  symbol: string;
  color: string;
} {
  switch (status) {
    case "available":
      return { symbol: "●", color: "#22c55e" };
    case "busy":
      return { symbol: "■", color: "#ef4444" };
    case "away":
      return { symbol: "◐", color: "#f59e0b" };
    case "in_meeting":
      return { symbol: "◆", color: "#a855f7" };
  }
}

function getInteractiveLabel(type: string): string {
  if (type === "quest_board") return "Papan Misi";
  if (type === "quiz_machine") return "Mesin Kuis";
  if (type === "leaderboard") return "Peringkat";
  return "";
}

function isTextInputFocused(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName.toUpperCase();
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    (el as HTMLElement).isContentEditable
  );
}

export function OfficeCanvas({
  roomData,
  selfUserId,
  players,
  zoom,
  latestEmote,
  onMove,
  onInteract,
  onPortalEnter,
}: OfficeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playersRef = useRef<PlayerSnapshot[]>(players);
  const zoomRef = useRef<number>(zoom);
  const emoteQueueRef = useRef<EmoteEvent[]>([]);
  const lastEmoteIdRef = useRef<number>(0);
  const callbacksRef = useRef({ onMove, onInteract, onPortalEnter });

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    if (latestEmote && latestEmote.id !== lastEmoteIdRef.current) {
      lastEmoteIdRef.current = latestEmote.id;
      emoteQueueRef.current.push(latestEmote);
    }
  }, [latestEmote]);

  useEffect(() => {
    callbacksRef.current = { onMove, onInteract, onPortalEnter };
  }, [onMove, onInteract, onPortalEnter]);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    let game: Phaser.Game | null = null;
    const visuals = new Map<string, RemoteVisual>();
    let selfPos = {
      x: (roomData.spawns[0]?.x ?? 12) * TILE_SIZE + TILE_SIZE / 2,
      y: (roomData.spawns[0]?.y ?? 5) * TILE_SIZE + TILE_SIZE / 2,
      direction: "down" as Direction,
    };

    const existingSelf = playersRef.current.find((p) => p.userId === selfUserId);
    if (existingSelf) {
      selfPos = {
        x: existingSelf.x * TILE_SIZE + TILE_SIZE / 2,
        y: existingSelf.y * TILE_SIZE + TILE_SIZE / 2,
        direction: existingSelf.direction,
      };
    }

    function ensureAvatarTexture(
      scene: Phaser.Scene,
      avatar: AvatarConfigInput,
      direction: Direction,
      walkFrame: number,
    ): string {
      const textureKey = `av:${direction}:${walkFrame}:${avatar.body}:${avatar.hair}:${avatar.top}:${avatar.bottom}:${avatar.accessory}`;
      if (!scene.textures.exists(textureKey)) {
        const canvasTex = scene.textures.createCanvas(
          textureKey,
          TILE_SIZE,
          TILE_SIZE,
        );
        if (canvasTex) {
          const ctx = canvasTex.getContext();
          ctx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
          drawLayeredAvatarFrame(ctx, avatar, direction, walkFrame, 0, 0);
          canvasTex.refresh();
        }
      }
      return textureKey;
    }

    function isPixelWalkable(px: number, py: number): boolean {
      const radius = TILE_SIZE * 0.28;
      const points = [
        [px - radius, py - radius],
        [px + radius, py - radius],
        [px - radius, py + radius],
        [px + radius, py + radius],
      ] as const;

      for (const [cx, cy] of points) {
        const tx = Math.floor(cx / TILE_SIZE);
        const ty = Math.floor(cy / TILE_SIZE);
        if (tx < 0 || ty < 0 || tx >= roomData.size.w || ty >= roomData.size.h) {
          return false;
        }
        const idx = ty * roomData.size.w + tx;
        if ((roomData.tiles.wall[idx] ?? 0) !== 0) {
          return false;
        }
        if ((roomData.tiles.floor[idx] ?? 1) === 6) {
          return false;
        }
        if (roomData.objects.some((o) => o.solid && o.x === tx && o.y === ty)) {
          return false;
        }
      }
      return true;
    }

    function drawNameplatePill(
      bg: Phaser.GameObjects.Graphics,
      width: number,
      height: number,
    ) {
      bg.clear();
      const padX = 8;
      const padY = 4;
      const w = Math.max(46, width + padX * 2);
      const h = height + padY * 2;
      const topY = -28 - h / 2;

      bg.fillStyle(0x1b2029, 0.92);
      bg.fillRoundedRect(-w / 2, topY, w, h, 9);
      bg.fillTriangle(-4, topY + h - 1, 4, topY + h - 1, 0, topY + h + 4);
    }

    interface KoiFish {
      x: number;
      y: number;
      baseX: number;
      baseY: number;
      phase: number;
      speed: number;
      color: number;
      radiusX: number;
      radiusY: number;
    }

    class OfficeScene extends Phaser.Scene {
      private keys!: {
        w: Phaser.Input.Keyboard.Key;
        a: Phaser.Input.Keyboard.Key;
        s: Phaser.Input.Keyboard.Key;
        d: Phaser.Input.Keyboard.Key;
        e: Phaser.Input.Keyboard.Key;
        up: Phaser.Input.Keyboard.Key;
        down: Phaser.Input.Keyboard.Key;
        left: Phaser.Input.Keyboard.Key;
        right: Phaser.Input.Keyboard.Key;
      };
      private lastEmitAt = 0;
      private interactPrompt!: Phaser.GameObjects.Container;
      private interactPromptText!: Phaser.GameObjects.Text;
      private objectHighlight!: Phaser.GameObjects.Graphics;
      private waterOverlay!: Phaser.GameObjects.Graphics;
      private waterTiles: Array<{ x: number; y: number }> = [];
      private fishes: KoiFish[] = [];
      private clickTarget: { x: number; y: number } | null = null;
      private clickMarker!: Phaser.GameObjects.Graphics;
      private walkTick = 0;
      private portalLockUntil = 0;

      create() {
        const worldW = roomData.size.w * TILE_SIZE;
        const worldH = roomData.size.h * TILE_SIZE;

        const mapTexKey = `office-map-${roomData.size.w}x${roomData.size.h}-${roomData.objects.length}`;
        if (this.textures.exists(mapTexKey)) {
          this.textures.remove(mapTexKey);
        }
        const mapTex = this.textures.createCanvas(mapTexKey, worldW, worldH);
        if (mapTex) {
          const ctx = mapTex.getContext();
          for (let y = 0; y < roomData.size.h; y++) {
            for (let x = 0; x < roomData.size.w; x++) {
              const idx = y * roomData.size.w + x;
              const floorId = roomData.tiles.floor[idx] ?? 1;
              if (floorId > 0) {
                drawFloorTile(ctx, floorId, x, y);
              }
              if (floorId === 6) {
                this.waterTiles.push({ x, y });
              }
            }
          }

          for (let y = 0; y < roomData.size.h; y++) {
            for (let x = 0; x < roomData.size.w; x++) {
              const idx = y * roomData.size.w + x;
              const wallId = roomData.tiles.wall[idx] ?? 0;
              if (wallId > 0) {
                drawWallTile(ctx, wallId, x, y);
              }
            }
          }

          for (const obj of roomData.objects) {
            drawOfficeObject(ctx, obj.type, obj.x, obj.y);
          }

          mapTex.refresh();
          this.add.image(0, 0, mapTexKey).setOrigin(0, 0).setDepth(0);
        }

        // Lapisan animasi air kolam & ikan koi
        this.waterOverlay = this.add.graphics().setDepth(1);
        if (this.waterTiles.length > 0) {
          const fishColors = [0xf97316, 0xfacc15, 0xfb7185, 0xffffff];
          const sampleStep = Math.max(1, Math.floor(this.waterTiles.length / 4));
          for (let i = 0; i < 4; i++) {
            const tile = this.waterTiles[(i * sampleStep) % this.waterTiles.length];
            if (!tile) continue;
            const bx = tile.x * TILE_SIZE + TILE_SIZE / 2;
            const by = tile.y * TILE_SIZE + TILE_SIZE / 2;
            this.fishes.push({
              x: bx,
              y: by,
              baseX: bx,
              baseY: by,
              phase: i * 1.6,
              speed: 0.0014 + i * 0.0003,
              color: fishColors[i % fishColors.length] ?? 0xf97316,
              radiusX: 10,
              radiusY: 7,
            });
          }
        }

        // Label zona bergaya studio tropis
        const zoneLabels = [
          { x: 18, y: 5.3, text: "Tim Produk" },
          { x: 18, y: 13.3, text: "Ruang Santai" },
          { x: 29, y: 3.5, text: "Taman & Kolam Kerja" },
          { x: 29.5, y: 13.3, text: "Tim Kreatif" },
        ];
        for (const zl of zoneLabels) {
          if (zl.x < roomData.size.w && zl.y < roomData.size.h) {
            this.add
              .text(zl.x * TILE_SIZE, zl.y * TILE_SIZE, zl.text, {
                fontFamily: "system-ui, -apple-system, sans-serif",
                fontSize: "11px",
                fontStyle: "600",
                color: "#334155",
                backgroundColor: "rgba(255, 255, 255, 0.78)",
                padding: { x: 8, y: 3 },
              })
              .setOrigin(0.5)
              .setDepth(2);
          }
        }

        for (const obj of roomData.objects) {
          if (!INTERACTIVE_TYPES.has(obj.type)) continue;
          const ox = obj.x * TILE_SIZE + TILE_SIZE / 2;
          const oy = obj.y * TILE_SIZE - 8;
          this.add
            .text(ox, oy, getInteractiveLabel(obj.type), {
              fontFamily: "system-ui, -apple-system, sans-serif",
              fontSize: "10px",
              fontStyle: "600",
              color: "#ffffff",
              backgroundColor: "rgba(15, 23, 42, 0.8)",
              padding: { x: 5, y: 2 },
            })
            .setOrigin(0.5)
            .setDepth(3);
        }

        this.objectHighlight = this.add.graphics().setDepth(4);
        this.clickMarker = this.add.graphics().setDepth(4).setVisible(false);

        // Gambar portal antar ruangan dengan cincin ungu menyala + label
        if (roomData.portals.length > 0) {
          const pg = this.add.graphics().setDepth(3);
          for (const portal of roomData.portals) {
            const px = portal.x * TILE_SIZE + TILE_SIZE / 2;
            const py = portal.y * TILE_SIZE + TILE_SIZE / 2;
            pg.fillStyle(0x7c3aed, 0.35);
            pg.fillCircle(px, py, 16);
            pg.lineStyle(2, 0xa78bfa, 0.95);
            pg.strokeCircle(px, py, 12);
            pg.fillStyle(0xc4b5fd, 0.9);
            pg.fillCircle(px, py, 5);
            this.add
              .text(px, py - 20, "Portal Ruangan", {
                fontFamily: "system-ui, -apple-system, sans-serif",
                fontSize: "10px",
                fontStyle: "600",
                color: "#ede9fe",
                backgroundColor: "rgba(76, 29, 149, 0.85)",
                padding: { x: 5, y: 2 },
              })
              .setOrigin(0.5)
              .setDepth(4);
          }
        }

        this.cameras.main.setBounds(0, 0, worldW, worldH);
        this.cameras.main.setZoom(zoomRef.current);

        this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
          if (pointer.button !== 0 || isTextInputFocused()) return;
          const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
          if (isPixelWalkable(worldPt.x, worldPt.y)) {
            this.clickTarget = { x: worldPt.x, y: worldPt.y };
            this.clickMarker.clear();
            this.clickMarker.lineStyle(2, 0x10b981, 0.9);
            this.clickMarker.strokeCircle(worldPt.x, worldPt.y, 8);
            this.clickMarker.setVisible(true);
          }
        });

        this.input.on(
          "wheel",
          (
            _pointer: Phaser.Input.Pointer,
            _currentlyOver: Phaser.GameObjects.GameObject[],
            _deltaX: number,
            deltaY: number,
          ) => {
            const nextZoom = Phaser.Math.Clamp(
              this.cameras.main.zoom + (deltaY > 0 ? -0.1 : 0.1),
              0.75,
              2.0,
            );
            zoomRef.current = nextZoom;
            this.cameras.main.setZoom(nextZoom);
          },
        );

        const kb = this.input.keyboard;
        if (kb) {
          this.keys = {
            w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W, false),
            a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A, false),
            s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S, false),
            d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D, false),
            e: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E, false),
            up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP, false),
            down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN, false),
            left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT, false),
            right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT, false),
          };
        }

        const promptBg = this.add.graphics();
        promptBg.fillStyle(0x111827, 0.92);
        promptBg.fillRoundedRect(-78, -12, 156, 24, 12);
        this.interactPromptText = this.add
          .text(0, 0, "Tekan E · Interaksi", {
            fontFamily: "system-ui, -apple-system, sans-serif",
            fontSize: "11px",
            fontStyle: "600",
            color: "#fbbf24",
          })
          .setOrigin(0.5);
        this.interactPrompt = this.add
          .container(0, 0, [promptBg, this.interactPromptText])
          .setDepth(60)
          .setVisible(false);
      }

      spawnEmoteBubble(userId: string, emote: EmoteKey) {
        const vis = visuals.get(userId);
        if (!vis) return;
        const icon = EMOTE_ICON[emote] ?? "👋";
        const bubble = this.add
          .text(vis.container.x, vis.container.y - 46, icon, {
            fontSize: "20px",
            backgroundColor: "rgba(15, 23, 42, 0.85)",
            padding: { x: 6, y: 3 },
          })
          .setOrigin(0.5)
          .setDepth(80);

        this.tweens.add({
          targets: bubble,
          y: vis.container.y - 84,
          alpha: 0,
          duration: 1800,
          ease: "Cubic.easeOut",
          onComplete: () => bubble.destroy(),
        });
      }

      update(time: number, delta: number) {
        if (Math.abs(this.cameras.main.zoom - zoomRef.current) > 0.01) {
          this.cameras.main.setZoom(zoomRef.current);
        }

        // Animasi riak air & ikan berenang di kolam
        this.waterOverlay.clear();
        if (this.waterTiles.length > 0) {
          const shimmerOffset = Math.sin(time * 0.003) * 3;
          this.waterOverlay.fillStyle(0xffffff, 0.24);
          for (let i = 0; i < this.waterTiles.length; i += 2) {
            const wt = this.waterTiles[i];
            if (!wt) continue;
            this.waterOverlay.fillRect(
              wt.x * TILE_SIZE + 8 + shimmerOffset,
              wt.y * TILE_SIZE + 14,
              10,
              2,
            );
          }
          for (const fish of this.fishes) {
            const angle = time * fish.speed + fish.phase;
            fish.x = fish.baseX + Math.cos(angle) * fish.radiusX;
            fish.y = fish.baseY + Math.sin(angle * 1.3) * fish.radiusY;
            this.waterOverlay.fillStyle(fish.color, 0.92);
            this.waterOverlay.fillEllipse(fish.x, fish.y, 7, 4);
            this.waterOverlay.fillStyle(0xffffff, 0.7);
            this.waterOverlay.fillRect(fish.x - 1, fish.y - 1, 2, 2);
          }
        }

        // Proses antrean emote
        while (emoteQueueRef.current.length > 0) {
          const ev = emoteQueueRef.current.shift();
          if (ev) this.spawnEmoteBubble(ev.userId, ev.emote);
        }

        const snapshotMap = new Map<string, PlayerSnapshot>();
        for (const p of playersRef.current) {
          snapshotMap.set(p.userId, p);
        }

        for (const [uid, vis] of visuals.entries()) {
          if (!snapshotMap.has(uid)) {
            vis.container.destroy();
            visuals.delete(uid);
          }
        }

        for (const p of playersRef.current) {
          let vis = visuals.get(p.userId);
          const px = p.x * TILE_SIZE + TILE_SIZE / 2;
          const py = p.y * TILE_SIZE + TILE_SIZE / 2;
          const isSelf = p.userId === selfUserId;
          const indicator = getStatusIndicator(p.status);
          const displayText = `${indicator.symbol} ${isSelf ? "Kamu" : p.displayName}`;

          if (!vis) {
            const texKey = ensureAvatarTexture(this, p.avatar, p.direction, 0);
            const sprite = this.add.image(0, 0, texKey);
            const pillBg = this.add.graphics();
            const label = this.add
              .text(0, -28, displayText, {
                fontFamily: "system-ui, -apple-system, sans-serif",
                fontSize: "11px",
                fontStyle: "600",
                color: "#f8fafc",
              })
              .setOrigin(0.5);
            drawNameplatePill(pillBg, label.width, label.height);

            const children: Phaser.GameObjects.GameObject[] = [];
            let halo: Phaser.GameObjects.Graphics | undefined;
            if (isSelf) {
              halo = this.add.graphics();
              halo.lineStyle(2, 0x10b981, 0.85);
              halo.strokeEllipse(0, 13, 24, 10);
              halo.fillStyle(0xffffff, 0.25);
              halo.fillEllipse(0, 13, 22, 8);
              children.push(halo);
            }
            children.push(sprite, pillBg, label);

            const container = this.add.container(
              isSelf ? selfPos.x : px,
              isSelf ? selfPos.y : py,
              children,
            );
            container.setDepth(10);
            vis = {
              container,
              sprite,
              halo,
              pillBg,
              label,
              targetX: px,
              targetY: py,
              direction: p.direction,
              status: p.status,
              displayName: p.displayName,
              avatar: p.avatar,
            };
            visuals.set(p.userId, vis);
            if (isSelf) {
              this.cameras.main.startFollow(container, true, 0.14, 0.14);
            }
          } else {
            vis.targetX = px;
            vis.targetY = py;
            vis.direction = p.direction;
            vis.status = p.status;
            vis.avatar = p.avatar;
            if (vis.label.text !== displayText) {
              vis.label.setText(displayText);
              drawNameplatePill(vis.pillBg, vis.label.width, vis.label.height);
            }
          }
        }

        const selfVis = visuals.get(selfUserId);
        if (selfVis && this.keys && !isTextInputFocused()) {
          let vx = 0;
          let vy = 0;
          if (this.keys.a.isDown || this.keys.left.isDown) vx -= 1;
          if (this.keys.d.isDown || this.keys.right.isDown) vx += 1;
          if (this.keys.w.isDown || this.keys.up.isDown) vy -= 1;
          if (this.keys.s.isDown || this.keys.down.isDown) vy += 1;

          if (vx !== 0 || vy !== 0) {
            this.clickTarget = null;
            this.clickMarker.setVisible(false);
          } else if (this.clickTarget) {
            const dx = this.clickTarget.x - selfPos.x;
            const dy = this.clickTarget.y - selfPos.y;
            if (Math.hypot(dx, dy) < 6) {
              this.clickTarget = null;
              this.clickMarker.setVisible(false);
            } else {
              vx = dx;
              vy = dy;
            }
          }

          const isMoving = vx !== 0 || vy !== 0;
          if (isMoving) {
            const len = Math.hypot(vx, vy);
            const speedPx = 5.2 * TILE_SIZE;
            const step = (speedPx * delta) / 1000;
            const nextX = selfPos.x + (vx / len) * step;
            const nextY = selfPos.y + (vy / len) * step;

            let moved = false;
            if (isPixelWalkable(nextX, selfPos.y)) {
              selfPos.x = nextX;
              moved = true;
            }
            if (isPixelWalkable(selfPos.x, nextY)) {
              selfPos.y = nextY;
              moved = true;
            }
            if (!moved && this.clickTarget) {
              this.clickTarget = null;
              this.clickMarker.setVisible(false);
            }

            if (Math.abs(vx) >= Math.abs(vy)) {
              selfPos.direction = vx < 0 ? "left" : "right";
            } else {
              selfPos.direction = vy < 0 ? "up" : "down";
            }

            this.walkTick = (this.walkTick + 1) % 24;
            const frame = this.walkTick < 8 ? 1 : this.walkTick < 16 ? 2 : 0;
            const texKey = ensureAvatarTexture(
              this,
              selfVis.avatar,
              selfPos.direction,
              frame,
            );
            selfVis.sprite.setTexture(texKey);
            selfVis.sprite.setScale(1, 1);

            const now = performance.now();
            if (now - this.lastEmitAt >= 66) {
              this.lastEmitAt = now;
              callbacksRef.current.onMove(
                (selfPos.x - TILE_SIZE / 2) / TILE_SIZE,
                (selfPos.y - TILE_SIZE / 2) / TILE_SIZE,
                selfPos.direction,
              );
            }
          } else {
            const texKey = ensureAvatarTexture(
              this,
              selfVis.avatar,
              selfPos.direction,
              0,
            );
            selfVis.sprite.setTexture(texKey);
            // Animasi bernapas halus saat idle
            const breath = 1 + Math.sin(time * 0.004) * 0.025;
            selfVis.sprite.setScale(1, breath);
          }

          // Cek apakah sedang duduk di kursi / beanbag
          const tileX = (selfPos.x - TILE_SIZE / 2) / TILE_SIZE;
          const tileY = (selfPos.y - TILE_SIZE / 2) / TILE_SIZE;
          const isSeated =
            !isMoving &&
            roomData.objects.some(
              (o) =>
                SEAT_TYPES.has(o.type) &&
                Math.hypot(o.x - tileX, o.y - tileY) <= 0.55,
            );
          selfVis.sprite.setY(isSeated ? 3 : 0);

          selfVis.container.setPosition(selfPos.x, selfPos.y);
          selfVis.container.setDepth(10 + Math.floor(selfPos.y / 8));

          // Highlight emas berdenyut pada objek interaktif terdekat
          this.objectHighlight.clear();
          const nearbyObj = roomData.objects.find(
            (o) =>
              INTERACTIVE_TYPES.has(o.type) &&
              Math.hypot(o.x - tileX, o.y - tileY) <= 1.8,
          );
          if (nearbyObj) {
            const pulseAlpha = 0.55 + Math.sin(time * 0.008) * 0.35;
            this.objectHighlight.lineStyle(3, 0xfbbf24, pulseAlpha);
            this.objectHighlight.strokeRoundedRect(
              nearbyObj.x * TILE_SIZE - 2,
              nearbyObj.y * TILE_SIZE - 2,
              TILE_SIZE + 4,
              TILE_SIZE + 4,
              6,
            );
            this.interactPromptText.setText(
              `Tekan E · ${getInteractiveLabel(nearbyObj.type)}`,
            );
            this.interactPrompt
              .setPosition(selfPos.x, selfPos.y + 30)
              .setVisible(true);
            if (Phaser.Input.Keyboard.JustDown(this.keys.e)) {
              callbacksRef.current.onInteract(nearbyObj.type);
            }
          } else {
            this.interactPrompt.setVisible(false);
          }

          const now = performance.now();
          if (now > this.portalLockUntil) {
            const portal = roomData.portals.find(
              (pt) => Math.hypot(pt.x - tileX, pt.y - tileY) <= 0.6,
            );
            if (portal) {
              this.portalLockUntil = now + 1500;
              callbacksRef.current.onPortalEnter(portal.toRoomId);
            }
          }
        }

        for (const [uid, vis] of visuals.entries()) {
          if (uid === selfUserId) continue;
          const nx = Phaser.Math.Linear(vis.container.x, vis.targetX, 0.25);
          const ny = Phaser.Math.Linear(vis.container.y, vis.targetY, 0.25);
          vis.container.setPosition(nx, ny);
          vis.container.setDepth(10 + Math.floor(ny / 8));
          const texKey = ensureAvatarTexture(
            this,
            vis.avatar,
            vis.direction,
            0,
          );
          vis.sprite.setTexture(texKey);
        }
      }
    }

    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: mount,
      width: mount.clientWidth || 1280,
      height: mount.clientHeight || 720,
      backgroundColor: "#d8f2db",
      pixelArt: true,
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [OfficeScene],
    });

    return () => {
      visuals.clear();
      if (game) {
        game.destroy(true);
        game = null;
      }
    };
  }, [roomData, selfUserId]);

  return <div ref={containerRef} className="h-full w-full" />;
}
