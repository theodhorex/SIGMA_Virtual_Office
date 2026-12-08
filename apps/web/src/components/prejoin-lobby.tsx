"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";

interface PrejoinRoom {
  id: string;
  slug: string;
  name: string;
  isLobby: boolean;
}

interface PrejoinUser {
  id: string;
  email: string;
  displayName: string;
  role: string;
}

type DeviceStatus = "off" | "requesting" | "ready" | "denied" | "unavailable";

export function PrejoinLobby({
  user,
  rooms,
}: {
  user: PrejoinUser;
  rooms: PrejoinRoom[];
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [micStatus, setMicStatus] = useState<DeviceStatus>("off");
  const [camStatus, setCamStatus] = useState<DeviceStatus>("off");
  const [selectedRoom, setSelectedRoom] = useState(
    rooms.find((r) => r.isLobby)?.slug ?? rooms[0]?.slug ?? "lobby",
  );
  const [joining, setJoining] = useState(false);

  const canEditStudio = user.role === "ADMIN" || user.role === "MAPMAKER";
  const isAdmin = user.role === "ADMIN";

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  async function toggleCamera() {
    if (camOn) {
      streamRef.current?.getVideoTracks().forEach((track) => track.stop());
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setCamOn(false);
      setCamStatus("off");
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCamStatus("unavailable");
      return;
    }

    setCamStatus("requesting");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: true });
      const videoTrack = media.getVideoTracks()[0];
      if (!videoTrack) {
        setCamStatus("unavailable");
        return;
      }
      if (!streamRef.current) {
        streamRef.current = new MediaStream();
      }
      streamRef.current.addTrack(videoTrack);
      if (videoRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      setCamOn(true);
      setCamStatus("ready");
    } catch {
      setCamOn(false);
      setCamStatus("denied");
    }
  }

  async function toggleMic() {
    if (micOn) {
      streamRef.current?.getAudioTracks().forEach((track) => track.stop());
      setMicOn(false);
      setMicStatus("off");
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicStatus("unavailable");
      return;
    }

    setMicStatus("requesting");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioTrack = media.getAudioTracks()[0];
      if (!audioTrack) {
        setMicStatus("unavailable");
        return;
      }
      if (!streamRef.current) {
        streamRef.current = new MediaStream();
      }
      streamRef.current.addTrack(audioTrack);
      setMicOn(true);
      setMicStatus("ready");
    } catch {
      setMicOn(false);
      setMicStatus("denied");
    }
  }

  function handleJoinOffice() {
    setJoining(true);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    router.push(`/office?room=${encodeURIComponent(selectedRoom)}`);
  }

  function formatStatusLabel(status: DeviceStatus) {
    switch (status) {
      case "ready":
        return { text: "Aktif", tone: "text-[#6EE7B7]" };
      case "requesting":
        return { text: "Meminta izin...", tone: "text-[#E2B76B]" };
      case "denied":
        return { text: "Ditolak peramban", tone: "text-rose-300" };
      case "unavailable":
        return { text: "Tidak tersedia", tone: "text-[#8E96A4]" };
      default:
        return { text: "Mati", tone: "text-[#8E96A4]" };
    }
  }

  const micLabel = formatStatusLabel(micStatus);
  const camLabel = formatStatusLabel(camStatus);

  return (
    <div className="flex min-h-screen flex-col bg-[#0C0E12] text-[#F3F4F6]">
      {/* Bilah Atas Minimalis */}
      <header className="border-b border-[#222732] bg-[#0C0E12]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <svg
              viewBox="0 0 24 24"
              className="h-7 w-7 shrink-0"
              aria-hidden="true"
              shapeRendering="crispEdges"
            >
              <rect x="2" y="2" width="20" height="20" rx="4" fill="#14171D" stroke="#2D3442" />
              <rect x="5" y="5" width="6" height="6" fill="#10B981" />
              <rect x="13" y="5" width="6" height="6" fill="#2A313D" />
              <rect x="5" y="13" width="6" height="6" fill="#2A313D" />
              <rect x="13" y="13" width="6" height="6" fill="#E2B76B" />
            </svg>
            <span className="text-[15px] font-semibold tracking-tight text-[#F3F4F6]">
              Virtual Office
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2.5 sm:flex">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E2B76B]/20 text-xs font-semibold text-[#E2B76B]">
                {user.displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="text-sm text-[#D1D5DB]">{user.email}</span>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>

      {/* Panggung Pra-Gabung ala Gather */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-6 py-10">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Kiri: Pratinjau Kamera 16:9 */}
          <div className="lg:col-span-7">
            <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-[#222732] bg-[#181B22]">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={`h-full w-full -scale-x-100 object-cover ${
                  camOn ? "block" : "hidden"
                }`}
              />

              {!camOn ? (
                <p className="text-sm font-medium text-[#A6AEBB]">
                  Kamera Anda mati
                </p>
              ) : null}

              {/* Kontrol Mikrofon & Kamera */}
              <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void toggleMic()}
                  aria-label={micOn ? "Matikan mikrofon" : "Nyalakan mikrofon"}
                  className={`flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors duration-150 ${
                    micOn
                      ? "border-[#10B981]/50 bg-[#10B981]/20 text-[#6EE7B7]"
                      : "border-[#323846] bg-[#222630]/95 text-rose-300 hover:bg-[#2A2F3B]"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  >
                    <path d="M12 2a3 3 0 00-3 3v7a3 3 0 006 0V5a3 3 0 00-3-3z" />
                    <path d="M19 10v2a7 7 0 01-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="22" />
                    {!micOn ? <line x1="3" y1="3" x2="21" y2="21" /> : null}
                  </svg>
                  <span>{micOn ? "Mikrofon Aktif" : "Mikrofon Mati"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleCamera()}
                  aria-label={camOn ? "Matikan kamera" : "Nyalakan kamera"}
                  className={`flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors duration-150 ${
                    camOn
                      ? "border-[#10B981]/50 bg-[#10B981]/20 text-[#6EE7B7]"
                      : "border-[#323846] bg-[#222630]/95 text-rose-300 hover:bg-[#2A2F3B]"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  >
                    <rect x="2" y="6" width="14" height="12" rx="2" />
                    <path d="M16 10l6-3v10l-6-3v-4z" />
                    {!camOn ? <line x1="3" y1="3" x2="21" y2="21" /> : null}
                  </svg>
                  <span>{camOn ? "Kamera Aktif" : "Kamera Mati"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Kanan: Izin Perangkat, Pilih Ruangan, & Masuk */}
          <div className="space-y-6 lg:col-span-5">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">
                Siap bergabung, {user.displayName}?
              </h1>
              <p className="mt-1 text-sm text-[#A6AEBB]">
                Periksa mikrofon dan kamera sebelum masuk ke kantor.
              </p>
            </div>

            <div className="divide-y divide-[#222732] rounded-lg border border-[#222732] bg-[#14171D]">
              <button
                type="button"
                onClick={() => void toggleMic()}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm transition-colors duration-150 hover:bg-[#1A1E26]"
              >
                <span className="font-medium text-[#D1D5DB]">Mikrofon</span>
                <span className={`text-xs font-medium ${micLabel.tone}`}>
                  {micLabel.text}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void toggleCamera()}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm transition-colors duration-150 hover:bg-[#1A1E26]"
              >
                <span className="font-medium text-[#D1D5DB]">Kamera</span>
                <span className={`text-xs font-medium ${camLabel.tone}`}>
                  {camLabel.text}
                </span>
              </button>
            </div>

            {rooms.length > 1 ? (
              <div>
                <label
                  htmlFor="room-select"
                  className="block text-xs font-medium text-[#A6AEBB]"
                >
                  Ruangan Tujuan
                </label>
                <select
                  id="room-select"
                  value={selectedRoom}
                  onChange={(event) => setSelectedRoom(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#2D3442] bg-[#14171D] px-3.5 py-2.5 text-sm text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                >
                  {rooms.map((room) => (
                    <option key={room.id} value={room.slug}>
                      {room.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleJoinOffice}
              disabled={joining}
              className="w-full rounded-lg bg-[#059669] px-5 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#10B981] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {joining ? "Memasuki Kantor..." : "Masuk ke Kantor Virtual"}
            </button>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#8E96A4]">
              <Link href="/meetings" className="hover:text-[#D1D5DB]">
                Rapat Daring
              </Link>
              <Link href="/events" className="hover:text-[#D1D5DB]">
                Acara
              </Link>
              {canEditStudio ? (
                <Link href="/studio" className="hover:text-[#D1D5DB]">
                  Studio Ruangan
                </Link>
              ) : null}
              {isAdmin ? (
                <Link href="/admin/users" className="hover:text-[#D1D5DB]">
                  Kelola Pengguna
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
