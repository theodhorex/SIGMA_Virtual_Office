"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export const IDLE_LOGOUT_MS = 24 * 60 * 60 * 1000; // 24 jam
export const LAST_ACTIVITY_STORAGE_KEY = "vo_last_activity_at";

const ACTIVITY_THROTTLE_MS = 30_000;
const CHECK_INTERVAL_MS = 60_000;
const SERVER_REFRESH_INTERVAL_MS = 15 * 60 * 1000;

export function IdleLogoutWatcher() {
  const pathname = usePathname();
  const logoutInFlightRef = useRef(false);
  const lastWriteAtRef = useRef(0);
  const lastServerRefreshAtRef = useRef(0);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/login") || pathname.startsWith("/invite")) {
      return;
    }

    async function triggerIdleLogout() {
      if (logoutInFlightRef.current) return;
      logoutInFlightRef.current = true;
      try {
        window.localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
      } catch {
        // Abaikan bila localStorage tidak tersedia
      }
      try {
        await fetch("/api/auth/logout", { method: "POST" });
      } catch {
        // Tetap arahkan ke /login walau jaringan bermasalah
      }
      window.location.assign("/login?reason=idle");
    }

    function readLastActivity(): number {
      try {
        const raw = window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
        if (!raw) return Date.now();
        const parsed = Number(raw);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : Date.now();
      } catch {
        return Date.now();
      }
    }

    function writeLastActivity(now: number) {
      try {
        window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
      } catch {
        // Abaikan bila localStorage tidak tersedia
      }
    }

    function checkIfExpired(): boolean {
      const last = readLastActivity();
      if (Date.now() - last >= IDLE_LOGOUT_MS) {
        void triggerIdleLogout();
        return true;
      }
      return false;
    }

    // Inisialisasi stempel waktu bila belum ada, atau langsung logout jika sudah > 24 jam
    try {
      const existing = window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
      if (!existing) {
        const now = Date.now();
        writeLastActivity(now);
        lastWriteAtRef.current = now;
      } else if (checkIfExpired()) {
        return;
      }
    } catch {
      // Abaikan
    }

    function recordActivity() {
      if (logoutInFlightRef.current) return;
      const now = Date.now();

      // Cek dulu apakah sebelum gerakan ini sesi sudah kadaluarsa (> 24 jam)
      const last = readLastActivity();
      if (now - last >= IDLE_LOGOUT_MS) {
        void triggerIdleLogout();
        return;
      }

      if (now - lastWriteAtRef.current >= ACTIVITY_THROTTLE_MS) {
        lastWriteAtRef.current = now;
        writeLastActivity(now);
      }

      if (now - lastServerRefreshAtRef.current >= SERVER_REFRESH_INTERVAL_MS) {
        lastServerRefreshAtRef.current = now;
        void fetch("/api/auth/activity", { method: "POST" }).catch(() => {
          // Abaikan gangguan jaringan sementara
        });
      }
    }

    function handleVisibilityOrFocus() {
      if (document.visibilityState === "visible") {
        checkIfExpired();
      }
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === LAST_ACTIVITY_STORAGE_KEY && event.newValue === null) {
        void triggerIdleLogout();
      }
    }

    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "mousemove",
      "keydown",
      "scroll",
      "wheel",
      "touchstart",
    ];
    for (const ev of events) {
      window.addEventListener(ev, recordActivity, { passive: true });
    }
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);
    window.addEventListener("storage", handleStorage);

    const timer = window.setInterval(() => {
      checkIfExpired();
    }, CHECK_INTERVAL_MS);

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, recordActivity);
      }
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      window.removeEventListener("storage", handleStorage);
      window.clearInterval(timer);
    };
  }, [pathname]);

  return null;
}
