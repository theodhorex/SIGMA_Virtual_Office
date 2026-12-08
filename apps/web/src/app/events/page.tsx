import Link from "next/link";
import { prisma } from "@virtual-office/db";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const event = await prisma.spaceEvent.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });

  const agenda = (event?.agenda ?? []) as Array<{
    time: string;
    title: string;
    speaker: string;
    roomSlug?: string;
  }>;

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-slate-100">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-indigo-600/25 px-3 py-1 text-xs font-semibold text-indigo-300">
            Conference Space 1.0
          </span>
          <Link
            href="/office"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Masuk ke Space →
          </Link>
        </div>

        <section className="rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            {event?.title ?? "Acara Virtual Office"}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            {event?.description ??
              "Bergabunglah bersama tim di ruang virtual interaktif dengan podium Spotlight, area privat, dan papan informasi."}
          </p>
          {event?.announcement && (
            <div className="mt-5 rounded-2xl border border-amber-500/30 bg-amber-950/30 p-4 text-xs text-amber-200">
              📌 <strong>Information Board:</strong> {event.announcement}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-slate-800 bg-slate-900 p-8">
          <h2 className="text-lg font-bold text-white">Kalender Sesi</h2>
          <div className="mt-4 space-y-3">
            {agenda.length === 0 ? (
              <p className="text-sm text-slate-400">Belum ada agenda sesi terdaftar.</p>
            ) : (
              agenda.map((item, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4"
                >
                  <div>
                    <div className="text-xs font-bold text-emerald-400">{item.time}</div>
                    <div className="text-sm font-semibold text-white">{item.title}</div>
                    <div className="text-xs text-slate-400">Pembicara: {item.speaker}</div>
                  </div>
                  <Link
                    href="/office"
                    className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                  >
                    Menuju Lokasi
                  </Link>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
