import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  getCurrentUserMock,
  meetingFindUniqueMock,
  participantCreateMock,
  officeSettingsFindUniqueMock,
} = vi.hoisted(() => ({
  getCurrentUserMock: vi.fn(),
  meetingFindUniqueMock: vi.fn(),
  participantCreateMock: vi.fn(),
  officeSettingsFindUniqueMock: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getCurrentUser: getCurrentUserMock,
  signGuestMeetingToken: vi.fn(async () => "guest-sig-token"),
  signRealtimeToken: vi.fn(async () => "rt-token"),
}));

vi.mock("@/lib/livekit", () => ({
  createLiveKitToken: vi.fn(async () => "lk-token"),
  isLiveKitConfigured: vi.fn(() => false),
}));

vi.mock("@virtual-office/db", () => ({
  prisma: {
    meeting: { findUnique: meetingFindUniqueMock },
    meetingParticipant: {
      findFirst: vi.fn(),
      create: participantCreateMock,
    },
    officeSettings: {
      findUnique: officeSettingsFindUniqueMock,
    },
  },
}));

import { POST } from "./route.js";

describe("POST /api/meetings/[code]/join (MTG-4 guest lobby & policy)", () => {
  beforeEach(() => {
    getCurrentUserMock.mockReset();
    meetingFindUniqueMock.mockReset();
    participantCreateMock.mockReset();
    officeSettingsFindUniqueMock.mockReset();
    officeSettingsFindUniqueMock.mockResolvedValue({ guestPolicy: "REQUEST" });
  });

  it("menempatkan guest di lobby WAITING tanpa token media", async () => {
    getCurrentUserMock.mockResolvedValue(null);
    meetingFindUniqueMock.mockResolvedValue({
      id: "mtg-1",
      code: "abc123",
      hostId: "host-1",
      status: "ACTIVE",
    });
    participantCreateMock.mockResolvedValue({
      id: "guest-1",
      guestName: "Tamu Luar",
      lobbyStatus: "WAITING",
    });

    const req = new NextRequest("http://localhost:3000/api/meetings/abc123/join", {
      method: "POST",
      body: JSON.stringify({ guestName: "Tamu Luar" }),
    });

    const res = await POST(req, { params: Promise.resolve({ code: "abc123" }) });
    const body = (await res.json()) as {
      lobbyStatus: string;
      mediaToken: string | null;
    };

    expect(res.status).toBe(202);
    expect(body.lobbyStatus).toBe("WAITING");
    expect(body.mediaToken).toBeNull();
  });

  it("menolak guest dengan status 403 saat guestPolicy bernilai CLOSED", async () => {
    getCurrentUserMock.mockResolvedValue(null);
    officeSettingsFindUniqueMock.mockResolvedValue({ guestPolicy: "CLOSED" });
    meetingFindUniqueMock.mockResolvedValue({
      id: "mtg-1",
      code: "abc123",
      hostId: "host-1",
      status: "ACTIVE",
    });

    const req = new NextRequest("http://localhost:3000/api/meetings/abc123/join", {
      method: "POST",
      body: JSON.stringify({ guestName: "Tamu Luar" }),
    });

    const res = await POST(req, { params: Promise.resolve({ code: "abc123" }) });
    expect(res.status).toBe(403);
  });

  it("langsung mengizinkan guest saat guestPolicy bernilai LINK_ONLY", async () => {
    getCurrentUserMock.mockResolvedValue(null);
    officeSettingsFindUniqueMock.mockResolvedValue({ guestPolicy: "LINK_ONLY" });
    meetingFindUniqueMock.mockResolvedValue({
      id: "mtg-1",
      code: "abc123",
      hostId: "host-1",
      status: "ACTIVE",
    });
    participantCreateMock.mockResolvedValue({
      id: "guest-2",
      guestName: "Tamu Undangan",
      lobbyStatus: "ADMITTED",
    });

    const req = new NextRequest("http://localhost:3000/api/meetings/abc123/join", {
      method: "POST",
      body: JSON.stringify({ guestName: "Tamu Undangan" }),
    });

    const res = await POST(req, { params: Promise.resolve({ code: "abc123" }) });
    const body = (await res.json()) as { lobbyStatus: string; mediaToken: string | null };

    expect(res.status).toBe(200);
    expect(body.lobbyStatus).toBe("ADMITTED");
    expect(body.mediaToken).toBe("lk-token");
  });
});
