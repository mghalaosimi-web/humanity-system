"use client";

import { useState, useEffect, useRef } from "react";
import ProtectedPage from "@/components/layout/protected-page";
import { useCurrentUser } from "@/providers/current-user-provider";
import AttachmentUploader from "@/components/attachments/AttachmentUploader";

export default function ChatPage() {
  const { user } = useCurrentUser();
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConversation, setActiveConversation] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchConversations();
  }, []);

  useEffect(() => {
    if (activeConversation) {
      fetchMessages(activeConversation.id);
    }
  }, [activeConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const fetchConversations = async () => {
    try {
      const res = await fetch("/api/chat/conversations");
      if (res.ok) {
        const json = await res.json();
        setConversations(json.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async (convId: number) => {
    try {
      const res = await fetch(`/api/chat/messages?conversationId=${convId}&limit=50`);
      if (res.ok) {
        const json = await res.json();
        setMessages(json.data.data || json.data);
      }
    } catch (e) {
      console.error(e);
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

      if (res.ok) {
        const json = await res.json();
        setMessages((prev) => [...prev, json.data]);
        setText("");
      }
    } catch (e) {
      console.error(e);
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
          message: "مرفق: " + attachment.originalName,
          type: "file",
          attachmentId: attachment.id,
          fileUrl: attachment.fileUrl,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        setMessages((prev) => [...prev, json.data]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  if (!user) return null;

  return (
    <ProtectedPage section="chat">
      <div className="mx-auto max-w-6xl py-4 h-[calc(100vh-80px)]">
        <div className="flex h-full bg-slate-900 border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
          {/* Sidebar */}
          <div className="w-1/3 border-l border-white/10 flex flex-col bg-slate-950">
            <div className="p-6 border-b border-white/10 bg-slate-900">
              <h2 className="text-xl font-bold text-white">المحادثات</h2>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2">
              {loading ? (
                <div className="text-sky-400 text-sm font-bold text-center animate-pulse">جارٍ التحميل...</div>
              ) : conversations.length === 0 ? (
                <div className="text-slate-500 text-sm text-center py-10">لا توجد محادثات.</div>
              ) : (
                conversations.map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => setActiveConversation(conv)}
                    className={`w-full text-right p-4 rounded-xl transition-all border ${
                      activeConversation?.id === conv.id
                        ? "bg-sky-500/10 border-sky-500/50"
                        : "bg-slate-900 border-white/5 hover:border-white/20"
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-white truncate pr-2">{conv.name || "محادثة"}</span>
                      {conv.unreadCount > 0 && (
                        <span className="bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate">{conv.lastMessage || "لا توجد رسائل"}</p>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Chat Window */}
          <div className="flex-1 flex flex-col bg-slate-900 relative">
            {activeConversation ? (
              <>
                <div className="p-6 border-b border-white/10 bg-slate-800/50 flex justify-between items-center shadow-md z-10">
                  <h3 className="text-lg font-bold text-white">{activeConversation.name}</h3>
                  <span className="px-3 py-1 bg-white/5 text-slate-300 text-xs font-bold rounded-full">
                    {activeConversation.type === "case" ? "حالة" : "مباشرة"}
                  </span>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                  {messages.map((msg: any) => {
                    const isMe = msg.senderId === user.id;
                    return (
                      <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                        <span className="text-[10px] text-slate-500 mb-1">{msg.sender?.name || "مجهول"}</span>
                        <div
                          className={`max-w-[70%] p-4 rounded-2xl ${
                            isMe ? "bg-sky-500 text-white rounded-tl-none" : "bg-slate-800 text-slate-200 rounded-tr-none border border-white/5"
                          }`}
                        >
                          {msg.type === "file" || msg.type === "image" ? (
                            <div className="flex items-center gap-3">
                              <svg className="w-8 h-8 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                              </svg>
                              <a href={msg.fileUrl || "#"} target="_blank" rel="noreferrer" className="underline font-bold text-sm">
                                {msg.message}
                              </a>
                            </div>
                          ) : (
                            <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 mt-1">
                          {new Date(msg.createdAt).toLocaleTimeString("ar-YE", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                <div className="p-4 border-t border-white/10 bg-slate-950 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="اكتب رسالتك هنا..."
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                      className="flex-1 bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-sky-500 transition-colors"
                    />
                    <button
                      onClick={sendMessage}
                      className="bg-sky-500 hover:bg-sky-400 text-white p-3 rounded-xl transition-colors shrink-0"
                    >
                      <svg className="w-5 h-5 rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                      </svg>
                    </button>
                  </div>

                  <div className="pt-3 border-t border-white/5">
                    <details className="group">
                      <summary className="text-xs text-slate-400 cursor-pointer hover:text-sky-400 flex items-center gap-1 font-bold">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                        </svg>
                        إرفاق ملف أو صورة
                      </summary>
                      <div className="mt-3">
                        <AttachmentUploader
                          module="chat"
                          entityId={activeConversation.id.toString()}
                          category="other"
                          onUploadSuccess={handleAttachmentUpload}
                        />
                      </div>
                    </details>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 space-y-4">
                <svg className="w-20 h-20 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <p>اختر محادثة من القائمة للبدء</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </ProtectedPage>
  );
}
