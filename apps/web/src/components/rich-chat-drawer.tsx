"use client";

import { useCallback, useEffect, useState } from "react";
import type { ChatMessagePayload, ChatScope } from "@virtual-office/shared";

interface Channel {
  id: string;
  slug: string;
  name: string;
  isPrivate: boolean;
}

interface Colleague {
  id: string;
  displayName: string;
  jobTitle?: string | null;
}

interface PersistentMessage {
  id: string;
  senderId: string;
  text: string;
  attachmentUrl?: string | null;
  reactions: Record<string, string[]>;
  createdAt: string;
  sender: { id: string; displayName: string };
  _count?: { replies: number };
}

interface RichChatDrawerProps {
  selfUserId: string;
  roomMessages: ChatMessagePayload[];
  proximityLog: ChatMessagePayload[];
  chatScope: ChatScope;
  onScopeChange: (scope: ChatScope) => void;
  chatInput: string;
  onChatInputChange: (val: string) => void;
  onSendRoomChat: (e: React.FormEvent<HTMLFormElement>) => void;
  chatError: string | null;
  embedded?: boolean;
  onClose: () => void;
}

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|@[a-zA-Z0-9_.-]+|#[a-zA-Z0-9_-]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-[#20262E]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={idx} className="rounded bg-[#F1F3F5] px-1 py-0.5 font-mono text-[11px] text-[#4F56DF]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("@")) {
      return (
        <span key={idx} className="rounded bg-[#4F56DF]/10 px-1 font-medium text-[#4F56DF]">
          {part}
        </span>
      );
    }
    if (part.startsWith("#")) {
      return (
        <span key={idx} className="rounded bg-[#20A46B]/10 px-1 font-medium text-[#20A46B]">
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function RichChatDrawer({
  selfUserId,
  roomMessages,
  proximityLog,
  chatScope,
  onScopeChange,
  chatInput,
  onChatInputChange,
  onSendRoomChat,
  chatError,
  embedded = false,
  onClose,
}: RichChatDrawerProps) {
  const [tab, setTab] = useState<"room" | "channels" | "dm">("room");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [colleagues, setColleagues] = useState<Colleague[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [activeDmUserId, setActiveDmUserId] = useState<string | null>(null);
  const [messages, setMessages] = useState<PersistentMessage[]>([]);
  const [searchQ, setSearchQ] = useState("");
  const [newMsgText, setNewMsgText] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [showAttach, setShowAttach] = useState(false);
  const [threadParent, setThreadParent] = useState<PersistentMessage | null>(null);
  const [threadReplies, setThreadReplies] = useState<PersistentMessage[]>([]);
  const [threadInput, setThreadInput] = useState("");
  const [newChannelName, setNewChannelName] = useState("");

  useEffect(() => {
    void fetch("/api/chat/channels")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { channels?: Channel[]; users?: Colleague[] } | null) => {
        if (d?.channels) {
          setChannels(d.channels);
          if (!activeChannelId && d.channels[0]) {
            setActiveChannelId(d.channels[0].id);
          }
        }
        if (d?.users) {
          setColleagues(d.users);
          if (!activeDmUserId && d.users[0]) {
            setActiveDmUserId(d.users[0].id);
          }
        }
      })
      .catch(() => {});
  }, [activeChannelId, activeDmUserId]);

  const loadMessages = useCallback(async () => {
    if (tab === "room") return;
    const params = new URLSearchParams();
    if (tab === "channels" && activeChannelId) params.set("channelId", activeChannelId);
    if (tab === "dm" && activeDmUserId) params.set("dmUserId", activeDmUserId);
    if (searchQ.trim()) params.set("q", searchQ.trim());
    const res = await fetch(`/api/chat/messages?${params.toString()}`);
    if (res.ok) {
      const data = (await res.json()) as { messages?: PersistentMessage[] };
      setMessages(data.messages ?? []);
    }
  }, [tab, activeChannelId, activeDmUserId, searchQ]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const loadThread = async (parent: PersistentMessage) => {
    setThreadParent(parent);
    const res = await fetch(`/api/chat/messages?parentId=${parent.id}`);
    if (res.ok) {
      const data = (await res.json()) as { messages?: PersistentMessage[] };
      setThreadReplies(data.messages ?? []);
    }
  };

  const handleSendPersistent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMsgText.trim()) return;
    const res = await fetch("/api/chat/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channelId: tab === "channels" ? activeChannelId : undefined,
        dmUserId: tab === "dm" ? activeDmUserId : undefined,
        text: newMsgText.trim(),
        attachmentUrl: attachmentUrl.trim() || null,
      }),
    });
    if (res.ok) {
      setNewMsgText("");
      setAttachmentUrl("");
      setShowAttach(false);
      void loadMessages();
    }
  };

  const handleSendThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!threadParent || !threadInput.trim()) return;
    const res = await fetch("/api/chat/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        parentId: threadParent.id,
        text: threadInput.trim(),
      }),
    });
    if (res.ok) {
      setThreadInput("");
      void loadThread(threadParent);
      void loadMessages();
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    await fetch("/api/chat/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, emoji }),
    });
    void loadMessages();
  };

  const handleCreateChannel = async () => {
    if (!newChannelName.trim()) return;
    const res = await fetch("/api/chat/channels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newChannelName.trim(), isPrivate: false }),
    });
    if (res.ok) {
      const d = (await res.json()) as { channel: Channel };
      setChannels((prev) => [...prev.filter((c) => c.id !== d.channel.id), d.channel]);
      setActiveChannelId(d.channel.id);
      setNewChannelName("");
    }
  };

  return (
    <div
      className={
        embedded
          ? "flex h-full w-full flex-col bg-white text-[#20262E]"
          : "fixed bottom-20 left-16 z-30 flex h-[28rem] w-[22rem] flex-col rounded-2xl border border-[#E7E9ED] bg-white/95 text-[#20262E] shadow-xl backdrop-blur-md"
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E7E9ED] px-3.5 py-2.5">
        <div className="flex gap-1">
          {(
            [
              ["room", "Ruangan"],
              ["channels", "Channel"],
              ["dm", "DM"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setThreadParent(null);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                tab === id
                  ? "bg-[#4F56DF] text-white"
                  : "text-[#747D89] hover:bg-[#F1F3F5] hover:text-[#20262E]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded px-1.5 py-0.5 text-xs text-[#747D89] hover:bg-[#F1F3F5] hover:text-[#20262E]"
        >
          Tutup
        </button>
      </div>

      {tab === "room" ? (
        <>
          <div className="flex items-center justify-between border-b border-[#E7E9ED]/80 px-3 py-1.5 text-[11px]">
            <span className="text-[#747D89]">Jangkauan (1.0):</span>
            <div className="flex gap-1">
              {(
                [
                  ["room", "Ruangan"],
                  ["nearby", "Sekitar"],
                  ["global", "Semua Space"],
                ] as const
              ).map(([sc, lbl]) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => onScopeChange(sc)}
                  className={`rounded px-2 py-0.5 font-medium ${
                    chatScope === sc
                      ? "bg-[#20A46B] text-white"
                      : "bg-[#F1F3F5] text-[#747D89] hover:text-[#20262E]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {proximityLog.length > 0 && (
            <div className="border-b border-[#E7E9ED]/70 bg-[#F7F8FA] px-3 py-1.5 text-[11px]">
              <div className="font-semibold text-amber-600">
                5 Pesan Sekitar Terakhir (/):
              </div>
              {proximityLog.slice(-5).map((m) => (
                <div key={m.id} className="truncate text-[#747D89]">
                  <span className="font-semibold text-[#20262E]">{m.displayName}:</span>{" "}
                  {m.text}
                </div>
              ))}
            </div>
          )}

          <div className="flex-1 space-y-2 overflow-y-auto px-3.5 py-3 text-xs">
            {roomMessages.length === 0 ? (
              <p className="py-8 text-center text-[#9AA2AC]">
                Belum ada pesan. Ketik / di peta untuk chat sekitar.
              </p>
            ) : (
              roomMessages.map((msg) => (
                <div key={msg.id} className="rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] px-2.5 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#20A46B]">
                      {msg.displayName}
                      {msg.scope === "global" && (
                        <span className="ml-1 text-[10px] text-amber-600">[Global]</span>
                      )}
                      {msg.scope === "nearby" && (
                        <span className="ml-1 text-[10px] text-[#4F56DF]">[Sekitar]</span>
                      )}
                    </span>
                    <span className="text-[10px] text-[#747D89]">
                      {new Date(msg.createdAt).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="mt-0.5 break-words text-[#20262E]">
                    {renderFormattedText(msg.text)}
                  </p>
                </div>
              ))
            )}
          </div>

          {chatError && <p className="px-3.5 pb-1 text-[11px] text-rose-400">{chatError}</p>}

          <form
            onSubmit={onSendRoomChat}
            className="flex items-center gap-2 border-t border-[#E7E9ED] p-2.5"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => onChatInputChange(e.target.value)}
              maxLength={500}
              placeholder="Tulis pesan..."
              className="flex-1 rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] px-3 py-2 text-xs text-[#20262E] placeholder:text-[#9AA2AC] focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-[#20262E] hover:bg-emerald-500"
            >
              Kirim
            </button>
          </form>
        </>
      ) : threadParent ? (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E7E9ED] bg-[#F7F8FA] px-3 py-2 text-xs">
            <span className="font-semibold text-[#4F56DF]">
              Thread · {threadParent.sender.displayName}
            </span>
            <button
              type="button"
              onClick={() => setThreadParent(null)}
              className="text-[#747D89] hover:text-[#20262E]"
            >
              ← Kembali
            </button>
          </div>
          <div className="border-b border-[#E7E9ED] px-3 py-2 text-xs text-[#20262E]">
            {renderFormattedText(threadParent.text)}
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto px-3 py-2 text-xs">
            {threadReplies.map((r) => (
              <div key={r.id} className="rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] px-2.5 py-1.5">
                <div className="font-semibold text-[#4F56DF]">{r.sender.displayName}</div>
                <div className="mt-0.5 text-[#20262E]">{renderFormattedText(r.text)}</div>
              </div>
            ))}
          </div>
          <form onSubmit={handleSendThread} className="flex gap-2 border-t border-[#E7E9ED] p-2.5">
            <input
              value={threadInput}
              onChange={(e) => setThreadInput(e.target.value)}
              placeholder="Balas di thread..."
              className="flex-1 rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] px-3 py-1.5 text-xs text-[#20262E]"
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-[#20262E]"
            >
              Balas
            </button>
          </form>
        </div>
      ) : (
        <>
          {/* Channel / DM selector & search */}
          <div className="space-y-1.5 border-b border-[#E7E9ED] px-3 py-2">
            {tab === "channels" ? (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {channels.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChannelId(ch.id)}
                    className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                      activeChannelId === ch.id
                        ? "bg-[#4F56DF] text-white"
                        : "bg-[#F1F3F5] text-[#747D89] hover:text-[#20262E]"
                    }`}
                  >
                    {ch.isPrivate ? "🔒" : "#"} {ch.slug}
                  </button>
                ))}
                <input
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleCreateChannel();
                    }
                  }}
                  placeholder="+channel"
                  className="w-20 shrink-0 rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] px-2 py-1 text-[11px] text-[#20262E]"
                />
              </div>
            ) : (
              <select
                value={activeDmUserId ?? ""}
                onChange={(e) => setActiveDmUserId(e.target.value)}
                className="w-full rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] px-2.5 py-1.5 text-xs text-[#20262E]"
              >
                {colleagues.map((c) => (
                  <option key={c.id} value={c.id}>
                    DM: {c.displayName} {c.jobTitle ? `(${c.jobTitle})` : ""}
                  </option>
                ))}
              </select>
            )}
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Cari pesan..."
              className="w-full rounded-lg border border-[#E7E9ED] bg-slate-950 px-2.5 py-1 text-[11px] text-[#20262E] placeholder:text-[#9AA2AC]"
            />
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto px-3 py-2 text-xs">
            {messages.length === 0 ? (
              <p className="py-6 text-center text-[#9AA2AC]">Belum ada pesan tersimpan.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#4F56DF]">
                      {m.sender.id === selfUserId ? "Kamu" : m.sender.displayName}
                    </span>
                    <span className="text-[10px] text-[#747D89]">
                      {new Date(m.createdAt).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="mt-1 break-words text-[#20262E]">
                    {renderFormattedText(m.text)}
                  </p>
                  {m.attachmentUrl && (
                    <a
                      href={m.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-[11px] text-sky-400 underline"
                    >
                      📎 Lampiran
                    </a>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {["👍", "❤️", "🎉"].map((em) => {
                      const count = m.reactions?.[em]?.length ?? 0;
                      return (
                        <button
                          key={em}
                          type="button"
                          onClick={() => void handleReact(m.id, em)}
                          className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                            count > 0
                              ? "bg-[#4F56DF]/15 text-[#4F56DF]"
                              : "bg-white text-[#747D89] hover:text-[#20262E]"
                          }`}
                        >
                          {em} {count > 0 ? count : ""}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => void loadThread(m)}
                      className="ml-auto text-[10px] text-[#747D89] hover:text-[#4F56DF]"
                    >
                      💬 Thread ({m._count?.replies ?? 0})
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {showAttach && (
            <div className="border-t border-[#E7E9ED] px-3 py-1.5">
              <input
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
                placeholder="Tempel tautan lampiran (https://...)"
                className="w-full rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] px-2.5 py-1 text-[11px] text-[#20262E]"
              />
            </div>
          )}

          <form
            onSubmit={handleSendPersistent}
            className="flex items-center gap-1.5 border-t border-[#E7E9ED] p-2.5"
          >
            <button
              type="button"
              onClick={() => setShowAttach((v) => !v)}
              title="Lampirkan tautan"
              className="rounded-lg border border-[#E7E9ED] bg-[#F7F8FA] px-2.5 py-2 text-xs text-[#747D89] hover:bg-[#F1F3F5]"
            >
              📎
            </button>
            <input
              value={newMsgText}
              onChange={(e) => setNewMsgText(e.target.value)}
              placeholder="Markdown **tebal**, @nama, #channel..."
              className="flex-1 rounded-xl border border-[#E7E9ED] bg-[#F7F8FA] px-3 py-2 text-xs text-[#20262E] placeholder:text-[#9AA2AC]"
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-[#20262E] hover:bg-indigo-500"
            >
              Kirim
            </button>
          </form>
        </>
      )}
    </div>
  );
}
