"use client";

import { useEffect, useRef, useState } from "react";
import AttachmentUploader from "@/components/attachments/AttachmentUploader";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";

type Conversation = {
  id: number;
  name?: string | null;
  unreadCount?: number;
  lastMessage?: string | null;
  type?: string;
};

type Message = {
  id: number;
  senderId?: number;
  message: string;
  type?: string;
  fileUrl?: string | null;
  createdAt: string;
  sender?: { name?: string | null };
};

export default function ChatPage() {
  const toast = useToast();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void fetchConversations();
  }, []);

  useEffect(() => {
    if (activeConversation) {
      void fetchMessages(activeConversation.id);
    }
  }, [activeConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, messagesLoading]);

  const fetchConversations = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/chat/conversations");
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "تعذر تحميل المحادثات.");
      }
      setConversations(json.data ?? []);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "تعذر تحميل المحادثات.");
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async (convId: number) => {
    setMessagesLoading(true);
    try {
      const res = await fetch(`/api/chat/messages?conversationId=${convId}&limit=50`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "تعذر تحميل الرسائل.");
      }
      setMessages(json.data?.data || json.data || []);
    } catch (fetchError) {
      toast.error(
        "فشل تحميل الرسائل",
        fetchError instanceof Error ? fetchError.message : "تعذر تحميل الرسائل.",
      );
      setMessages([]);
    } finally {
      setMessagesLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!text.trim() || !activeConversation) return;

    try {
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConversation.id,
          message: text,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "تعذر إرسال الرسالة.");
      }

      setMessages((prev) => [...prev, json.data]);
      setText("");
    } catch (sendError) {
      toast.error(
        "فشل الإرسال",
        sendError instanceof Error ? sendError.message : "تعذر إرسال الرسالة.",
      );
    }
  };

  const handleAttachmentUpload = async (attachment: any) => {
    if (!activeConversation) return;

    try {
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConversation.id,
          message: `مرفق: ${attachment.originalName}`,
          type: "file",
          attachmentId: attachment.id,
          fileUrl: attachment.fileUrl,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "تعذر إرسال المرفق.");
      }

      setMessages((prev) => [...prev, json.data]);
    } catch (uploadError) {
      toast.error(
        "فشل إرسال المرفق",
        uploadError instanceof Error ? uploadError.message : "تعذر إرسال المرفق.",
      );
    }
  };

  return (
    <ProtectedPage section="chat">
      <div className="page-shell h-[calc(100vh-8rem)]">
        {loading ? (
          <LoadingBlock label="جارٍ تحميل المحادثات..." />
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">{error}</div>
        ) : (
          <div className="grid h-full gap-4 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="glass-panel flex min-h-0 flex-col overflow-hidden p-4">
              <h2 className="text-2xl font-black">المحادثات</h2>
              <div className="mt-4 flex-1 space-y-2 overflow-y-auto">
                {conversations.length === 0 ? (
                  <EmptyState title="لا توجد محادثات" description="ستظهر المحادثات هنا عند توفرها." />
                ) : (
                  conversations.map((conv) => (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => setActiveConversation(conv)}
                      className={`block w-full rounded-2xl border p-4 text-right transition ${
                        activeConversation?.id === conv.id
                          ? "border-[var(--accent)]/40 bg-[var(--surface-1)]"
                          : "border-[var(--border-color)] bg-[var(--surface-2)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-black">{conv.name || "محادثة"}</p>
                        {conv.unreadCount ? (
                          <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white">
                            {conv.unreadCount}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 text-sm text-[var(--muted)]">{conv.lastMessage || "لا توجد رسائل بعد."}</p>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="glass-panel flex min-h-0 flex-col overflow-hidden p-4">
              {!activeConversation ? (
                <EmptyState title="اختر محادثة" description="اختر محادثة من القائمة لعرض الرسائل." />
              ) : (
                <>
                  <div className="border-b border-[var(--border-color)] pb-4">
                    <h3 className="text-xl font-black">{activeConversation.name || "محادثة"}</h3>
                  </div>
                  <div className="mt-4 flex-1 space-y-4 overflow-y-auto">
                    {messagesLoading ? (
                      <LoadingBlock label="جارٍ تحميل الرسائل..." />
                    ) : messages.length === 0 ? (
                      <EmptyState title="لا توجد رسائل" description="ابدأ المحادثة بإرسال أول رسالة." />
                    ) : (
                      messages.map((msg) => (
                        <div key={msg.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                          <p className="text-xs text-[var(--muted)]">{msg.sender?.name || "مستخدم"}</p>
                          {msg.type === "file" || msg.type === "image" ? (
                            <a
                              href={msg.fileUrl || undefined}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-2 inline-block text-sm font-black text-[var(--accent)] underline"
                            >
                              {msg.message}
                            </a>
                          ) : (
                            <p className="mt-2 whitespace-pre-wrap text-sm">{msg.message}</p>
                          )}
                          <p className="mt-2 text-xs text-[var(--muted)]">
                            {new Date(msg.createdAt).toLocaleString("ar-YE")}
                          </p>
                        </div>
                      ))
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  <div className="mt-4 border-t border-[var(--border-color)] pt-4">
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <input
                        type="text"
                        placeholder="اكتب رسالتك هنا..."
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && void sendMessage()}
                        className="flex-1 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 outline-none transition focus:border-[var(--accent)]/60"
                      />
                      <button
                        type="button"
                        onClick={() => void sendMessage()}
                        className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950"
                      >
                        إرسال
                      </button>
                    </div>

                    <div className="mt-3">
                      <AttachmentUploader
                        module="chat"
                        entityId={String(activeConversation.id)}
                        category="other"
                        onUploadSuccess={handleAttachmentUpload}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </ProtectedPage>
  );
}
