import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@virtual-office/db";
import { getCurrentUser, signGuestMeetingToken, signRealtimeToken } from "@/lib/auth";
import { createLiveKitToken, isLiveKitConfigured } from "@/lib/livekit";

const JoinMeetingSchema = z.object({
  guestName: z.string().trim().min(2).max(50).optional(),
  participantId: z.string().min(1).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  const user = await getCurrentUser();

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = JoinMeetingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data peserta tidak valid" }, { status: 400 });
  }

  const meeting = await prisma.meeting.findUnique({ where: { code } });
  if (!meeting || meeting.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Rapat tidak ditemukan atau sudah berakhir" },
      { status: 404 },
    );
  }

  // Member terdaftar langsung ADMITTED
  if (user) {
    const existing = await prisma.meetingParticipant.findFirst({
      where: { meetingId: meeting.id, userId: user.id, leftAt: null },
    });

    const participant =
      existing ??
      (await prisma.meetingParticipant.create({
        data: {
          meetingId: meeting.id,
          userId: user.id,
          lobbyStatus: "ADMITTED",
        },
      }));

    const [mediaToken, signalingToken] = await Promise.all([
      createLiveKitToken({
        roomName: `meeting:${meeting.code}`,
        identity: `user:${user.id}`,
        name: user.displayName,
      }),
      signRealtimeToken({
        id: user.id,
        displayName: user.displayName,
        role: user.role,
      }),
    ]);

    return NextResponse.json({
      participantId: participant.id,
      lobbyStatus: "ADMITTED",
      mediaToken,
      signalingToken,
      liveKitConfigured: isLiveKitConfigured(),
      liveKitUrl: process.env.NEXT_PUBLIC_LIVEKIT_URL ?? null,
    });
  }

  // Guest: cek kebijakan akses tamu dari pengaturan kantor
  const officeSettings = await prisma.officeSettings
    ?.findUnique({ where: { id: "default" } })
    .catch(() => null);
  const guestPolicy = officeSettings?.guestPolicy ?? "REQUEST";

  if (guestPolicy === "CLOSED") {
    return NextResponse.json(
      { error: "Akses tamu saat ini ditutup oleh Admin" },
      { status: 403 },
    );
  }

  // Guest: cek jika sudah punya participantId yang diizinkan host
  if (parsed.data.participantId) {
    const guestRecord = await prisma.meetingParticipant.findFirst({
      where: {
        id: parsed.data.participantId,
        meetingId: meeting.id,
        leftAt: null,
      },
    });
    if (!guestRecord) {
      return NextResponse.json({ error: "Sesi tamu tidak ditemukan" }, { status: 404 });
    }
    if (guestRecord.lobbyStatus !== "ADMITTED") {
      // MTG-4: Guest tidak menerima token media sebelum disetujui
      return NextResponse.json({
        participantId: guestRecord.id,
        lobbyStatus: guestRecord.lobbyStatus,
        mediaToken: null,
      });
    }

    const [mediaToken, signalingToken] = await Promise.all([
      createLiveKitToken({
        roomName: `meeting:${meeting.code}`,
        identity: `guest:${guestRecord.id}`,
        name: guestRecord.guestName ?? "Tamu",
      }),
      signGuestMeetingToken({
        participantId: guestRecord.id,
        displayName: guestRecord.guestName ?? "Tamu",
        meetingCode: meeting.code,
      }),
    ]);

    return NextResponse.json({
      participantId: guestRecord.id,
      lobbyStatus: "ADMITTED",
      mediaToken,
      signalingToken,
      liveKitConfigured: isLiveKitConfigured(),
      liveKitUrl: process.env.NEXT_PUBLIC_LIVEKIT_URL ?? null,
    });
  }

  if (!parsed.data.guestName) {
    return NextResponse.json(
      { error: "Nama tamu wajib diisi (minimal 2 karakter)" },
      { status: 400 },
    );
  }

  const initialLobbyStatus = guestPolicy === "LINK_ONLY" ? "ADMITTED" : "WAITING";

  const guest = await prisma.meetingParticipant.create({
    data: {
      meetingId: meeting.id,
      guestName: parsed.data.guestName,
      lobbyStatus: initialLobbyStatus,
    },
  });

  if (initialLobbyStatus === "ADMITTED") {
    const [mediaToken, signalingToken] = await Promise.all([
      createLiveKitToken({
        roomName: `meeting:${meeting.code}`,
        identity: `guest:${guest.id}`,
        name: guest.guestName ?? parsed.data.guestName,
      }),
      signGuestMeetingToken({
        participantId: guest.id,
        displayName: guest.guestName ?? parsed.data.guestName,
        meetingCode: meeting.code,
      }),
    ]);

    return NextResponse.json({
      participantId: guest.id,
      lobbyStatus: "ADMITTED",
      mediaToken,
      signalingToken,
      liveKitConfigured: isLiveKitConfigured(),
      liveKitUrl: process.env.NEXT_PUBLIC_LIVEKIT_URL ?? null,
    });
  }

  // MTG-4: Guest baru masuk ruang tunggu dan TIDAK diberi token media
  return NextResponse.json(
    {
      participantId: guest.id,
      lobbyStatus: "WAITING",
      mediaToken: null,
    },
    { status: 202 },
  );
}
