"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

interface UserRow {
  id: string;
  email: string;
  displayName: string;
  role: "MEMBER" | "ADMIN";
  isActive: boolean;
  createdAt: string;
}

export function AdminUsersClient() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"MEMBER" | "ADMIN">("MEMBER");
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/users");
      const data = (await response.json()) as { users?: UserRow[]; error?: string };
      if (!response.ok) {
        setError(data.error ?? "Gagal memuat daftar pengguna.");
        return;
      }
      setUsers(data.users ?? []);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setGeneratedLink(null);

    try {
      const response = await fetch("/api/admin/users/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, displayName, role }),
      });
      const data = (await response.json()) as {
        invitePath?: string;
        error?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Gagal membuat undangan.");
        return;
      }

      setEmail("");
      setDisplayName("");
      if (data.invitePath) {
        setGeneratedLink(`${window.location.origin}${data.invitePath}`);
      }
      await loadUsers();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(user: UserRow) {
    setError(null);
    const response = await fetch(`/api/admin/users/${user.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !user.isActive }),
    });

    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      setError(data.error ?? "Gagal mengubah status akun.");
      return;
    }

    await loadUsers();
  }

  async function handleResetPassword(user: UserRow) {
    setError(null);
    setGeneratedLink(null);
    const response = await fetch(`/api/admin/users/${user.id}/reset-password`, {
      method: "POST",
    });
    const data = (await response.json()) as { resetPath?: string; error?: string };
    if (!response.ok) {
      setError(data.error ?? "Gagal membuat tautan reset kata sandi.");
      return;
    }
    if (data.resetPath) {
      setGeneratedLink(`${window.location.origin}${data.resetPath}`);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="text-lg font-semibold">Undang Pengguna Baru</h2>
        <form onSubmit={handleInvite} className="mt-4 grid gap-4 sm:grid-cols-4">
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Email karyawan"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
          />
          <input
            type="text"
            required
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Nama tampilan"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
          />
          <select
            value={role}
            onChange={(event) => setRole(event.target.value as "MEMBER" | "ADMIN")}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
          >
            <option value="MEMBER">Member</option>
            <option value="ADMIN">Admin</option>
          </select>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            {submitting ? "Membuat..." : "Buat Undangan"}
          </button>
        </form>

        {generatedLink ? (
          <div className="mt-4 rounded-lg border border-emerald-500/40 bg-emerald-950/50 p-3 text-sm text-emerald-200">
            <p className="font-medium">Tautan sekali pakai (berlaku 24 jam):</p>
            <code className="mt-1 block break-all text-xs text-emerald-100">
              {generatedLink}
            </code>
          </div>
        ) : null}
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-950/60 p-3 text-sm text-rose-200"
        >
          {error}
        </div>
      ) : null}

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="text-lg font-semibold">Daftar Pengguna</h2>
        {loading ? (
          <p className="mt-4 text-sm text-slate-400">Memuat daftar pengguna...</p>
        ) : users.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">Belum ada pengguna terdaftar.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Nama</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Peran</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {users.map((user) => (
                  <tr key={user.id}>
                    <td className="py-3 pr-4 font-medium">{user.displayName}</td>
                    <td className="py-3 pr-4 text-slate-300">{user.email}</td>
                    <td className="py-3 pr-4">{user.role}</td>
                    <td className="py-3 pr-4">
                      {user.isActive ? "Aktif" : "Nonaktif"}
                    </td>
                    <td className="flex flex-wrap gap-2 py-3">
                      <button
                        type="button"
                        onClick={() => void handleResetPassword(user)}
                        className="rounded border border-slate-700 px-2.5 py-1 text-xs hover:bg-slate-800"
                      >
                        Reset Kata Sandi
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(user)}
                        className="rounded border border-slate-700 px-2.5 py-1 text-xs hover:bg-slate-800"
                      >
                        {user.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
