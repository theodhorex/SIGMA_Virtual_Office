import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Armchair,
  ArrowRight,
  Building2,
  Calendar,
  DoorOpen,
  Hammer,
  Sparkles,
  UserCheck,
  Video,
} from "lucide-react";
import { prisma } from "@virtual-office/db";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";

async function getHomeContext(userId?: string) {
  try {
    const [rooms, activeEvent, claimedDesk] = await Promise.all([
      prisma.room.findMany({
        orderBy: [{ isLobby: "desc" }, { createdAt: "asc" }],
        take: 6,
        select: { id: true, slug: true, name: true, isLobby: true },
      }),
      prisma.spaceEvent.findFirst({
        where: { isActive: true },
        orderBy: { startsAt: "asc" },
        select: { title: true, slug: true, startsAt: true },
      }),
      userId
        ? prisma.deskAssignment.findFirst({
            where: { userId },
            select: { deskId: true },
          })
        : Promise.resolve(null),
    ]);

    return { rooms, activeEvent, claimedDesk };
  } catch {
    return { rooms: [], activeEvent: null, claimedDesk: null };
  }
}

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { rooms, activeEvent, claimedDesk } = await getHomeContext(user.id);
  const canEditStudio = user.role === "ADMIN" || user.role === "MAPMAKER";
  const isAdmin = user.role === "ADMIN";
  const initial = user.displayName.trim().charAt(0).toUpperCase() || "U";

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#20262E] antialiased">
      {/* Header Atas (Clean Light Space Launcher) */}
      <header className="border-b border-[#E7E9ED] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F56DF] text-white shadow-xs">
              <Building2 className="h-5 w-5" strokeWidth={1.85} />
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight text-[#20262E]">
                Virtual Office
              </span>
              <span className="block text-[11px] text-[#747D89]">
                Peluncur Ruang Kerja
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2.5 rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] px-3 py-1.5 sm:flex">
              <div className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-[#4F56DF]/12 text-xs font-bold text-[#4F56DF]">
                {initial}
                <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#F7F8FA] bg-[#20A46B]" />
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-[#20262E]">{user.displayName}</p>
                <p className="text-[10px] text-[#747D89]">{user.role}</p>
              </div>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>

      {/* Konten Utama Space Launcher */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-8 lg:py-12">
        <div className="grid items-start gap-7 lg:grid-cols-12">
          {/* Kolom Kiri (7 kolom): Kartu Space Utama + Daftar Ruangan */}
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-2xl border border-[#E7E9ED] bg-white p-6 shadow-sm">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#20A46B]/10 px-2.5 py-1 text-[11px] font-semibold text-[#20A46B]">
                  <span className="h-2 w-2 rounded-full bg-[#20A46B]" />
                  Kantor Siap Dimasuki
                </span>
                <h1 className="text-balance text-2xl font-bold tracking-tight text-[#20262E] sm:text-3xl">
                  Selamat datang, {user.displayName}
                </h1>
                <p className="max-w-prose text-pretty text-sm leading-relaxed text-[#747D89]">
                  Masuk ke ruang kantor virtual 2D untuk berinteraksi berdasarkan jarak,
                  mengadakan rapat spontan, atau bekerja dari meja pribadi Anda.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/office"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#4F56DF] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-[background-color,transform] duration-150 hover:bg-[#4148C6] active:scale-[0.98]"
                >
                  <DoorOpen className="h-4 w-4" strokeWidth={1.85} />
                  <span>Masuk ke Kantor Virtual</span>
                </Link>

                <Link
                  href="/meetings"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E7E9ED] bg-white px-4 py-2.5 text-sm font-medium text-[#20262E] transition-colors duration-150 hover:bg-[#F1F3F5]"
                >
                  <Video className="h-4 w-4 text-[#4F56DF]" strokeWidth={1.75} />
                  <span>Rapat Daring</span>
                </Link>

                <Link
                  href="/events"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E7E9ED] bg-white px-4 py-2.5 text-sm font-medium text-[#20262E] transition-colors duration-150 hover:bg-[#F1F3F5]"
                >
                  <Calendar className="h-4 w-4 text-amber-500" strokeWidth={1.75} />
                  <span>Acara &amp; Agenda</span>
                </Link>
              </div>
            </section>

            {/* Daftar Ruangan Aktif */}
            {rooms.length > 0 ? (
              <section
                aria-labelledby="daftar-ruangan-heading"
                className="rounded-2xl border border-[#E7E9ED] bg-white p-5 shadow-sm"
              >
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 id="daftar-ruangan-heading" className="text-sm font-semibold text-[#20262E]">
                    Pilih Ruangan Tujuan
                  </h2>
                  <span className="text-xs text-[#747D89] tabular-nums">
                    {rooms.length} ruangan tersedia
                  </span>
                </div>

                <ul className="grid gap-2.5 sm:grid-cols-2">
                  {rooms.map((room) => (
                    <li key={room.id}>
                      <Link
                        href={`/office?room=${encodeURIComponent(room.slug)}`}
                        className="group flex min-h-[56px] items-center justify-between rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] px-4 py-3 transition-colors duration-150 hover:border-[#4F56DF]/40 hover:bg-[#F1F3F5]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                room.isLobby ? "bg-[#20A46B]" : "bg-[#4F56DF]"
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate text-sm font-semibold text-[#20262E]">
                              {room.name}
                            </span>
                          </div>
                          <p className="mt-0.5 pl-4 text-[11px] text-[#747D89]">
                            {room.isLobby ? "Lobi Utama Kantor" : "Ruang Kolaborasi"}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#9AA2AC] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#4F56DF]" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          {/* Kolom Kanan (5 kolom): Pratinjau Peta + Meja, Acara & Utilitas Peran */}
          <div className="space-y-4 lg:col-span-5">
            <figure className="overflow-hidden rounded-2xl border border-[#E7E9ED] bg-white p-4 shadow-sm">
              <svg
                viewBox="0 0 384 230"
                className="block w-full rounded-xl border border-[#E7E9ED] bg-[#151828]"
                shapeRendering="crispEdges"
                role="img"
                aria-label="Ilustrasi peta kantor virtual 2D dengan ruang rapat, meja kerja, dan lounge"
              >
                <rect width="384" height="230" fill="#2B241D" />
                <g fill="#332A22">
                  <rect x="0" y="32" width="384" height="2" />
                  <rect x="0" y="64" width="384" height="2" />
                  <rect x="0" y="96" width="384" height="2" />
                  <rect x="0" y="128" width="384" height="2" />
                  <rect x="0" y="160" width="384" height="2" />
                  <rect x="0" y="192" width="384" height="2" />
                </g>
                <rect x="0" y="0" width="384" height="24" fill="#1b1f33" />
                <rect x="0" y="24" width="384" height="4" fill="#313959" />
                <rect x="20" y="40" width="144" height="96" fill="#1E293B" />
                <rect x="24" y="44" width="136" height="88" fill="#243247" />
                <rect x="54" y="70" width="76" height="36" fill="#7C5338" />
                <rect x="54" y="70" width="76" height="5" fill="#9A6B4C" />
                <rect x="66" y="58" width="16" height="8" fill="#5865F2" />
                <rect x="102" y="58" width="16" height="8" fill="#5865F2" />
                <rect x="66" y="110" width="16" height="8" fill="#5865F2" />
                <rect x="102" y="110" width="16" height="8" fill="#5865F2" />
                <rect x="196" y="46" width="52" height="24" fill="#8B6347" />
                <rect x="212" y="38" width="20" height="12" fill="#0F172A" />
                <rect x="214" y="40" width="16" height="8" fill="#38BDF8" />
                <rect x="276" y="46" width="52" height="24" fill="#8B6347" />
                <rect x="292" y="38" width="20" height="12" fill="#0F172A" />
                <rect x="294" y="40" width="16" height="8" fill="#10B981" />
                <rect x="204" y="140" width="144" height="72" fill="#1F2D27" />
                <rect x="208" y="144" width="136" height="64" fill="#253830" />
                <rect x="224" y="164" width="64" height="22" fill="#D97706" />
                <rect x="224" y="160" width="64" height="5" fill="#F59E0B" />
                <rect x="304" y="168" width="28" height="18" fill="#7C5338" />
                <rect x="348" y="38" width="16" height="16" fill="#16A34A" />
                <rect x="350" y="54" width="12" height="10" fill="#9A5B3C" />
                <rect x="28" y="176" width="16" height="16" fill="#16A34A" />
                <rect x="30" y="192" width="12" height="10" fill="#9A5B3C" />
                <circle
                  cx="222"
                  cy="92"
                  r="32"
                  fill="#10B981"
                  fillOpacity="0.12"
                  stroke="#10B981"
                  strokeOpacity="0.55"
                  strokeDasharray="4 4"
                />
                <rect x="216" y="80" width="12" height="10" fill="#FDBA74" />
                <rect x="216" y="76" width="12" height="4" fill="#1E293B" />
                <rect x="214" y="90" width="16" height="12" fill="#10B981" />
                <rect x="242" y="84" width="12" height="10" fill="#FDE68A" />
                <rect x="242" y="80" width="12" height="4" fill="#78350F" />
                <rect x="240" y="94" width="16" height="12" fill="#5865F2" />
              </svg>

              <figcaption className="mt-3 flex items-center justify-between text-xs text-[#747D89]">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#4F56DF]" />
                  Audio jarak dekat (5 ubin)
                </span>
                <span className="font-semibold text-[#20A46B]">Siap Terhubung</span>
              </figcaption>
            </figure>

            {/* Ringkasan Meja & Acara */}
            <div className="divide-y divide-[#E7E9ED] overflow-hidden rounded-2xl border border-[#E7E9ED] bg-white text-sm shadow-sm">
              <div className="flex items-center justify-between px-4 py-3.5">
                <span className="flex items-center gap-2 text-[#747D89]">
                  <Armchair className="h-4 w-4 text-[#20A46B]" />
                  Meja Pribadi
                </span>
                <span className="font-semibold text-[#20262E]">
                  {claimedDesk ? `Meja ${claimedDesk.deskId}` : "Belum diklaim"}
                </span>
              </div>

              {activeEvent ? (
                <Link
                  href="/events"
                  className="flex items-center justify-between px-4 py-3.5 transition-colors duration-150 hover:bg-[#F7F8FA]"
                >
                  <span className="flex items-center gap-2 text-[#747D89]">
                    <Calendar className="h-4 w-4 text-amber-500" />
                    Acara Aktif
                  </span>
                  <span className="truncate pl-4 font-semibold text-[#20A46B]">
                    {activeEvent.title}
                  </span>
                </Link>
              ) : null}
            </div>

            {/* Utilitas Peran Khusus */}
            {canEditStudio || isAdmin ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {canEditStudio ? (
                  <Link
                    href="/studio"
                    className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#E7E9ED] bg-white px-4 py-2 text-xs font-semibold text-[#4F56DF] shadow-xs transition-colors duration-150 hover:bg-[#F1F3F5]"
                  >
                    <Hammer className="h-4 w-4" />
                    <span>Studio Ruangan</span>
                  </Link>
                ) : null}
                {isAdmin ? (
                  <Link
                    href="/admin/users"
                    className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#E7E9ED] bg-white px-4 py-2 text-xs font-semibold text-[#20A46B] shadow-xs transition-colors duration-150 hover:bg-[#F1F3F5]"
                  >
                    <UserCheck className="h-4 w-4" />
                    <span>Kelola Pengguna</span>
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </main>

      {/* Footer Ringkas */}
      <footer className="border-t border-[#E7E9ED] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-xs text-[#747D89]">
          <p>
            Pintasan peta:{" "}
            <kbd className="rounded border border-[#E7E9ED] bg-[#F7F8FA] px-1.5 py-0.5 text-[#20262E]">
              WASD
            </kbd>{" "}
            gerak,{" "}
            <kbd className="rounded border border-[#E7E9ED] bg-[#F7F8FA] px-1.5 py-0.5 text-[#20262E]">
              Ctrl/Cmd + K
            </kbd>{" "}
            cari cepat,{" "}
            <kbd className="rounded border border-[#E7E9ED] bg-[#F7F8FA] px-1.5 py-0.5 text-[#20262E]">
              X
            </kbd>{" "}
            interaksi objek.
          </p>
          <span>Virtual Office</span>
        </div>
      </footer>
    </div>
  );
}
