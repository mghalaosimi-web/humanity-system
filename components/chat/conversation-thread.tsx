"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type ChatUser = {
  id: number;
  name: string;
  role: string;
};

type ChatAttachment = {
  id: number;
  originalName?: string | null;
  fileUrl?: string | null;
  mimeType?: string | null;
  fileKind?: string | null;
  fileName?: string | null;
};

type Message = {
  id: number;
  message: string;
  type: string;
  createdAt: string;
  senderId: number;
  isRead: boolean;
  fileUrl?: string | null;
  sender: ChatUser;
  attachment?: ChatAttachment | null;
};

type ConversationThreadProps = {
  conversationId: number | null;
  conversationName?: string | null;
  currentUserId?: number;
  emptyLabel: string;
  onConversationActivity?: () => Promise<void> | void;
};

export default function ConversationThread({
  conversationId,
  conversationName,
  currentUserId,
  emptyLabel,
  onConversationActivity,
}: ConversationThreadProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchMessages = useCallback(
    async (options?: { append?: boolean; cursor?: number | null }) => {
      if (!conversationId) return;

      const append = options?.append ?? false;
      const cursor = options?.cursor;

      if (append) {
        setLoadingMore(true);
      } else {
        setMessagesLoading(true);
      }

      try {
        const query = new URLSearchParams({
          conversationId: String(conversationId),
          limit: "20",
        });

        if (cursor) {
          query.set("cursor", String(cursor));
        }

        const response = await fetch(`/api/chat/messages?${query.toString()}`, {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          data?: Message[];
          nextCursor?: number | null;
          error?: string;
        };

        if (!response.ok) {
          throw new Error(payload.error || "فشل تحميل الرسائل");
        }

        const loadedMessages = payload.data ?? [];
        setMessages((current) => (append ? [...loadedMessages, ...current] : loadedMessages));
        setNextCursor(payload.nextCursor ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "فشل تحميل الرسائل");
      } finally {
        setMessagesLoading(false);
        setLoadingMore(false);
      }
    },
    [conversationId],
  );

  useEffect(() => {
    if (!conversationId) {
      return;
    }

    const timerId = window.setTimeout(() => {
      void fetchMessages();
    }, 0);

    return () => window.clearTimeout(timerId);
  }, [conversationId, fetchMessages]);

  useEffect(() => {
    const eventSource = new EventSource("/api/chat/stream");

    eventSource.onmessage = (event) => {
      if (!conversationId) return;

      const payload = JSON.parse(event.data) as {
        type?: string;
        conversationId?: number;
      };

      if (payload.type === "message" && payload.conversationId === conversationId) {
        void fetchMessages();
        if (onConversationActivity) {
          void onConversationActivity();
        }
      }

      if (payload.type === "conversation" && onConversationActivity) {
        void onConversationActivity();
      }
    };

    return () => {
      eventSource.close();
    };
  }, [conversationId, fetchMessages, onConversationActivity]);

  const uploadAttachment = useCallback(async () => {
    if (!conversationId || !selectedFile) return null;

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("module", "chat");
    formData.append("entityType", "conversation");
    formData.append("entityId", String(conversationId));
    formData.append("entityName", conversationName || "محادثة");
    formData.append("category", selectedFile.type.startsWith("image/") ? "chat-image" : "chat-file");
    formData.append("notes", "chat attachment");
    formData.append("isPrimary", "false");

    const response = await fetch("/api/attachments/upload", {
      method: "POST",
      body: formData,
    });
    const payload = (await response.json()) as { data?: { id: number }; error?: string };

    if (!response.ok || !payload.data) {
      throw new Error(payload.error || "فشل رفع المرفق");
    }

    return payload.data.id;
  }, [conversationId, conversationName, selectedFile]);

  const handleSend = useCallback(async () => {
    if (!conversationId || (!newMessage.trim() && !selectedFile)) return;

    setSending(true);
    setError("");

    try {
      const attachmentId = await uploadAttachment();
      const response = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          message: newMessage,
          type: selectedFile?.type.startsWith("image/") ? "image" : selectedFile ? "file" : "text",
          attachmentId: attachmentId ?? undefined,
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "فشل إرسال الرسالة");
      }

      setNewMessage("");
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await fetchMessages();
      if (onConversationActivity) {
        await onConversationActivity();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل إرسال الرسالة");
    } finally {
      setSending(false);
    }
  }, [conversationId, fetchMessages, newMessage, onConversationActivity, selectedFile, uploadAttachment]);

  const canSend = useMemo(
    () => Boolean(conversationId && (newMessage.trim() || selectedFile) && !sending),
    [conversationId, newMessage, selectedFile, sending],
  );

  if (!conversationId) {
    return (
      <div className="flex min-h-[24rem] items-center justify-center rounded-2xl border border-dashed border-white/10 text-center text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      ) : null}

      <div className="rounded-[2rem] border border-white/10 bg-slate-950/30 p-4">
        {nextCursor ? (
          <div className="mb-4 flex justify-center">
            <button
              type="button"
              onClick={() => void fetchMessages({ append: true, cursor: nextCursor })}
              disabled={loadingMore}
              className="rounded-xl border border-white/10 px-4 py-2 text-sm font-bold text-slate-300 transition hover:border-sky-500/40 hover:text-white disabled:opacity-50"
            >
              {loadingMore ? "جارٍ التحميل..." : "تحميل رسائل أقدم"}
            </button>
          </div>
        ) : null}

        <div className="max-h-[30rem] space-y-3 overflow-y-auto">
          {messagesLoading ? (
            <div className="py-10 text-center text-slate-400">جارٍ تحميل الرسائل...</div>
          ) : messages.length === 0 ? (
            <div className="py-10 text-center text-slate-400">لا توجد رسائل بعد.</div>
          ) : (
            messages.map((message) => {
              const mine = message.senderId === currentUserId;
              const attachmentUrl = message.attachment?.fileUrl || message.fileUrl;

              return (
                <div key={message.id} className={`flex ${mine ? "justify-start" : "justify-end"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      mine ? "bg-sky-500/15 text-white" : "bg-white/8 text-slate-100"
                    }`}
                  >
                    <div className="mb-1 flex items-center gap-2">
                      <p className="text-xs font-bold text-slate-300">{message.sender.name}</p>
                      <span className="text-[11px] text-slate-500">{message.sender.role}</span>
                    </div>

                    <p className="whitespace-pre-wrap text-sm leading-7">{message.message}</p>

                    {attachmentUrl ? (
                      <a
                        href={attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-flex rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-sky-300 transition hover:border-sky-400/50"
                      >
                        {message.type === "image" ? "فتح الصورة" : "فتح المرفق"}
                        {message.attachment?.originalName ? ` - ${message.attachment.originalName}` : ""}
                      </a>
                    ) : null}

                    <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
                      <span>{new Date(message.createdAt).toLocaleString("ar-YE")}</span>
                      {mine ? <span>{message.isRead ? "مقروء" : "مرسل"}</span> : null}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="rounded-[2rem] border border-white/10 bg-slate-950/40 p-4">
        {selectedFile ? (
          <div className="mb-3 flex items-center justify-between rounded-2xl border border-sky-500/20 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
            <span>{selectedFile.name}</span>
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                if (fileInputRef.current) {
                  fileInputRef.current.value = "";
                }
              }}
              className="rounded-xl border border-sky-400/20 px-3 py-1 text-xs font-bold"
            >
              إزالة
            </button>
          </div>
        ) : null}

        <div className="flex flex-col gap-3">
          <textarea
            rows={3}
            value={newMessage}
            onChange={(event) => setNewMessage(event.target.value)}
            placeholder="اكتب رسالتك هنا..."
            className="min-h-[5.5rem] rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-sky-500"
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-bold text-slate-300 transition hover:border-sky-500/40">
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx"
                onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
              />
              إرسال ملف
            </label>

            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={!canSend}
              className="rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? "جارٍ الإرسال..." : "إرسال"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
