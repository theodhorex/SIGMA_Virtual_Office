"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, Eye, EyeOff, KeyRound, Mail } from "lucide-react";
import Image from "next/image";
import { LoginOfficePreview } from "./login-office-preview";
import officeMark from "../icon.svg";
import styles from "./login.module.css";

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
  idleLoggedOut = false,
  redirectPath = "/",
}: {
  showDemoAccounts: boolean;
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
    <main className={styles.page}>
      <section className={styles.entry} aria-labelledby="login-title">
        <div className={styles.entryContent}>
          <div className={styles.brand}>
            <Image src={officeMark} width={38} height={38} alt="" priority />
            <span>Virtual Office</span>
          </div>

          <h1 id="login-title">Masuk ke kantor</h1>
          <p className={styles.intro}>Gunakan akun kantor untuk bergabung dengan tim Anda.</p>

          {idleLoggedOut && (
            <p role="status" className={styles.notice}>
              Sesi berakhir karena tidak ada aktivitas. Silakan masuk kembali.
            </p>
          )}

          <form onSubmit={handleSubmit} className={styles.form}>
            <div>
              <label htmlFor="email">Email kantor</label>
              <div className={styles.field}>
                <Mail size={18} aria-hidden="true" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nama@virtualoffice.local"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password">Kata sandi</label>
              <div className={styles.field}>
                <KeyRound size={18} aria-hidden="true" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Masukkan kata sandi"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                  className={styles.reveal}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && <p role="alert" className={styles.error}>{error}</p>}

            <button type="submit" disabled={loading} className={styles.submit}>
              {loading ? "Memverifikasi..." : "Masuk ke kantor"}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>

          {showDemoAccounts && (
            <details className={styles.demo}>
              <summary>
                Akun demo
                <ChevronDown size={16} aria-hidden="true" />
              </summary>
              <ul>
                {DEMO_ACCOUNTS.map((account) => (
                  <li key={account.email}>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(account.email);
                        setPassword(account.password);
                        setError(null);
                      }}
                    >
                      <span>
                        <strong>{account.label}</strong>
                        <small>{account.email}</small>
                      </span>
                      <span className={styles.demoRole}>{account.roleLabel}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <p className={styles.help}>Belum punya akun? Hubungi admin kantor.</p>
        </div>
      </section>

      <LoginOfficePreview />
    </main>
  );
}
