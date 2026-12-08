"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AudioLines, Pause, Play } from "lucide-react";
import { TILE_SIZE } from "@virtual-office/shared";
import { RoomMapPreview } from "@/components/room-map-preview";
import { drawLayeredAvatarFrame } from "@/lib/avatar-sprites";
import { STUDIO_TEMPLATES } from "@/lib/studio-templates";
import {
  officePreviewCamera,
  officePreviewPoses,
  officePreviewSubtitle,
} from "./office-preview-scene";
import styles from "./login.module.css";

const preview = STUDIO_TEMPLATES.find((template) => template.id === "fokus-privat");
const width = 660;
const height = 450;
const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(onChange: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function prefersReducedMotion() {
  return window.matchMedia(motionQuery).matches;
}

export function LoginOfficePreview() {
  const reducedMotion = useSyncExternalStore(subscribeToMotion, prefersReducedMotion, () => true);
  const [playOverride, setPlayOverride] = useState<boolean | null>(null);
  const playing = playOverride ?? !reducedMotion;
  const [subtitle, setSubtitle] = useState(() => officePreviewSubtitle(0));
  const currentSubtitle = useRef(subtitle);
  const overlay = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const time = useRef(0);

  useEffect(() => {
    const canvas = overlay.current;
    const cameraLayer = stage.current;
    const ctx = canvas?.getContext("2d");
    if (!preview || !canvas || !ctx || !cameraLayer) return;

    const mapWidth = preview.data.size.w * TILE_SIZE;
    const mapHeight = preview.data.size.h * TILE_SIZE;
    const scale = Math.min(canvas.width / mapWidth, canvas.height / mapHeight);
    const offsetX = Math.round((canvas.width - mapWidth * scale) / 2);
    const offsetY = Math.round((canvas.height - mapHeight * scale) / 2);
    const avatarScale = 1.12;

    function draw(seconds: number) {
      if (!canvas || !ctx || !cameraLayer) return;
      const nextSubtitle = officePreviewSubtitle(seconds);
      if (nextSubtitle !== currentSubtitle.current) {
        currentSubtitle.current = nextSubtitle;
        setSubtitle(nextSubtitle);
      }

      const camera = officePreviewCamera(seconds);
      cameraLayer.style.transform = `translate3d(${camera.x * 100}%, ${camera.y * 100}%, 0) scale(${camera.zoom})`;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      const poses = officePreviewPoses(seconds);
      for (const pose of poses) {
        const x = (pose.x + 0.5) * TILE_SIZE;
        const y = (pose.y + 1) * TILE_SIZE;
        ctx.save();
        ctx.translate(x - 16 * avatarScale, y - 32 * avatarScale);
        ctx.scale(avatarScale, avatarScale);
        drawLayeredAvatarFrame(ctx, pose.avatar, pose.direction, pose.frame, 0, 0, pose.seated);
        ctx.restore();
      }
      // Pantulan kecil di permukaan kolam, satu lapisan dengan para avatar.
      for (let ripple = 0; ripple < 3; ripple++) {
        const phase = (seconds * 0.7 + ripple / 3) % 1;
        ctx.fillStyle = `rgba(235, 255, 247, ${Math.sin(phase * Math.PI) * 0.65})`;
        ctx.fillRect(11 * TILE_SIZE + ripple * 12, 14 * TILE_SIZE + 9 + ripple * 7, 6 + phase * 9, 2);
      }
      ctx.restore();
    }

    draw(time.current);
    if (!playing) return;

    let request = 0;
    let previous: number | undefined;

    function tick(now: number) {
      if (previous === undefined) previous = now;
      const elapsed = now - previous;
      if (elapsed >= 1000 / 30) {
        time.current += Math.min(elapsed, 50) / 1000;
        draw(time.current);
        previous = now;
      }
      request = requestAnimationFrame(tick);
    }

    function stop() {
      cancelAnimationFrame(request);
      request = 0;
      previous = undefined;
    }

    let visible = false;
    function updatePlayback() {
      if (visible && !document.hidden) {
        if (!request) request = requestAnimationFrame(tick);
      } else {
        stop();
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      updatePlayback();
    });
    observer.observe(cameraLayer.parentElement ?? cameraLayer);
    document.addEventListener("visibilitychange", updatePlayback);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", updatePlayback);
      stop();
    };
  }, [playing]);

  if (!preview) return null;

  return (
    <section className={styles.preview} aria-labelledby="office-preview-title">
      <div className={styles.previewContent}>
        <header className={styles.previewIntro}>
          <h2 id="office-preview-title">Keliling kantor virtual</h2>
          <p>Kenali ruang kerja, tempat istirahat, dan ruang rapat sebelum masuk.</p>
        </header>
        <figure>
          <div className={styles.previewMap}>
            <div id="office-preview-scene" className={styles.mapScene}>
              <div ref={stage} className={styles.cameraLayer}>
                <RoomMapPreview
                  data={preview.data}
                  width={width}
                  height={height}
                  label="Cuplikan kantor pixel art dengan taman koi, teras kopi, ruang rapat, dan bilik fokus"
                  className={styles.mapCanvas}
                />
                <canvas
                  ref={overlay}
                  width={width * 2}
                  height={height * 2}
                  className={styles.avatarCanvas}
                  aria-hidden="true"
                />
              </div>
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            <div className={styles.previewControls}>
              <button
                type="button"
                aria-controls="office-preview-scene"
                aria-label={playing ? "Jeda animasi" : "Putar animasi"}
                onClick={() => setPlayOverride(!playing)}
                className={styles.playback}
              >
                {playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
              </button>
            </div>
          </div>
          <figcaption className={styles.previewNote}>
            <AudioLines size={17} aria-hidden="true" />
            <span>Di kantor, dekati avatar rekan untuk mengobrol lewat audio jarak dekat.</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
