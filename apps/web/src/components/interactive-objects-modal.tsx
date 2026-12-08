"use client";

import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";

export type InteractiveObjectKind =
  | "whiteboard"
  | "board_game"
  | "info_board"
  | "custom_embed";

interface InteractiveObjectsModalProps {
  kind: InteractiveObjectKind;
  socket: Socket | null;
  selfRole: string;
  initialCustomUrl?: string;
  onClose: () => void;
}

const CODENAMES_WORDS = [
  "KANTOR", "KOPI", "SATELIT", "PIKSEL", "JEMBATAN",
  "ROKET", "KOMPAS", "KODE", "LAMPU", "MEJA",
  "PULAU", "AWAN", "KUNCI", "PINTU", "LAYAR",
  "BINTANG", "POHON", "IKAN", "MUSIK", "PETA",
  "ROBOT", "BUKU", "JAM", "TINTA", "SUARA",
];

const GUESS_CHARACTERS = [
  { name: "Andi (Backend)", glasses: true, hat: false, coffee: true },
  { name: "Sinta (Design)", glasses: false, hat: true, coffee: true },
  { name: "Budi (Product)", glasses: true, hat: true, coffee: false },
  { name: "Rani (QA)", glasses: false, hat: false, coffee: false },
];

export function InteractiveObjectsModal({
  kind,
  socket,
  selfRole,
  initialCustomUrl,
  onClose,
}: InteractiveObjectsModalProps) {
  // Whiteboard state
  const wbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const [wbColor, setWbColor] = useState("#2563eb");
  const [wbEraser, setWbEraser] = useState(false);
  const [wbUrl, setWbUrl] = useState("");
  const [wbMode, setWbMode] = useState<"canvas" | "url">("canvas");

  // Board game state
  const [gameTab, setGameTab] = useState<
    "codenames" | "draw_battle" | "golf" | "guess_me" | "dominion"
  >("codenames");

  // Codenames
  const [spymaster, setSpymaster] = useState(false);
  const [revealed, setRevealed] = useState<boolean[]>(() => Array(25).fill(false));
  const [teams] = useState<string[]>(() =>
    CODENAMES_WORDS.map((_, i) =>
      i === 12 ? "assassin" : i < 8 ? "red" : i < 16 ? "blue" : "neutral",
    ).sort(() => Math.random() - 0.5),
  );

  // Draw Battle
  const dbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dbDrawingRef = useRef(false);
  const [dbWordIdx, setDbWordIdx] = useState(0);
  const dbWords = ["kucing", "roket", "kopi", "rumah", "sepeda"];
  const [dbGuess, setDbGuess] = useState("");
  const [dbStatus, setDbStatus] = useState<string | null>(null);

  // Golf
  const golfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [golfStrokes, setGolfStrokes] = useState(0);
  const [golfWon, setGolfWon] = useState(false);
  const golfBallRef = useRef({ x: 60, y: 120, vx: 0, vy: 0 });

  // Guess Me
  const [secretCharIdx, setSecretCharIdx] = useState(0);
  const [guessResult, setGuessResult] = useState<string | null>(null);

  // Dominion mini
  const [domCoins, setDomCoins] = useState(4);
  const [domVp, setDomVp] = useState(3);
  const [domDeck, setDomDeck] = useState<string[]>(["Tembaga", "Estate", "Pasar"]);

  // Info Board
  const [infoEvent, setInfoEvent] = useState<{
    title: string;
    description: string;
    announcement?: string | null;
    agenda: Array<{ time: string; title: string; speaker: string }>;
  } | null>(null);
  const [editAnnouncement, setEditAnnouncement] = useState("");

  // Custom Embed
  const [embedUrl, setEmbedUrl] = useState(
    initialCustomUrl ?? "https://en.wikipedia.org/wiki/Virtual_office",
  );

  // Whiteboard Socket Sync
  useEffect(() => {
    if (kind !== "whiteboard" || !socket) return;
    const onDraw = (p: {
      x0: number;
      y0: number;
      x1: number;
      y1: number;
      color: string;
      width: number;
    }) => {
      const ctx = wbCanvasRef.current?.getContext("2d");
      if (!ctx) return;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x0, p.y0);
      ctx.lineTo(p.x1, p.y1);
      ctx.stroke();
    };
    const onClear = () => {
      const c = wbCanvasRef.current;
      const ctx = c?.getContext("2d");
      if (c && ctx) ctx.clearRect(0, 0, c.width, c.height);
    };
    socket.on("whiteboard:draw", onDraw);
    socket.on("whiteboard:clear", onClear);
    return () => {
      socket.off("whiteboard:draw", onDraw);
      socket.off("whiteboard:clear", onClear);
    };
  }, [kind, socket]);

  // Info board fetch
  useEffect(() => {
    if (kind !== "info_board") return;
    void fetch("/api/events")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          d: {
            event?: {
              title: string;
              description: string;
              announcement?: string | null;
              agenda: Array<{ time: string; title: string; speaker: string }>;
            };
          } | null,
        ) => {
          if (d?.event) {
            setInfoEvent(d.event);
            setEditAnnouncement(d.event.announcement ?? "");
          }
        },
      );
  }, [kind]);

  // Mini Golf animation loop
  useEffect(() => {
    if (kind !== "board_game" || gameTab !== "golf") return;
    let raf = 0;
    const hole = { x: 420, y: 120, r: 12 };
    const step = () => {
      const c = golfCanvasRef.current;
      const ctx = c?.getContext("2d");
      if (c && ctx) {
        const b = golfBallRef.current;
        b.x += b.vx;
        b.y += b.vy;
        b.vx *= 0.96;
        b.vy *= 0.96;
        if (b.x < 12 || b.x > c.width - 12) b.vx *= -0.8;
        if (b.y < 12 || b.y > c.height - 12) b.vy *= -0.8;
        if (Math.hypot(b.x - hole.x, b.y - hole.y) < hole.r) {
          b.vx = 0;
          b.vy = 0;
          setGolfWon(true);
        }

        ctx.fillStyle = "#15803d";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = "#166534";
        ctx.fillRect(220, 40, 20, 100);
        if (b.x > 215 && b.x < 245 && b.y > 35 && b.y < 145) {
          b.vx *= -0.9;
        }
        ctx.beginPath();
        ctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
        ctx.fillStyle = "#0f172a";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [kind, gameTab]);

  const drawWbSegment = (x: number, y: number) => {
    const ctx = wbCanvasRef.current?.getContext("2d");
    if (!ctx || !lastPtRef.current) return;
    const color = wbEraser ? "#ffffff" : wbColor;
    const width = wbEraser ? 18 : 3;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    socket?.emit("whiteboard:draw", {
      x0: lastPtRef.current.x,
      y0: lastPtRef.current.y,
      x1: x,
      y1: y,
      color,
      width,
    });
    lastPtRef.current = { x, y };
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-sm font-bold text-white">
            {kind === "whiteboard" && "📝 Papan Tulis Bersama (Whiteboard)"}
            {kind === "board_game" && "🎲 Game Papan Tertanam"}
            {kind === "info_board" && "📢 Papan Informasi & Agenda Acara"}
            {kind === "custom_embed" && "🌐 Embed Kustom"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-3 py-1 text-xs text-slate-300 hover:text-white"
          >
            Tutup
          </button>
        </div>

        {kind === "whiteboard" && (
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setWbMode("canvas")}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  wbMode === "canvas" ? "bg-indigo-600 text-white" : "bg-slate-800"
                }`}
              >
                Kanvas Bersama
              </button>
              <button
                type="button"
                onClick={() => setWbMode("url")}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  wbMode === "url" ? "bg-indigo-600 text-white" : "bg-slate-800"
                }`}
              >
                URL Eraser / Eksternal
              </button>
              {wbMode === "canvas" && (
                <>
                  <input
                    type="color"
                    value={wbColor}
                    onChange={(e) => {
                      setWbColor(e.target.value);
                      setWbEraser(false);
                    }}
                    className="h-7 w-9 cursor-pointer rounded bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => setWbEraser((v) => !v)}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      wbEraser ? "bg-amber-600 text-white" : "bg-slate-800"
                    }`}
                  >
                    Penghapus (Eraser)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const c = wbCanvasRef.current;
                      c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
                      socket?.emit("whiteboard:clear");
                    }}
                    className="rounded-lg bg-rose-600/80 px-2.5 py-1 font-semibold text-white"
                  >
                    Bersihkan Semua
                  </button>
                </>
              )}
            </div>

            {wbMode === "canvas" ? (
              <canvas
                ref={wbCanvasRef}
                width={680}
                height={360}
                onPointerDown={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  drawingRef.current = true;
                  lastPtRef.current = {
                    x: ((e.clientX - rect.left) / rect.width) * 680,
                    y: ((e.clientY - rect.top) / rect.height) * 360,
                  };
                }}
                onPointerMove={(e) => {
                  if (!drawingRef.current) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  drawWbSegment(
                    ((e.clientX - rect.left) / rect.width) * 680,
                    ((e.clientY - rect.top) / rect.height) * 360,
                  );
                }}
                onPointerUp={() => {
                  drawingRef.current = false;
                  lastPtRef.current = null;
                }}
                className="w-full cursor-crosshair rounded-xl border border-slate-700 bg-white"
              />
            ) : (
              <div className="space-y-2">
                <input
                  value={wbUrl}
                  onChange={(e) => setWbUrl(e.target.value)}
                  placeholder="Tempel URL papan tulis Eraser.io atau lainnya..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
                {wbUrl ? (
                  <iframe
                    src={wbUrl}
                    title="Whiteboard Eksternal"
                    className="h-80 w-full rounded-xl border border-slate-700 bg-white"
                  />
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
                    Masukkan URL Eraser / Miro / Excalidraw di atas untuk menyematkan.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {kind === "board_game" && (
          <div className="mt-4 space-y-4 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["codenames", "Codenames"],
                  ["draw_battle", "Draw Battle"],
                  ["golf", "Golf"],
                  ["guess_me", "Guess Me"],
                  ["dominion", "Dominion"],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setGameTab(id)}
                  className={`rounded-xl px-3 py-1.5 font-semibold ${
                    gameTab === id
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {gameTab === "codenames" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span>Klik kartu untuk membuka timnya.</span>
                  <button
                    type="button"
                    onClick={() => setSpymaster((v) => !v)}
                    className="rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white"
                  >
                    {spymaster ? "Mode Operative" : "Mode Spymaster"}
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {CODENAMES_WORDS.map((word, idx) => {
                    const isRev = revealed[idx];
                    const team = teams[idx];
                    const showColor = isRev || spymaster;
                    const bg = !showColor
                      ? "bg-slate-800 text-slate-100"
                      : team === "red"
                        ? "bg-rose-600 text-white"
                        : team === "blue"
                          ? "bg-sky-600 text-white"
                          : team === "assassin"
                            ? "bg-slate-950 text-rose-400 ring-1 ring-rose-500"
                            : "bg-amber-200 text-slate-900";
                    return (
                      <button
                        key={word}
                        type="button"
                        onClick={() =>
                          setRevealed((prev) =>
                            prev.map((v, i) => (i === idx ? true : v)),
                          )
                        }
                        className={`rounded-xl py-3 text-[11px] font-bold transition ${bg}`}
                      >
                        {word}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {gameTab === "draw_battle" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span>
                    Kata rahasia untuk digambar:{" "}
                    <strong className="text-amber-300">{dbWords[dbWordIdx]}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const c = dbCanvasRef.current;
                      c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
                      setDbWordIdx((i) => (i + 1) % dbWords.length);
                      setDbStatus(null);
                    }}
                    className="rounded-lg bg-slate-800 px-2.5 py-1"
                  >
                    Kata Baru
                  </button>
                </div>
                <canvas
                  ref={dbCanvasRef}
                  width={560}
                  height={240}
                  onPointerDown={(e) => {
                    const ctx = e.currentTarget.getContext("2d");
                    const rect = e.currentTarget.getBoundingClientRect();
                    if (!ctx) return;
                    dbDrawingRef.current = true;
                    ctx.beginPath();
                    ctx.moveTo(
                      ((e.clientX - rect.left) / rect.width) * 560,
                      ((e.clientY - rect.top) / rect.height) * 240,
                    );
                  }}
                  onPointerMove={(e) => {
                    if (!dbDrawingRef.current) return;
                    const ctx = e.currentTarget.getContext("2d");
                    const rect = e.currentTarget.getBoundingClientRect();
                    if (!ctx) return;
                    ctx.lineWidth = 3;
                    ctx.strokeStyle = "#0f172a";
                    ctx.lineTo(
                      ((e.clientX - rect.left) / rect.width) * 560,
                      ((e.clientY - rect.top) / rect.height) * 240,
                    );
                    ctx.stroke();
                  }}
                  onPointerUp={() => {
                    dbDrawingRef.current = false;
                  }}
                  className="w-full cursor-crosshair rounded-xl bg-white"
                />
                <div className="flex gap-2">
                  <input
                    value={dbGuess}
                    onChange={(e) => setDbGuess(e.target.value)}
                    placeholder="Tebak gambar..."
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const ok =
                        dbGuess.trim().toLowerCase() === dbWords[dbWordIdx];
                      setDbStatus(ok ? "🎉 Tebakan benar!" : "Belum tepat, coba lagi!");
                    }}
                    className="rounded-xl bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                  >
                    Tebak
                  </button>
                </div>
                {dbStatus && <div className="text-emerald-300">{dbStatus}</div>}
              </div>
            )}

            {gameTab === "golf" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span>
                    Klik di lapangan untuk memukul bola ke lubang! Pukulan: {golfStrokes}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      golfBallRef.current = { x: 60, y: 120, vx: 0, vy: 0 };
                      setGolfStrokes(0);
                      setGolfWon(false);
                    }}
                    className="rounded-lg bg-slate-800 px-2.5 py-1"
                  >
                    Ulangi
                  </button>
                </div>
                <canvas
                  ref={golfCanvasRef}
                  width={500}
                  height={220}
                  onClick={(e) => {
                    if (golfWon) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const tx = ((e.clientX - rect.left) / rect.width) * 500;
                    const ty = ((e.clientY - rect.top) / rect.height) * 220;
                    const b = golfBallRef.current;
                    const dx = tx - b.x;
                    const dy = ty - b.y;
                    const dist = Math.max(1, Math.hypot(dx, dy));
                    const power = Math.min(12, dist / 14);
                    b.vx = (dx / dist) * power;
                    b.vy = (dy / dist) * power;
                    setGolfStrokes((s) => s + 1);
                  }}
                  className="w-full cursor-pointer rounded-xl border border-slate-700"
                />
                {golfWon && (
                  <div className="font-bold text-emerald-400">
                    ⛳ Masuk lubang dalam {golfStrokes} pukulan!
                  </div>
                )}
              </div>
            )}

            {gameTab === "guess_me" && (
              <div className="space-y-3">
                <p className="text-slate-300">
                  Tebak karakter rahasia dari petunjuk atribut berikut:
                </p>
                <div className="rounded-xl bg-slate-800 p-3 text-slate-200">
                  <div>• Berkacamata: {GUESS_CHARACTERS[secretCharIdx]?.glasses ? "Ya" : "Tidak"}</div>
                  <div>• Memakai topi: {GUESS_CHARACTERS[secretCharIdx]?.hat ? "Ya" : "Tidak"}</div>
                  <div>• Suka kopi: {GUESS_CHARACTERS[secretCharIdx]?.coffee ? "Ya" : "Tidak"}</div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {GUESS_CHARACTERS.map((c, idx) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => {
                        if (idx === secretCharIdx) {
                          setGuessResult(`🎉 Benar! Jawabannya ${c.name}.`);
                          setSecretCharIdx((secretCharIdx + 1) % GUESS_CHARACTERS.length);
                        } else {
                          setGuessResult(`❌ Bukan ${c.name}.`);
                        }
                      }}
                      className="rounded-xl bg-slate-800 py-2 font-semibold hover:bg-indigo-600"
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
                {guessResult && <div className="text-amber-300">{guessResult}</div>}
              </div>
            )}

            {gameTab === "dominion" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-slate-800 p-3">
                  <span>🪙 Koin: {domCoins}</span>
                  <span>👑 Poin Kemenangan: {domVp}</span>
                  <span>🃏 Kartu di Dek: {domDeck.length}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { name: "Desa (+Aksi)", cost: 3, vp: 0 },
                    { name: "Pasar (+Koin)", cost: 5, vp: 0 },
                    { name: "Provinsi (+6 VP)", cost: 8, vp: 6 },
                  ].map((card) => (
                    <button
                      key={card.name}
                      type="button"
                      disabled={domCoins < card.cost}
                      onClick={() => {
                        setDomCoins((c) => c - card.cost + 2);
                        setDomVp((v) => v + card.vp);
                        setDomDeck((d) => [...d, card.name]);
                      }}
                      className="rounded-xl border border-slate-700 bg-slate-950 p-3 text-left disabled:opacity-40 hover:border-amber-400"
                    >
                      <div className="font-bold text-white">{card.name}</div>
                      <div className="text-amber-300">Biaya: {card.cost} Koin</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {kind === "info_board" && (
          <div className="mt-4 space-y-4 text-xs">
            {infoEvent ? (
              <>
                <div className="rounded-xl border border-indigo-500/40 bg-indigo-950/30 p-4">
                  <div className="text-base font-bold text-white">{infoEvent.title}</div>
                  <p className="mt-1 text-slate-300">{infoEvent.description}</p>
                  {infoEvent.announcement && (
                    <div className="mt-3 rounded-lg bg-amber-500/20 px-3 py-2 text-amber-200">
                      📌 Pengumuman: {infoEvent.announcement}
                    </div>
                  )}
                </div>
                <div>
                  <div className="mb-2 font-semibold text-slate-300">Agenda Sesi</div>
                  <div className="space-y-1.5">
                    {infoEvent.agenda.map((a, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl bg-slate-800/70 px-3 py-2"
                      >
                        <div>
                          <span className="font-bold text-emerald-300">{a.time}</span> ·{" "}
                          <span className="text-white">{a.title}</span>
                        </div>
                        <span className="text-slate-400">{a.speaker}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {(selfRole === "ADMIN" || selfRole === "MODERATOR") && (
                  <div className="flex gap-2 border-t border-slate-800 pt-3">
                    <input
                      value={editAnnouncement}
                      onChange={(e) => setEditAnnouncement(e.target.value)}
                      placeholder="Perbarui pengumuman langsung..."
                      className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch("/api/events", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ announcement: editAnnouncement }),
                        });
                        if (res.ok) {
                          const d = (await res.json()) as { event: typeof infoEvent };
                          setInfoEvent(d.event);
                        }
                      }}
                      className="rounded-xl bg-indigo-600 px-3 py-2 font-semibold text-white"
                    >
                      Sematkan
                    </button>
                  </div>
                )}
              </>
            ) : (
              <p className="py-6 text-center text-slate-400">Memuat papan informasi...</p>
            )}
          </div>
        )}

        {kind === "custom_embed" && (
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex gap-2">
              <input
                value={embedUrl}
                onChange={(e) => setEmbedUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <iframe
              src={embedUrl}
              title="Embed Kustom"
              className="h-96 w-full rounded-xl border border-slate-700 bg-white"
            />
          </div>
        )}
      </div>
    </div>
  );
}
