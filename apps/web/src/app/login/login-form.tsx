"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Building2, Eye, EyeOff, KeyRound, Mail, Sparkles } from "lucide-react";

interface DemoAccount {
  label: string;
  roleLabel: string;
  email: string;
  password: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    label: "Admin Kantor",
    roleLabel: "Admin",
    email: "admin@virtualoffice.local",
    password: "Admin123!",
  },
  {
    label: "Budi Santoso",
    roleLabel: "User",
    email: "budi@virtualoffice.local",
    password: "Member123!",
  },
  {
    label: "Sari Wijaya",
    roleLabel: "User",
    email: "sari@virtualoffice.local",
    password: "Member123!",
  },
  {
    label: "Dimas Pratama",
    roleLabel: "User",
    email: "dimas@virtualoffice.local",
    password: "Member123!",
  },
  {
    label: "Karyawan Contoh",
    roleLabel: "User",
    email: "member@virtualoffice.local",
    password: "Member123!",
  },
];

export function LoginForm({
  showDemoAccounts,
  roomCount = 0,
  activeEventTitle = null,
  idleLoggedOut = false,
  redirectPath = "/",
}: {
  showDemoAccounts: boolean;
  roomCount?: number;
  activeEventTitle?: string | null;
  idleLoggedOut?: boolean;
  redirectPath?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Gagal masuk. Periksa kembali email dan kata sandi Anda.");
        return;
      }

      router.push(redirectPath);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke peladen. Pastikan layanan berjalan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#20262E] antialiased">
      {/* Header Ringkas */}
      <header className="border-b border-[#E7E9ED] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F56DF] text-white shadow-xs">
              <Building2 className="h-5 w-5" strokeWidth={1.85} />
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight text-[#20262E]">
                Virtual Office
              </span>
              <span className="block text-[11px] text-[#747D89]">
                Ruang Kerja 2D Kolaboratif
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E9ED] bg-[#F7F8FA] px-3 py-1 text-xs font-medium text-[#20A46B]">
            <span className="h-2 w-2 rounded-full bg-[#20A46B]" />
            Akses Terpusat
          </span>
        </div>
      </header>

      {/* Konten Utama */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-6 py-10">
        <div className="grid w-full items-stretch gap-7 lg:grid-cols-12">
          {/* Kartu Masuk */}
          <section className="flex flex-col justify-between rounded-2xl border border-[#E7E9ED] bg-white p-7 shadow-sm lg:col-span-6">
            <div>
              <h1 className="text-balance text-2xl font-bold tracking-tight text-[#20262E]">
                Masuk ke Ruang Kantor
              </h1>
              <p className="mt-2 text-pretty text-[13px] leading-relaxed text-[#747D89]">
                Gunakan akun kantor Anda untuk bergabung ke peta kantor, berdiskusi
                berdasarkan jarak, dan mengikuti rapat tim.
              </p>

              {idleLoggedOut ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
                  Sesi Anda berakhir otomatis karena tidak ada aktivitas. Silakan masuk kembali.
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-[#20262E]">
                    Email Kantor
                  </label>
                  <div className="relative mt-1.5">
                    <Mail
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9AA2AC]"
                      strokeWidth={1.75}
                    />
                    <input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="min-h-[42px] w-full rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] py-2.5 pr-3.5 pl-10 text-sm text-[#20262E] placeholder-[#9AA2AC] transition-colors duration-150 focus:border-[#4F56DF] focus:bg-white focus:outline-none"
                      placeholder="nama@virtualoffice.local"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-semibold text-[#20262E]">
                    Kata Sandi
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9AA2AC]"
                      strokeWidth={1.75}
                    />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="min-h-[42px] w-full rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] py-2.5 pr-11 pl-10 text-sm text-[#20262E] placeholder-[#9AA2AC] transition-colors duration-150 focus:border-[#4F56DF] focus:bg-white focus:outline-none"
                      placeholder="Masukkan kata sandi"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                      className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#747D89] transition-colors duration-150 hover:bg-[#F1F3F5] hover:text-[#20262E]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {error ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#E25C65]/30 bg-[#E25C65]/10 px-3.5 py-2.5 text-xs font-medium text-[#E25C65]"
                  >
                    {error}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[42px] w-full rounded-xl bg-[#4F56DF] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-[background-color,transform] duration-150 hover:bg-[#4148C6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Memverifikasi..." : "Masuk ke Kantor"}
                </button>
              </form>
            </div>

            <p className="mt-6 border-t border-[#E7E9ED] pt-4 text-xs text-[#747D89]">
              Pendaftaran mandiri dinonaktifkan. Hubungi Admin kantor jika Anda belum
              memiliki akun.
            </p>
          </section>

          {/* Kolom Kanan: Pratinjau Kantor & Akun Uji Pengembangan */}
          <section className="flex flex-col gap-4 lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#E7E9ED] bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#20262E]">
                  Gambaran Ruang Kantor 2D
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#4F56DF]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#4F56DF] tabular-nums">
                  <Sparkles className="h-3 w-3" />
                  {roomCount > 0 ? `${roomCount} Ruangan Aktif` : "Audio Jarak Dekat"}
                </span>
              </div>
              {activeEventTitle ? (
                <div className="mb-3 flex items-center justify-between rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] px-3 py-1.5 text-[11px]">
                  <span className="text-[#747D89]">Acara aktif</span>
                  <span className="truncate pl-3 font-semibold text-[#20A46B]">
                    {activeEventTitle}
                  </span>
                </div>
              ) : null}
              <svg
                viewBox="0 0 384 160"
                className="block w-full rounded-xl border border-[#E7E9ED] bg-[#151828]"
                shapeRendering="crispEdges"
                role="img"
                aria-label="Ilustrasi ruang kantor virtual 2D"
              >
                <rect width="384" height="160" fill="#2B241D" />
                <g fill="#332A22">
                  <rect x="0" y="32" width="384" height="2" />
                  <rect x="0" y="64" width="384" height="2" />
                  <rect x="0" y="96" width="384" height="2" />
                  <rect x="0" y="128" width="384" height="2" />
                </g>
                <rect x="0" y="0" width="384" height="20" fill="#1b1f33" />
                <rect x="0" y="20" width="384" height="3" fill="#313959" />
                <rect x="20" y="34" width="132" height="106" fill="#243247" />
                <rect x="50" y="64" width="72" height="36" fill="#7C5338" />
                <rect x="64" y="54" width="14" height="7" fill="#5865F2" />
                <rect x="94" y="54" width="14" height="7" fill="#5865F2" />
                <rect x="64" y="104" width="14" height="7" fill="#5865F2" />
                <rect x="94" y="104" width="14" height="7" fill="#5865F2" />
                <rect x="188" y="42" width="52" height="22" fill="#8B6347" />
                <rect x="204" y="34" width="20" height="12" fill="#0F172A" />
                <rect x="206" y="36" width="16" height="8" fill="#38BDF8" />
                <rect x="272" y="42" width="52" height="22" fill="#8B6347" />
                <rect x="288" y="34" width="20" height="12" fill="#0F172A" />
                <rect x="290" y="36" width="16" height="8" fill="#10B981" />
                <circle
                  cx="230"
                  cy="104"
                  r="34"
                  fill="#10B981"
                  fillOpacity="0.12"
                  stroke="#10B981"
                  strokeOpacity="0.55"
                  strokeDasharray="4 4"
                />
                <rect x="218" y="92" width="12" height="10" fill="#FDBA74" />
                <rect x="218" y="88" width="12" height="4" fill="#1E293B" />
                <rect x="216" y="102" width="16" height="12" fill="#10B981" />
                <rect x="242" y="96" width="12" height="10" fill="#FDE68A" />
                <rect x="242" y="92" width="12" height="4" fill="#78350F" />
                <rect x="240" y="106" width="16" height="12" fill="#5865F2" />
                <rect x="348" y="36" width="16" height="16" fill="#16A34A" />
                <rect x="350" y="52" width="12" height="10" fill="#9A5B3C" />
              </svg>
            </div>

            {showDemoAccounts ? (
              <div className="flex-1 rounded-2xl border border-[#E7E9ED] bg-white p-4 shadow-sm">
                <div className="mb-3">
                  <h2 className="text-xs font-semibold text-[#20262E]">
                    Akun Uji Pengembangan
                  </h2>
                  <p className="text-[11px] text-[#747D89]">
                    Klik salah satu untuk mengisi formulir masuk secara cepat.
                  </p>
                </div>

                <ul className="divide-y divide-[#E7E9ED] overflow-hidden rounded-xl border border-[#E7E9ED] bg-[#F7F8FA]">
                  {DEMO_ACCOUNTS.map((account) => (
                    <li key={account.email}>
                      <button
                        type="button"
                        onClick={() => {
                          setEmail(account.email);
                          setPassword(account.password);
                          setError(null);
                        }}
                        className="flex min-h-[44px] w-full items-center justify-between px-3.5 py-2 text-left transition-colors duration-150 hover:bg-[#F1F3F5] active:scale-[0.99]"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#20262E]">
                            {account.label}
                          </p>
                          <p className="text-[11px] text-[#747D89]">{account.email}</p>
                        </div>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                            account.roleLabel === "Admin"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-[#20A46B]/10 text-[#20A46B]"
                          }`}
                        >
                          {account.roleLabel}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}
