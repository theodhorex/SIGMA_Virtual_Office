"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function CreateMeetingButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleCreate() {
    setLoading(true);
    try {
      const res = await fetch("/api/meetings", { method: "POST" });
      const data = (await res.json()) as { meetPath?: string };
      if (res.ok && data.meetPath) {
        router.push(data.meetPath);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      disabled={loading}
      onClick={() => void handleCreate()}
      className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
    >
      {loading ? "Membuat..." : "Buat Rapat Baru"}
    </button>
  );
}
