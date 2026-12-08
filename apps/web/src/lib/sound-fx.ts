"use client";

import type { BackgroundMusicTrack } from "@virtual-office/shared";

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === "suspended") {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function playClapSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const bufferSize = Math.floor(ctx.sampleRate * 0.14);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.03));
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1400, now);
  filter.Q.setValueAtTime(1.2, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.45, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
}

export function playChimeSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freqs = [523.25, 659.25, 783.99];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, now + idx * 0.07);
    gain.gain.setValueAtTime(0.08, now + idx * 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.07);
    osc.stop(now + idx * 0.07 + 0.36);
  });
}

export function playConfettiSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(320, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.2);
}

export function playDoorSound(open: boolean): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(open ? 190 : 250, now);
  osc.frequency.exponentialRampToValueAtTime(open ? 290 : 120, now + 0.09);
  gain.gain.setValueAtTime(0.07, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

export function playSitSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(160, now);
  osc.frequency.exponentialRampToValueAtTime(85, now + 0.08);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);
}

let bgmTimer: ReturnType<typeof setInterval> | null = null;
let bgmGain: GainNode | null = null;

export function startBackgroundMusic(
  track: BackgroundMusicTrack,
  volume = 0.08,
): void {
  stopBackgroundMusic();
  if (track === "none") return;

  const ctx = getAudioContext();
  if (!ctx) return;

  bgmGain = ctx.createGain();
  bgmGain.gain.setValueAtTime(volume, ctx.currentTime);
  bgmGain.connect(ctx.destination);

  const progressions: Record<Exclude<BackgroundMusicTrack, "none">, number[][]> = {
    soft_ambience: [
      [261.63, 329.63, 392.0],
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 261.63],
      [196.0, 246.94, 293.66],
    ],
    lofi_chill: [
      [261.63, 311.13, 392.0, 466.16],
      [233.08, 293.66, 349.23, 440.0],
      [207.65, 261.63, 311.13, 392.0],
      [196.0, 246.94, 293.66, 392.0],
    ],
    simple_energy: [
      [329.63, 415.3, 493.88],
      [369.99, 440.0, 554.37],
      [293.66, 369.99, 440.0],
      [329.63, 415.3, 493.88],
    ],
  };

  const chords = progressions[track];
  let step = 0;
  const intervalMs = track === "simple_energy" ? 1100 : 2200;

  const playChord = () => {
    if (!ctx || !bgmGain) return;
    const chord = chords[step % chords.length] ?? chords[0] ?? [];
    step += 1;
    const now = ctx.currentTime;
    for (const freq of chord) {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = track === "simple_energy" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now);
      noteGain.gain.setValueAtTime(0.001, now);
      noteGain.gain.linearRampToValueAtTime(0.25, now + 0.15);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + intervalMs / 1000);
      osc.connect(noteGain);
      noteGain.connect(bgmGain);
      osc.start(now);
      osc.stop(now + intervalMs / 1000 + 0.05);
    }
  };

  playChord();
  bgmTimer = setInterval(playChord, intervalMs);
}

export function stopBackgroundMusic(): void {
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
  if (bgmGain) {
    try {
      bgmGain.disconnect();
    } catch {
      // ignore
    }
    bgmGain = null;
  }
}
