"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LAST_ACTIVITY_STORAGE_KEY } from "@/components/idle-logout-watcher";

export function LogoutButton({
  className = "rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-60",
}: { className?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      try {
        window.localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
      } catch {
        // Abaikan
      }
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleLogout()}
      disabled={loading}
      className={className}
    >
      {loading ? "Keluar..." : "Keluar"}
    </button>
  );
}
