import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6 py-12">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Virtual Office</h1>
        <p className="mt-2 text-slate-300">
          Kantor virtual 2D multipemain. Fase 1 (Autentikasi dan Akun) sudah aktif.
        </p>
      </div>

      {user ? (
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6">
          <div className="space-y-1 text-sm">
            <p className="text-slate-400">Masuk sebagai</p>
            <p className="text-lg font-semibold text-white">{user.displayName}</p>
            <p className="text-slate-300">
              {user.email} · Peran: <span className="font-medium">{user.role}</span>
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/office"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Masuk ke Kantor Virtual
            </Link>

            {user.role === "ADMIN" ? (
              <Link
                href="/admin/users"
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
              >
                Kelola Pengguna
              </Link>
            ) : null}

            <LogoutButton />
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <p className="text-sm text-slate-300">
            Silakan masuk menggunakan akun kantor yang sudah diundang oleh Admin.
          </p>
          <Link
            href="/login"
            className="mt-4 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            Masuk ke Akun
          </Link>
        </div>
      )}
    </main>
  );
}
