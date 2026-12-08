"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { PlayerSnapshot, RoomData } from "@virtual-office/shared";

interface CommandPaletteProps {
  players: PlayerSnapshot[];
  rooms: Array<{ id: string; slug: string; name: string }>;
  roomData: RoomData | null;
  selfUserId: string;
  onLocatePlayer: (player: PlayerSnapshot) => void;
  onWalkToZone: (x: number, y: number, name: string) => void;
  onSwitchRoom: (roomSlugOrId: string) => void;
  onClose: () => void;
}

export function CommandPalette({
  players,
  rooms,
  roomData,
  selfUserId,
  onLocatePlayer,
  onWalkToZone,
  onSwitchRoom,
  onClose,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedPlayers = players
      .filter((p) => p.userId !== selfUserId)
      .filter((p) => !q || p.displayName.toLowerCase().includes(q));
    const matchedZones = (roomData?.zones ?? []).filter(
      (z) => !q || (z.name ?? z.id).toLowerCase().includes(q),
    );
    const matchedRooms = rooms.filter(
      (r) => !q || r.name.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q),
    );
    return { matchedPlayers, matchedZones, matchedRooms };
  }, [query, players, roomData, rooms, selfUserId]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#20262E]/35 pt-24 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E7E9ED] bg-white p-4 text-[#20262E] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[#E7E9ED] pb-3">
          <Search className="h-4 w-4 text-[#747D89]" strokeWidth={1.75} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari orang, area rapat, atau ruangan..."
            className="flex-1 bg-transparent text-sm text-[#20262E] placeholder:text-[#9AA2AC] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#E7E9ED] bg-[#F7F8FA] px-2 py-0.5 text-[11px] font-medium text-[#747D89] hover:text-[#20262E]"
          >
            Esc
          </button>
        </div>

        <div className="vo-scroll mt-3 max-h-72 space-y-3 overflow-y-auto text-xs">
          {results.matchedPlayers.length > 0 && (
            <div>
              <div className="mb-1 px-1 text-[11px] font-semibold text-[#747D89]">
                Rekan Aktif
              </div>
              <div className="space-y-1">
                {results.matchedPlayers.map((p) => (
                  <button
                    key={p.userId}
                    type="button"
                    onClick={() => {
                      onLocatePlayer(p);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[#F1F3F5]"
                  >
                    <span className="font-medium text-[#20262E]">{p.displayName}</span>
                    <span className="text-[11px] font-medium text-[#20A46B]">Lokasi</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.matchedZones.length > 0 && (
            <div>
              <div className="mb-1 px-1 text-[11px] font-semibold text-[#747D89]">
                Area di Ruangan Ini
              </div>
              <div className="space-y-1">
                {results.matchedZones.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => {
                      onWalkToZone(
                        Math.floor(z.x + z.w / 2),
                        Math.floor(z.y + z.h / 2),
                        z.name ?? z.id,
                      );
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[#F1F3F5]"
                  >
                    <span className="font-medium text-[#20262E]">{z.name ?? z.id}</span>
                    <span className="text-[11px] font-medium text-[#4F56DF]">Jalan ke sana</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.matchedRooms.length > 0 && (
            <div>
              <div className="mb-1 px-1 text-[11px] font-semibold text-[#747D89]">
                Pindah Ruangan
              </div>
              <div className="space-y-1">
                {results.matchedRooms.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onSwitchRoom(r.slug);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[#F1F3F5]"
                  >
                    <span className="font-medium text-[#20262E]">{r.name}</span>
                    <span className="text-[11px] font-medium text-[#4F56DF]">Masuk</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
