"use client";

import { useState, useEffect, useRef } from "react";
import { useCurrentUser } from "@/providers/current-user-provider";
import AttachmentUploader from "@/components/attachments/AttachmentUploader";

export default function CaseChatTab({ caseId }: { caseId: number }) {
  const { user } = useCurrentUser();
  const [conversation, setConversation] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    initCaseChat();
  }, [caseId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const initCaseChat = async () => {
    try {
      // Create or get case conversation
      const res = await fetch("/api/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "case", caseId, userIds: [] })
      });
      
      if (res.ok) {
        const json = await res.json();
        setConversation(json.data);
        fetchMessages(json.data.id);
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
    if (!text.trim() || !conversation) return;

    try {
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: conversation.id,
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
    if (!conversation) return;

    try {
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: conversation.id,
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

  if (!user || loading) return <div className="text-center py-10 text-sky-400 font-bold animate-pulse">جارٍ تهيئة المحادثة...</div>;

  return (
    <div className="flex flex-col bg-slate-900 border border-white/10 rounded-2xl overflow-hidden h-[600px]">
      <div className="p-4 border-b border-white/10 bg-slate-800/50 flex justify-between items-center">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <svg className="w-5 h-5 text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
          </svg>
          فريق نقاش الحالة
        </h3>
        <span className="px-2 py-1 bg-white/5 text-slate-300 text-xs rounded-lg">خاص بالفريق الطبي</span>
      </div>
      
      <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
        {messages.length === 0 ? (
          <div className="text-center py-10 text-slate-500">لا توجد رسائل بعد. كن أول من يبدأ النقاش.</div>
        ) : (
          messages.map((msg: any) => {
            const isMe = msg.senderId === user.id;
            return (
              <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                <span className="text-[10px] text-slate-500 mb-1">{msg.sender?.name || "مجهول"}</span>
                <div
                  className={`max-w-[80%] p-4 rounded-2xl ${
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
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t border-white/10 bg-slate-950 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="اكتب رسالتك لفريق الحالة..."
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

        <div className="pt-2 border-t border-white/5">
          <details className="group">
            <summary className="text-xs text-slate-400 cursor-pointer hover:text-sky-400 flex items-center gap-1 font-bold">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
              </svg>
              إرفاق ملف أو صورة
            </summary>
            <div className="mt-3">
              <AttachmentUploader
                module="cases"
                entityId={caseId.toString()}
                category="other"
                onUploadSuccess={handleAttachmentUpload}
              />
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
