import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AdminPanelClient } from "./admin-panel-client";

export default async function AdminUsersPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  if (user.role !== "ADMIN") {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 p-6">
          <h1 className="text-xl font-bold text-rose-100">Akses Ditolak</h1>
          <p className="mt-2 text-sm text-rose-200">
            Halaman pengelolaan pengguna hanya dapat diakses oleh Admin.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block text-sm font-medium text-emerald-400 hover:underline"
          >
            Kembali ke beranda
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Panel Admin Virtual Office</h1>
          <p className="text-sm text-slate-400">
            Kelola pengguna, misi & persetujuan, bank soal kuis, serta koreksi koin.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/office"
            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            Kantor Virtual
          </Link>
          <Link
            href="/"
            className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
          >
            Beranda
          </Link>
        </div>
      </div>
      <AdminPanelClient />
    </main>
  );
}
