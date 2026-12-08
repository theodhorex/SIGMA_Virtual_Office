import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@virtual-office/db";
import { getCurrentUser } from "@/lib/auth";
import { CreateMeetingButton } from "./create-meeting-button";

export default async function MeetingsListPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const meetings = await prisma.meeting.findMany({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      host: { select: { displayName: true } },
      _count: {
        select: {
          participants: { where: { leftAt: null, lobbyStatus: "ADMITTED" } },
        },
      },
    },
  });

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold">Rapat Daring</h1>
          <p className="text-sm text-slate-400">
            Buat ruang rapat baru atau bergabung ke rapat yang sedang berlangsung.
          </p>
        </div>
        <div className="flex gap-2">
          <CreateMeetingButton />
          <Link
            href="/office"
            className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
          >
            Kantor Virtual
          </Link>
        </div>
      </div>

      {meetings.length === 0 ? (
        <div className="mt-8 rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
          Belum ada rapat aktif saat ini. Klik <strong>Buat Rapat Baru</strong> untuk memulai.
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {meetings.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4"
            >
              <div>
                <p className="font-semibold text-white">Kode Rapat: {m.code}</p>
                <p className="text-xs text-slate-400">
                  Host: {m.host.displayName} · Peserta aktif: {m._count.participants}
                </p>
              </div>
              <Link
                href={`/meet/${m.code}`}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Gabung Rapat
              </Link>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
