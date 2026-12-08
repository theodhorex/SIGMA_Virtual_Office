"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track, type RemoteParticipant } from "livekit-client";
import { io, type Socket } from "socket.io-client";
import type { BackgroundMusicTrack } from "@virtual-office/shared";
import {
  InteractiveObjectsModal,
  type InteractiveObjectKind,
} from "@/components/interactive-objects-modal";
import { startBackgroundMusic, stopBackgroundMusic } from "@/lib/sound-fx";

interface MeetClientProps {
  code: string;
  currentUser: { id: string; displayName: string; role: string } | null;
}

interface MeetingInfo {
  code: string;
  status: "ACTIVE" | "ENDED";
  hostName: string;
  isHost: boolean;
  liveKitConfigured: boolean;
  liveKitUrl: string | null;
}

interface WaitingGuest {
  id: string;
  name: string;
}

interface ActiveParticipant {
  id: string;
  userId: string | null;
  name: string;
  isHost: boolean;
}

interface RemotePeerMedia {
  socketId: string;
  displayName: string;
  stream: MediaStream;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

function RemoteVideoTile({ peer }: { peer: RemotePeerMedia }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = peer.stream;
    }
  }, [peer.stream]);

  return (
    <div className="relative flex h-60 flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="h-full w-full object-cover"
      />
      <span className="absolute bottom-2 left-2 rounded-lg bg-slate-900/85 px-2.5 py-1 text-xs font-medium text-white">
        {peer.displayName}
      </span>
    </div>
  );
}

export function MeetClient({ code, currentUser }: MeetClientProps) {
  const [meeting, setMeeting] = useState<MeetingInfo | null>(null);
  const [waitingGuests, setWaitingGuests] = useState<WaitingGuest[]>([]);
  const [participants, setParticipants] = useState<ActiveParticipant[]>([]);
  const [guestName, setGuestName] = useState("");
  const [participantId, setParticipantId] = useState<string | null>(null);
  const [phase, setPhase] = useState<"prejoin" | "lobby" | "joined" | "ended">(
    "prejoin",
  );

  // Perangkat pre-join (MTG-2)
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedAudioId, setSelectedAudioId] = useState("");
  const [selectedVideoId, setSelectedVideoId] = useState("");

  const [micEnabled, setMicEnabled] = useState(false);
  const [camEnabled, setCamEnabled] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [remotePeers, setRemotePeers] = useState<RemotePeerMedia[]>([]);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Fitur Meeting Gather 2.0
  const [hideSelfView, setHideSelfView] = useState(false);
  const [bgEffect, setBgEffect] = useState<"none" | "blur" | "tint">("none");
  const [screenZoom, setScreenZoom] = useState(1);
  const [enlargedScreen, setEnlargedScreen] = useState(false);
  const [bgMusic, setBgMusic] = useState<BackgroundMusicTrack>("none");
  const [recording, setRecording] = useState(false);
  const [recordingQuotaUsed, setRecordingQuotaUsed] = useState(0);
  const [meetingObject, setMeetingObject] = useState<InteractiveObjectKind | null>(null);
  const [meetingChat, setMeetingChat] = useState<
    Array<{ id: string; sender: string; text: string }>
  >([]);
  const [meetingChatInput, setMeetingChatInput] = useState("");
  const [transcriptText, setTranscriptText] = useState("");
  const [savedNotes, setSavedNotes] = useState<
    Array<{ id: string; aiSummary: string; createdAt: string }>
  >([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    startBackgroundMusic(bgMusic);
    return () => stopBackgroundMusic();
  }, [bgMusic]);

  useEffect(() => {
    if (phase !== "joined") return;
    void fetch(`/api/meetings/${code}/notes`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { notes?: Array<{ id: string; aiSummary: string; createdAt: string }> } | null) => {
        if (d?.notes) setSavedNotes(d.notes);
      })
      .catch(() => {});
  }, [phase, code]);

  const toggleRecording = () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    const stream = screenStreamRef.current ?? localStreamRef.current;
    if (!stream) {
      setNotice("Aktifkan kamera, mic, atau berbagi layar untuk merekam.");
      return;
    }
    recordedChunksRef.current = [];
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (ev) => {
      if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
    };
    rec.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `meeting-${code}-${Date.now()}.webm`;
      a.click();
      setRecordingQuotaUsed((q) => q + 1);
    };
    rec.start();
    mediaRecorderRef.current = rec;
    setRecording(true);
  };

  const handleSaveAiNotes = async () => {
    if (!transcriptText.trim()) return;
    const res = await fetch(`/api/meetings/${code}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: transcriptText.trim() }),
    });
    if (res.ok) {
      const d = (await res.json()) as {
        note: { id: string; aiSummary: string; createdAt: string };
      };
      setSavedNotes((prev) => [d.note, ...prev]);
      setNotice("Transkrip & AI Meeting Notes berhasil disimpan.");
    }
  };

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const liveKitRemoteRef = useRef<HTMLDivElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const roomRef = useRef<Room | null>(null);
  const signalSocketRef = useRef<Socket | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());

  const fetchMeetingState = useCallback(async () => {
    const query = participantId ? `?participantId=${participantId}` : "";
    const res = await fetch(`/api/meetings/${code}${query}`);
    const data = (await res.json()) as {
      meeting?: MeetingInfo;
      waitingGuests?: WaitingGuest[];
      participants?: ActiveParticipant[];
      error?: string;
    };
    if (!res.ok || !data.meeting) {
      setError(data.error ?? "Rapat tidak ditemukan.");
      setLoading(false);
      return;
    }
    setMeeting(data.meeting);
    setWaitingGuests(data.waitingGuests ?? []);
    setParticipants(data.participants ?? []);
    if (data.meeting.status === "ENDED") {
      setPhase("ended");
    }
    setLoading(false);
  }, [code, participantId]);

  useEffect(() => {
    void fetchMeetingState();
    const timer = setInterval(() => void fetchMeetingState(), 3500);
    return () => clearInterval(timer);
  }, [fetchMeetingState]);

  // Enumerasi perangkat mic & kamera di tahap pre-join (MTG-2)
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    void navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => {
        setAudioDevices(devices.filter((d) => d.kind === "audioinput"));
        setVideoDevices(devices.filter((d) => d.kind === "videoinput"));
      })
      .catch(() => {});
  }, [micEnabled, camEnabled]);

  // Kelola MediaStream lokal saat pre-join & saat joined (mode WebRTC P2P)
  const syncLocalMediaStream = useCallback(
    async (wantMic: boolean, wantCam: boolean) => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;

      if (!wantMic && !wantCam) {
        if (localVideoRef.current) localVideoRef.current.srcObject = null;
        return null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: wantMic
            ? selectedAudioId
              ? { deviceId: { exact: selectedAudioId } }
              : true
            : false,
          video: wantCam
            ? selectedVideoId
              ? { deviceId: { exact: selectedVideoId } }
              : true
            : false,
        });
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        return stream;
      } catch {
        setError(
          "Tidak dapat mengakses kamera/mikrofon. Kamu tetap bisa masuk tanpa perangkat.",
        );
        setMicEnabled(false);
        setCamEnabled(false);
        return null;
      }
    },
    [selectedAudioId, selectedVideoId],
  );

  useEffect(() => {
    if (phase === "prejoin") {
      void syncLocalMediaStream(micEnabled, camEnabled);
    }
  }, [phase, micEnabled, camEnabled, syncLocalMediaStream]);

  // Cleanup penuh saat unmount
  useEffect(() => {
    const pcs = pcsRef.current;
    return () => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      roomRef.current?.disconnect();
      signalSocketRef.current?.emit("meeting:leave");
      signalSocketRef.current?.disconnect();
      for (const pc of pcs.values()) pc.close();
      pcs.clear();
    };
  }, []);

  const connectLiveKit = useCallback(
    async (token: string, url: string) => {
      const room = new Room();
      roomRef.current = room;

      const attachTrack = (track: Track, participant: RemoteParticipant) => {
        const container = liveKitRemoteRef.current;
        if (!container) return;
        const el = track.attach();
        el.dataset.trackSid = track.sid ?? "";
        el.dataset.identity = participant.identity;
        if (track.kind === Track.Kind.Video) {
          el.className = "h-60 w-full rounded-xl bg-slate-950 object-cover";
        }
        container.appendChild(el);
      };

      room.on(RoomEvent.TrackSubscribed, (track, _pub, participant) => {
        attachTrack(track, participant);
      });
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((el) => el.remove());
      });

      await room.connect(url, token);
      if (micEnabled) await room.localParticipant.setMicrophoneEnabled(true);
      if (camEnabled) await room.localParticipant.setCameraEnabled(true);
    },
    [micEnabled, camEnabled],
  );

  const connectP2PSignaling = useCallback(
    (signalingToken: string, pid: string, displayName: string) => {
      const realtimeUrl =
        process.env.NEXT_PUBLIC_REALTIME_URL ?? "http://localhost:3001";
      const socket = io(realtimeUrl, {
        auth: { token: signalingToken },
      });
      signalSocketRef.current = socket;

      const createPeerConnection = (
        targetSocketId: string,
        peerName: string,
      ) => {
        const existing = pcsRef.current.get(targetSocketId);
        if (existing) return existing;

        const pc = new RTCPeerConnection(RTC_CONFIG);
        pcsRef.current.set(targetSocketId, pc);

        const activeStream = screenStreamRef.current ?? localStreamRef.current;
        if (activeStream) {
          for (const track of activeStream.getTracks()) {
            pc.addTrack(track, activeStream);
          }
        }

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            socket.emit("meeting:signal", {
              targetSocketId,
              candidate: event.candidate,
            });
          }
        };

        pc.ontrack = (event) => {
          const stream = event.streams[0];
          if (!stream) return;
          setRemotePeers((prev) => {
            const exists = prev.some((p) => p.socketId === targetSocketId);
            if (exists) {
              return prev.map((p) =>
                p.socketId === targetSocketId ? { ...p, stream } : p,
              );
            }
            return [...prev, { socketId: targetSocketId, displayName: peerName, stream }];
          });
        };

        return pc;
      };

      socket.on("connect", () => {
        socket.emit("meeting:join", { code, participantId: pid, displayName });
      });

      socket.on(
        "meeting:peers",
        async (payload: {
          peers: Array<{ socketId: string; displayName: string }>;
        }) => {
          for (const peer of payload.peers) {
            const pc = createPeerConnection(peer.socketId, peer.displayName);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket.emit("meeting:signal", {
              targetSocketId: peer.socketId,
              description: pc.localDescription,
            });
          }
        },
      );

      socket.on(
        "meeting:signal",
        async (payload: {
          fromSocketId: string;
          fromDisplayName?: string;
          description?: RTCSessionDescriptionInit;
          candidate?: RTCIceCandidateInit;
        }) => {
          const pc = createPeerConnection(
            payload.fromSocketId,
            payload.fromDisplayName ?? "Peserta",
          );
          if (payload.description) {
            await pc.setRemoteDescription(payload.description);
            if (payload.description.type === "offer") {
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              socket.emit("meeting:signal", {
                targetSocketId: payload.fromSocketId,
                description: pc.localDescription,
              });
            }
          } else if (payload.candidate) {
            await pc.addIceCandidate(payload.candidate).catch(() => {});
          }
        },
      );

      socket.on("meeting:peer-left", (payload: { socketId: string }) => {
        const pc = pcsRef.current.get(payload.socketId);
        if (pc) {
          pc.close();
          pcsRef.current.delete(payload.socketId);
        }
        setRemotePeers((prev) =>
          prev.filter((p) => p.socketId !== payload.socketId),
        );
      });

      socket.on(
        "meeting:force-mute",
        (payload: { targetParticipantId: string }) => {
          if (payload.targetParticipantId !== pid) return;
          setMicEnabled(false);
          localStreamRef.current?.getAudioTracks().forEach((t) => {
            t.enabled = false;
          });
          void roomRef.current?.localParticipant.setMicrophoneEnabled(false);
          setNotice("Mikrofon Anda dibisukan oleh Host.");
        },
      );
    },
    [code],
  );

  const enterMeetingRoom = useCallback(
    async (data: {
      participantId: string;
      mediaToken?: string | null;
      signalingToken?: string | null;
      liveKitConfigured?: boolean;
      liveKitUrl?: string | null;
    }) => {
      setPhase("joined");
      const myName = currentUser?.displayName ?? guestName.trim();

      if (data.liveKitConfigured && data.mediaToken && data.liveKitUrl) {
        try {
          await connectLiveKit(data.mediaToken, data.liveKitUrl);
        } catch {
          setError("Gagal menyambung ke server media LiveKit.");
        }
      } else if (data.signalingToken) {
        await syncLocalMediaStream(micEnabled, camEnabled);
        connectP2PSignaling(data.signalingToken, data.participantId, myName);
      }
    },
    [
      currentUser,
      guestName,
      connectLiveKit,
      connectP2PSignaling,
      syncLocalMediaStream,
      micEnabled,
      camEnabled,
    ],
  );

  async function handleJoin() {
    setError(null);
    const res = await fetch(`/api/meetings/${code}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        currentUser
          ? {}
          : {
              guestName: guestName.trim(),
              ...(participantId ? { participantId } : {}),
            },
      ),
    });

    const data = (await res.json()) as {
      participantId?: string;
      lobbyStatus?: "WAITING" | "ADMITTED" | "REJECTED";
      mediaToken?: string | null;
      signalingToken?: string | null;
      liveKitConfigured?: boolean;
      liveKitUrl?: string | null;
      error?: string;
    };

    if (!res.ok) {
      setError(data.error ?? "Gagal bergabung ke rapat.");
      return;
    }

    if (data.participantId) setParticipantId(data.participantId);
    if (data.lobbyStatus === "WAITING") {
      setPhase("lobby");
      return;
    }
    if (data.lobbyStatus === "REJECTED") {
      setError("Permintaan masuk ditolak oleh host.");
      return;
    }
    if (data.participantId) {
      await enterMeetingRoom({
        participantId: data.participantId,
        mediaToken: data.mediaToken,
        signalingToken: data.signalingToken,
        liveKitConfigured: data.liveKitConfigured,
        liveKitUrl: data.liveKitUrl,
      });
    }
  }

  // Polling persetujuan host saat guest di lobby (MTG-4)
  useEffect(() => {
    if (phase !== "lobby" || !participantId) return;
    const timer = setInterval(async () => {
      const res = await fetch(`/api/meetings/${code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantId }),
      });
      const data = (await res.json()) as {
        lobbyStatus?: "WAITING" | "ADMITTED" | "REJECTED";
        mediaToken?: string | null;
        signalingToken?: string | null;
        liveKitConfigured?: boolean;
        liveKitUrl?: string | null;
      };
      if (data.lobbyStatus === "ADMITTED") {
        await enterMeetingRoom({
          participantId,
          mediaToken: data.mediaToken,
          signalingToken: data.signalingToken,
          liveKitConfigured: data.liveKitConfigured,
          liveKitUrl: data.liveKitUrl,
        });
      } else if (data.lobbyStatus === "REJECTED") {
        setError("Permintaan masuk Anda ditolak oleh host.");
        setPhase("prejoin");
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [phase, participantId, code, enterMeetingRoom]);

  async function toggleMic() {
    const next = !micEnabled;
    setMicEnabled(next);
    if (roomRef.current) {
      await roomRef.current.localParticipant.setMicrophoneEnabled(next);
    } else {
      const stream = await syncLocalMediaStream(next, camEnabled);
      if (stream) {
        const audioTrack = stream.getAudioTracks()[0];
        if (audioTrack) {
          for (const pc of pcsRef.current.values()) {
            const sender = pc.getSenders().find((s) => s.track?.kind === "audio");
            if (sender) await sender.replaceTrack(audioTrack);
            else pc.addTrack(audioTrack, stream);
          }
        }
      }
    }
  }

  async function toggleCam() {
    const next = !camEnabled;
    setCamEnabled(next);
    if (roomRef.current) {
      await roomRef.current.localParticipant.setCameraEnabled(next);
    } else {
      const stream = await syncLocalMediaStream(micEnabled, next);
      if (stream) {
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          for (const pc of pcsRef.current.values()) {
            const sender = pc.getSenders().find((s) => s.track?.kind === "video");
            if (sender) await sender.replaceTrack(videoTrack);
            else pc.addTrack(videoTrack, stream);
          }
        }
      }
    }
  }

  async function toggleScreenShare() {
    const next = !screenSharing;
    if (roomRef.current) {
      await roomRef.current.localParticipant.setScreenShareEnabled(next);
      setScreenSharing(next);
      return;
    }

    if (next) {
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
        });
        screenStreamRef.current = displayStream;
        const screenTrack = displayStream.getVideoTracks()[0];
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = displayStream;
        }
        if (screenTrack) {
          for (const pc of pcsRef.current.values()) {
            const sender = pc.getSenders().find((s) => s.track?.kind === "video");
            if (sender) await sender.replaceTrack(screenTrack);
            else pc.addTrack(screenTrack, displayStream);
          }
          screenTrack.onended = () => {
            setScreenSharing(false);
            screenStreamRef.current = null;
          };
        }
        setScreenSharing(true);
      } catch {
        setError("Berbagi layar dibatalkan.");
      }
    } else {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenSharing(false);
      await syncLocalMediaStream(micEnabled, camEnabled);
    }
  }

  async function handleHostAction(
    pid: string,
    action: "admit" | "reject" | "kick" | "mute",
  ) {
    if (action === "mute") {
      signalSocketRef.current?.emit("meeting:host-mute", {
        code,
        targetParticipantId: pid,
      });
      setNotice("Permintaan bisukan mikrofon telah dikirim.");
      return;
    }
    await fetch(`/api/meetings/${code}/admit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId: pid, action }),
    });
    await fetchMeetingState();
  }

  async function handleEndMeeting() {
    await fetch(`/api/meetings/${code}/end`, { method: "POST" });
    roomRef.current?.disconnect();
    signalSocketRef.current?.emit("meeting:leave");
    signalSocketRef.current?.disconnect();
    setPhase("ended");
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-300">
        Memuat ruang rapat...
      </main>
    );
  }

  if (phase === "ended" || !meeting) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-2xl font-bold">Rapat Telah Berakhir</h1>
        <p className="text-sm text-slate-400">
          {error ?? "Sesi rapat ini sudah ditutup oleh host."}
        </p>
        <Link
          href="/office"
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
        >
          Kembali ke Kantor Virtual
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-8 text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-xl font-bold">Rapat Daring · {meeting.code}</h1>
            <p className="text-xs text-slate-400">
              Host: {meeting.hostName} · Mode media:{" "}
              {meeting.liveKitConfigured ? "LiveKit SFU" : "WebRTC Lokal (P2P)"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(window.location.href);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-800"
            >
              {copied ? "Tautan Disalin!" : "Salin Tautan Rapat"}
            </button>
            <Link
              href="/office"
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs hover:bg-slate-800"
            >
              Kantor Virtual
            </Link>
          </div>
        </header>

        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-950/60 p-3 text-sm text-rose-200"
          >
            {error}
          </div>
        ) : null}

        {notice ? (
          <div className="rounded-lg border border-sky-500/40 bg-sky-950/60 p-3 text-xs text-sky-200">
            {notice}
          </div>
        ) : null}

        {phase === "prejoin" ? (
          <section className="mx-auto max-w-xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-lg font-semibold">Persiapan Sebelum Masuk</h2>
            <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
              {camEnabled ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-sm text-slate-500">Kamera mati</span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Pilih Mikrofon</span>
                <select
                  value={selectedAudioId}
                  onChange={(e) => setSelectedAudioId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs"
                >
                  <option value="">Mikrofon bawaan</option>
                  {audioDevices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Mikrofon ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Pilih Kamera</span>
                <select
                  value={selectedVideoId}
                  onChange={(e) => setSelectedVideoId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs"
                >
                  <option value="">Kamera bawaan</option>
                  {videoDevices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Kamera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setMicEnabled((v) => !v)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold ${
                  micEnabled
                    ? "bg-emerald-600 text-white"
                    : "border border-slate-700 bg-slate-950 text-slate-300"
                }`}
              >
                {micEnabled ? "Mikrofon Aktif" : "Mikrofon Mati"}
              </button>
              <button
                type="button"
                onClick={() => setCamEnabled((v) => !v)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold ${
                  camEnabled
                    ? "bg-emerald-600 text-white"
                    : "border border-slate-700 bg-slate-950 text-slate-300"
                }`}
              >
                {camEnabled ? "Kamera Aktif" : "Kamera Mati"}
              </button>
            </div>

            {!currentUser ? (
              <div>
                <label className="block text-xs text-slate-300">
                  Nama Tamu
                </label>
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Masukkan nama Anda"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            ) : (
              <p className="text-center text-xs text-slate-400">
                Masuk sebagai{" "}
                <strong className="text-white">{currentUser.displayName}</strong>
              </p>
            )}

            <button
              type="button"
              onClick={() => void handleJoin()}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Gabung Rapat
            </button>
          </section>
        ) : null}

        {phase === "lobby" ? (
          <section className="mx-auto max-w-md space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
            <h2 className="text-lg font-bold">Menunggu Persetujuan Host</h2>
            <p className="text-sm text-slate-400">
              Host akan segera mengizinkan Anda masuk ke ruang rapat ini.
            </p>
          </section>
        ) : null}

        {phase === "joined" ? (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div
                ref={liveKitRemoteRef}
                className="grid min-h-[340px] grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:grid-cols-2"
              >
                {!hideSelfView && (
                  <div
                    onClick={() => screenSharing && setEnlargedScreen((v) => !v)}
                    className={`relative flex flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-xs text-slate-400 ${
                      enlargedScreen ? "col-span-full h-96" : "h-60"
                    }`}
                  >
                    {camEnabled || screenSharing ? (
                      <video
                        ref={localVideoRef}
                        autoPlay
                        playsInline
                        muted
                        style={{
                          transform: screenSharing ? `scale(${screenZoom})` : undefined,
                          filter:
                            bgEffect === "blur"
                              ? "blur(2px) contrast(1.05)"
                              : bgEffect === "tint"
                                ? "sepia(0.25) hue-rotate(190deg)"
                                : undefined,
                        }}
                        className="h-full w-full object-cover transition-transform"
                      />
                    ) : (
                      <span>Kamera mati</span>
                    )}
                    <span className="absolute bottom-2 left-2 rounded-lg bg-slate-900/85 px-2.5 py-1 text-xs font-medium text-white">
                      {currentUser?.displayName ?? guestName} (Anda) ·{" "}
                      {micEnabled ? "Mic On" : "Mic Off"}
                    </span>
                    {screenSharing && (
                      <div
                        className="absolute top-2 right-2 flex gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setScreenZoom((z) => Math.max(1, z - 0.25))}
                          className="rounded bg-slate-900/80 px-2 py-0.5 text-white"
                        >
                          −
                        </button>
                        <button
                          type="button"
                          onClick={() => setScreenZoom((z) => Math.min(2.5, z + 0.25))}
                          className="rounded bg-slate-900/80 px-2 py-0.5 text-white"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {remotePeers.map((peer) => (
                  <RemoteVideoTile key={peer.socketId} peer={peer} />
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-slate-900 p-3">
                <button
                  type="button"
                  onClick={() => void toggleMic()}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    micEnabled
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-800 text-slate-200"
                  }`}
                >
                  {micEnabled ? "Bisukan Mic" : "Nyalakan Mic"}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleCam()}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    camEnabled
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-800 text-slate-200"
                  }`}
                >
                  {camEnabled ? "Matikan Kamera" : "Nyalakan Kamera"}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleScreenShare()}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    screenSharing
                      ? "bg-sky-600 text-white"
                      : "bg-slate-800 text-slate-200"
                  }`}
                >
                  {screenSharing ? "Hentikan Layar" : "Berbagi Layar"}
                </button>
                <button
                  type="button"
                  onClick={() => setHideSelfView((v) => !v)}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    hideSelfView ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-200"
                  }`}
                >
                  {hideSelfView ? "Tampilkan Diri" : "Sembunyikan Diri"}
                </button>
                <select
                  aria-label="Efek latar"
                  value={bgEffect}
                  onChange={(e) => setBgEffect(e.target.value as "none" | "blur" | "tint")}
                  className="rounded-xl bg-slate-800 px-2.5 py-2 text-xs text-slate-200"
                >
                  <option value="none">Latar: Normal</option>
                  <option value="blur">Latar: Blur Lembut</option>
                  <option value="tint">Latar: Studio Indigo</option>
                </select>
                <select
                  aria-label="Musik latar rapat"
                  value={bgMusic}
                  onChange={(e) => setBgMusic(e.target.value as BackgroundMusicTrack)}
                  className="rounded-xl bg-slate-800 px-2.5 py-2 text-xs text-slate-200"
                >
                  <option value="none">🎵 Musik: Mati</option>
                  <option value="soft_ambience">🎵 Soft Ambience</option>
                  <option value="lofi_chill">🎵 Lofi Chill</option>
                  <option value="simple_energy">🎵 Simple Energy</option>
                </select>
                <button
                  type="button"
                  onClick={toggleRecording}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    recording ? "bg-rose-600 text-white" : "bg-slate-800 text-slate-200"
                  }`}
                >
                  {recording ? "⏹ Stop Rekam" : `⏺ Rekam (${recordingQuotaUsed}/10)`}
                </button>
                <button
                  type="button"
                  onClick={() => setMeetingObject("whiteboard")}
                  className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  📝 Papan Tulis
                </button>
                <button
                  type="button"
                  onClick={() => setMeetingObject("board_game")}
                  className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  🎲 Game
                </button>
                {meeting.isHost ? (
                  <button
                    type="button"
                    onClick={() => void handleEndMeeting()}
                    className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                  >
                    Akhiri Rapat
                  </button>
                ) : null}
              </div>

              {/* Transkrip & AI Meeting Notes */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-xs">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-bold text-white">
                    Transkrip & AI Meeting Notes
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSaveAiNotes()}
                    className="rounded-lg bg-indigo-600 px-3 py-1 font-semibold text-white"
                  >
                    Buat Catatan Rapat
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={transcriptText}
                  onChange={(e) => setTranscriptText(e.target.value)}
                  placeholder="Tempel atau tulis poin diskusi rapat di sini (kata seperti 'akan', 'tolong', 'deadline' otomatis menjadi tindak lanjut)..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white"
                />
                {savedNotes.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {savedNotes.map((n) => (
                      <pre
                        key={n.id}
                        className="whitespace-pre-wrap rounded-xl bg-slate-950 p-3 font-sans text-[11px] text-emerald-200"
                      >
                        {n.aiSummary}
                      </pre>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <aside className="space-y-4">
              {meeting.isHost && waitingGuests.length > 0 ? (
                <div className="rounded-2xl border border-amber-500/40 bg-slate-900 p-4">
                  <h3 className="text-xs font-bold uppercase text-amber-300">
                    Ruang Tunggu Tamu ({waitingGuests.length})
                  </h3>
                  <ul className="mt-3 space-y-2 text-xs">
                    {waitingGuests.map((g) => (
                      <li
                        key={g.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-950 p-2"
                      >
                        <span>{g.name}</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => void handleHostAction(g.id, "admit")}
                            className="rounded bg-emerald-600 px-2 py-1 text-[11px] text-white"
                          >
                            Izinkan
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleHostAction(g.id, "reject")}
                            className="rounded bg-rose-600 px-2 py-1 text-[11px] text-white"
                          >
                            Tolak
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <h3 className="text-xs font-bold uppercase text-slate-400">
                  Peserta ({participants.length})
                </h3>
                <ul className="mt-3 space-y-2 text-xs">
                  {participants.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-slate-950 px-3 py-2"
                    >
                      <span className="truncate">
                        {p.name} {p.isHost ? "(Host)" : ""}
                      </span>
                      {meeting.isHost && !p.isHost ? (
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => void handleHostAction(p.id, "mute")}
                            className="rounded border border-amber-500/40 px-2 py-0.5 text-[11px] text-amber-300 hover:bg-amber-950"
                          >
                            Bisukan
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleHostAction(p.id, "kick")}
                            className="rounded border border-rose-500/40 px-2 py-0.5 text-[11px] text-rose-300 hover:bg-rose-950"
                          >
                            Keluarkan
                          </button>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
              {/* Chat Meeting Ephemeral */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-xs">
                <h3 className="text-xs font-bold uppercase text-slate-400">
                  Chat Meeting (Sementara)
                </h3>
                <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto">
                  {meetingChat.length === 0 ? (
                    <p className="text-slate-500">Hilang setelah rapat berakhir.</p>
                  ) : (
                    meetingChat.map((m) => (
                      <div key={m.id} className="rounded-lg bg-slate-950 px-2.5 py-1.5">
                        <strong className="text-emerald-300">{m.sender}: </strong>
                        <span>{m.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!meetingChatInput.trim()) return;
                    setMeetingChat((prev) => [
                      ...prev,
                      {
                        id: `${Date.now()}`,
                        sender: currentUser?.displayName ?? guestName ?? "Anda",
                        text: meetingChatInput.trim(),
                      },
                    ]);
                    setMeetingChatInput("");
                  }}
                  className="mt-2 flex gap-1.5"
                >
                  <input
                    value={meetingChatInput}
                    onChange={(e) => setMeetingChatInput(e.target.value)}
                    placeholder="Kirim pesan rapat..."
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white"
                  >
                    Kirim
                  </button>
                </form>
              </div>
            </aside>
          </div>
        ) : null}
      </div>
      {meetingObject && (
        <InteractiveObjectsModal
          kind={meetingObject}
          socket={signalSocketRef.current}
          selfRole={currentUser?.role ?? "GUEST"}
          onClose={() => setMeetingObject(null)}
        />
      )}
    </main>
  );
}
