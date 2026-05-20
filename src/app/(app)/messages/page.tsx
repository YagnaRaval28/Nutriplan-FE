"use client";

import {
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { toast } from "sonner";
import {
  MessageCircle,
  Send,
  Loader2,
  UserCircle2,
  WifiOff,
  PlusCircle,
  X,
} from "lucide-react";

import api from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { cn } from "@/lib/utils";

import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// ─── Types ─────────────────────────────────────────────────────────────────────

interface Conversation {
  id: string;
  other_user_id: string;
  other_user_name: string;
  last_message: string;
  unread_count: number;
  updated_at: string;
}

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  conversation_id: string;
}

interface NewConversationForm {
  receiver_id: string;
  receiver_name: string;
  content: string;
}

interface UserSearchResult {
  id: string;
  name: string;
  email: string;
  role: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86_400_000);

  if (diffDays === 0) {
    return d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) {
    return d.toLocaleDateString("en-US", { weekday: "short" });
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatFullTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

// ─── WS reconnect hook ──────────────────────────────────────────────────────

const WS_BASE =
  process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000/api/v1";

function useMessagingSocket(
  userId: string | undefined,
  onMessage: (msg: Message) => void
) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [connected, setConnected] = useState(false);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;
  const mountedRef = useRef(false);

  const connect = useCallback(() => {
    if (!userId || !mountedRef.current) return;
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("access_token")
        : null;
    const url = `${WS_BASE}/messages/ws/${userId}${token ? `?token=${token}` : ""}`;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!mountedRef.current) { ws.close(); return; }
      setConnected(true);
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
        reconnectTimer.current = null;
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as Message;
        onMessageRef.current(data);
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = () => {
      setConnected(false);
      if (mountedRef.current) {
        reconnectTimer.current = setTimeout(connect, 5000);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }, [userId]);

  useEffect(() => {
    mountedRef.current = true;
    // Small delay so StrictMode double-invoke cleanup doesn't abort the connection
    const t = setTimeout(connect, 50);
    return () => {
      mountedRef.current = false;
      clearTimeout(t);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        if (wsRef.current.readyState !== WebSocket.CLOSED) {
          wsRef.current.close();
        }
      }
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    };
  }, [connect]);

  return { connected };
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function MessagesPage() {
  const user = useAuthStore((s) => s.user);

  // ── State ───────────────────────────────────────────────────────────────────
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convsLoading, setConvsLoading] = useState(true);

  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [msgsLoading, setMsgsLoading] = useState(false);

  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);

  const [newDlgOpen, setNewDlgOpen] = useState(false);
  const [newForm, setNewForm] = useState<NewConversationForm>({
    receiver_id: "",
    receiver_name: "",
    content: "",
  });
  const [newSending, setNewSending] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [userResults, setUserResults] = useState<UserSearchResult[]>([]);
  const [userSearching, setUserSearching] = useState(false);
  const userDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const threadEndRef = useRef<HTMLDivElement>(null);

  // ── WebSocket ───────────────────────────────────────────────────────────────
  const { connected } = useMessagingSocket(user?.id, (incoming) => {
    // Update thread if currently open conversation matches
    setMessages((prev) => {
      const alreadyExists = prev.some((m) => m.id === incoming.id);
      if (alreadyExists) return prev;
      if (
        incoming.conversation_id === activeConvId ||
        incoming.sender_id === activeConv?.other_user_id
      ) {
        return [...prev, incoming];
      }
      return prev;
    });

    // Bump conversation list unread / last_message
    setConversations((prev) =>
      prev.map((c) => {
        if (
          c.id === incoming.conversation_id ||
          c.other_user_id === incoming.sender_id
        ) {
          const isActive = c.id === activeConvId;
          return {
            ...c,
            last_message: incoming.content,
            updated_at: incoming.created_at,
            unread_count: isActive ? 0 : c.unread_count + 1,
          };
        }
        return c;
      })
    );
  });

  // ── Auto-scroll ─────────────────────────────────────────────────────────────
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Fetch conversations ─────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setConvsLoading(true);
        const res = await api.get<Conversation[]>("/messages/conversations");
        if (!cancelled) setConversations(res.data ?? []);
      } catch {
        if (!cancelled) toast.error("Failed to load conversations");
      } finally {
        if (!cancelled) setConvsLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── Select conversation ─────────────────────────────────────────────────────
  async function selectConversation(conv: Conversation) {
    setActiveConvId(conv.id);
    setActiveConv(conv);
    setMessages([]);

    // Mark as read locally
    setConversations((prev) =>
      prev.map((c) => (c.id === conv.id ? { ...c, unread_count: 0 } : c))
    );

    try {
      setMsgsLoading(true);
      const res = await api.get<Message[]>(`/messages/${conv.id}`);
      setMessages(res.data ?? []);
    } catch {
      toast.error("Failed to load messages");
    } finally {
      setMsgsLoading(false);
    }
  }

  // ── Send message ────────────────────────────────────────────────────────────
  async function sendMessage() {
    if (!inputText.trim() || !activeConv) return;
    const content = inputText.trim();
    setInputText("");

    // Optimistic insert
    const optimistic: Message = {
      id: `opt-${Date.now()}`,
      sender_id: user?.id ?? "",
      receiver_id: activeConv.other_user_id,
      content,
      created_at: new Date().toISOString(),
      conversation_id: activeConv.id,
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      setSending(true);
      const res = await api.post<Message>("/messages", {
        receiver_id: activeConv.other_user_id,
        content,
      });
      // Replace optimistic with real
      setMessages((prev) =>
        prev.map((m) => (m.id === optimistic.id ? res.data : m))
      );
      // Update conversation list
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConv.id
            ? { ...c, last_message: content, updated_at: res.data.created_at }
            : c
        )
      );
    } catch {
      // Remove optimistic on failure
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setInputText(content);
      toast.error("Failed to send message");
    } finally {
      setSending(false);
    }
  }

  // ── User search for new conversation ───────────────────────────────────────
  function handleUserSearch(q: string) {
    setUserQuery(q);
    setNewForm((f) => ({ ...f, receiver_id: "", receiver_name: "" }));
    if (userDebounce.current) clearTimeout(userDebounce.current);
    if (!q.trim()) { setUserResults([]); return; }
    userDebounce.current = setTimeout(async () => {
      try {
        setUserSearching(true);
        const res = await api.get<UserSearchResult[]>(`/users/search?q=${encodeURIComponent(q.trim())}`);
        setUserResults(res.data ?? []);
      } catch {
        setUserResults([]);
      } finally {
        setUserSearching(false);
      }
    }, 300);
  }

  function selectUser(u: UserSearchResult) {
    setNewForm((f) => ({ ...f, receiver_id: u.id, receiver_name: u.name }));
    setUserQuery(u.name);
    setUserResults([]);
  }

  // ── New conversation ────────────────────────────────────────────────────────
  async function startNewConversation() {
    if (!newForm.receiver_id || !newForm.content.trim()) {
      toast.error("Please select a recipient and write a message");
      return;
    }
    try {
      setNewSending(true);
      const res = await api.post<Message>("/messages", {
        receiver_id: newForm.receiver_id,
        content: newForm.content.trim(),
      });
      toast.success("Message sent");
      setNewDlgOpen(false);
      setNewForm({ receiver_id: "", receiver_name: "", content: "" });
      setUserQuery("");
      setUserResults([]);

      // Refresh conversations
      const convsRes = await api.get<Conversation[]>("/messages/conversations");
      setConversations(convsRes.data ?? []);

      // Auto-open the new conversation
      const newConv = (convsRes.data ?? []).find(
        (c) => c.id === res.data.conversation_id
      );
      if (newConv) selectConversation(newConv);
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      const msg = typeof detail === "string" ? detail : "Failed to send message";
      toast.error(msg);
    } finally {
      setNewSending(false);
    }
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-0 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
      {/* ── Left panel: conversation list ──────────────────────────────────── */}
      <div className="flex w-full max-w-xs flex-shrink-0 flex-col border-r border-gray-100">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-green-600" />
            <h2 className="text-sm font-semibold text-gray-900">Messages</h2>
          </div>
          <div className="flex items-center gap-2">
            {!connected && (
              <span title="Disconnected" className="flex items-center">
                <WifiOff className="h-3.5 w-3.5 text-red-400" />
              </span>
            )}
            <button
              title="New Message"
              className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
              onClick={() => setNewDlgOpen(true)}
            >
              <PlusCircle className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto">
          {convsLoading ? (
            <div className="flex flex-col gap-3 p-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-3 animate-pulse">
                  <div className="h-10 w-10 rounded-full bg-gray-100 shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-24 rounded bg-gray-100" />
                    <div className="h-2.5 w-36 rounded bg-gray-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 px-4 text-center">
              <MessageCircle className="h-10 w-10 text-gray-200" />
              <p className="text-sm text-gray-400">No conversations yet.</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setNewDlgOpen(true)}
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Start a conversation
              </Button>
            </div>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConvId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3 text-left transition-colors",
                    isActive
                      ? "bg-green-50 border-r-2 border-green-500"
                      : "hover:bg-gray-50"
                  )}
                >
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarFallback className="bg-gray-100 text-gray-600 text-xs font-semibold">
                      {initials(conv.other_user_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={cn(
                          "text-sm truncate",
                          conv.unread_count > 0
                            ? "font-semibold text-gray-900"
                            : "font-medium text-gray-700"
                        )}
                      >
                        {conv.other_user_name}
                      </span>
                      <span className="text-[10px] text-gray-400 shrink-0">
                        {formatTime(conv.updated_at)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 mt-0.5">
                      <span className="text-xs text-gray-400 truncate">
                        {conv.last_message}
                      </span>
                      {conv.unread_count > 0 && (
                        <Badge className="h-4 min-w-[1rem] px-1 bg-green-500 text-white text-[10px] rounded-full flex items-center justify-center shrink-0">
                          {conv.unread_count > 99 ? "99+" : conv.unread_count}
                        </Badge>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ── Right panel: message thread ─────────────────────────────────────── */}
      <div className="flex flex-1 flex-col min-w-0">
        {!activeConv ? (
          /* Empty state */
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center px-6">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-50">
              <MessageCircle className="h-8 w-8 text-green-400" />
            </div>
            <div>
              <p className="text-base font-semibold text-gray-700">
                Select a conversation
              </p>
              <p className="text-sm text-gray-400 mt-1">
                Choose a conversation from the left or start a new one.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Thread header */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100">
              <Avatar className="h-9 w-9">
                <AvatarFallback className="bg-green-100 text-green-700 text-xs font-semibold">
                  {initials(activeConv.other_user_name)}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {activeConv.other_user_name}
                </p>
                <p
                  className={cn(
                    "text-[11px]",
                    connected ? "text-green-500" : "text-red-400"
                  )}
                >
                  {connected ? "Online" : "Reconnecting…"}
                </p>
              </div>
            </div>

            {/* Messages area */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
              {msgsLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-gray-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading messages…
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                  <UserCircle2 className="h-10 w-10 text-gray-200" />
                  <p className="text-sm text-gray-400">
                    No messages yet. Say hello!
                  </p>
                </div>
              ) : (
                <>
                  {messages.map((msg, idx) => {
                    // A message is "own" if it was NOT sent by the other participant.
                    // We use other_user_id from the conversation as the ground truth
                    // because user?.id can be undefined during rehydration.
                    const isOwn = String(msg.sender_id).toLowerCase() !== String(activeConv.other_user_id).toLowerCase();
                    const prevMsg = idx > 0 ? messages[idx - 1] : null;
                    const showDate =
                      !prevMsg ||
                      new Date(msg.created_at).toDateString() !==
                        new Date(prevMsg.created_at).toDateString();

                    return (
                      <div key={msg.id}>
                        {showDate && (
                          <div className="flex items-center gap-3 my-4">
                            <Separator className="flex-1" />
                            <span className="text-[11px] text-gray-400 shrink-0">
                              {new Date(msg.created_at).toLocaleDateString(
                                "en-US",
                                {
                                  weekday: "short",
                                  month: "short",
                                  day: "numeric",
                                }
                              )}
                            </span>
                            <Separator className="flex-1" />
                          </div>
                        )}
                        <div
                          className={cn(
                            "flex",
                            isOwn ? "justify-end" : "justify-start"
                          )}
                        >
                          <div
                            className={cn(
                              "max-w-[70%] rounded-2xl px-4 py-2.5",
                              isOwn
                                ? "bg-green-500 text-white rounded-br-sm"
                                : "bg-gray-100 text-gray-800 rounded-bl-sm"
                            )}
                          >
                            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                              {msg.content}
                            </p>
                            <p
                              className={cn(
                                "text-[10px] mt-1 text-right",
                                isOwn
                                  ? "text-green-100"
                                  : "text-gray-400"
                              )}
                            >
                              {formatFullTime(msg.created_at)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={threadEndRef} />
                </>
              )}
            </div>

            {/* Input area */}
            <div className="border-t border-gray-100 px-4 py-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
                className="flex items-center gap-2"
              >
                <Input
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Type a message…"
                  className="flex-1 bg-gray-50 border-gray-200 focus-visible:border-green-400 focus-visible:ring-green-100"
                  disabled={sending}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                />
                <Button
                  type="submit"
                  disabled={!inputText.trim() || sending}
                  className="bg-green-500 hover:bg-green-600 text-white border-0 px-3"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </form>
            </div>
          </>
        )}
      </div>

      {/* ── New Message Dialog ──────────────────────────────────────────────── */}
      <Dialog open={newDlgOpen} onOpenChange={setNewDlgOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Message</DialogTitle>
            <DialogDescription>Search for a user and send them a message.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600">
                Search Recipient
              </label>
              <div className="relative">
                <Input
                  placeholder="Search by name or email…"
                  value={userQuery}
                  onChange={(e) => handleUserSearch(e.target.value)}
                  autoComplete="off"
                />
                {newForm.receiver_name && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-green-600 font-medium">
                    ✓ {newForm.receiver_name}
                  </span>
                )}
                {(userSearching || userResults.length > 0) && (
                  <div className="absolute z-50 mt-1 w-full rounded-lg border border-gray-200 bg-white shadow-lg overflow-hidden">
                    {userSearching ? (
                      <div className="flex items-center gap-2 px-3 py-2 text-xs text-gray-400">
                        <Loader2 className="h-3 w-3 animate-spin" /> Searching…
                      </div>
                    ) : (
                      <ul>
                        {userResults.map((u) => (
                          <li key={u.id}>
                            <button
                              type="button"
                              className="w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center justify-between gap-2"
                              onClick={() => selectUser(u)}
                            >
                              <span className="text-sm font-medium text-gray-800">{u.name}</span>
                              <span className="text-xs text-gray-400 capitalize">{u.role}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600">
                Message
              </label>
              <textarea
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 resize-none"
                rows={3}
                placeholder="Write your message…"
                value={newForm.content}
                onChange={(e) =>
                  setNewForm((f) => ({ ...f, content: e.target.value }))
                }
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setNewDlgOpen(false);
                  setNewForm({ receiver_id: "", receiver_name: "", content: "" });
                  setUserQuery("");
                  setUserResults([]);
                }}
                disabled={newSending}
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </Button>
              <Button
                onClick={startNewConversation}
                disabled={
                  newSending ||
                  !newForm.receiver_id ||
                  !newForm.content.trim()
                }
                className="bg-green-500 hover:bg-green-600 text-white border-0"
              >
                {newSending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Sending…
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
