import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-bold">Halaman Tidak Ditemukan</h1>
      <p className="text-sm text-slate-400">
        Tautan yang Anda buka tidak tersedia di Virtual Office.
      </p>
      <Link
        href="/"
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
      >
        Kembali ke Beranda
      </Link>
    </main>
  );
}
