"use client";

import { useState, useRef, useEffect } from "react";
import ProtectedPage from "@/components/layout/protected-page";
import { useCurrentUser } from "@/providers/current-user-provider";

export default function AssistantPage() {
  const { user } = useCurrentUser();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<{ q: string; a: any }[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, loading]);

  const askAssistant = async (text: string) => {
    if (!text.trim()) return;
    
    setLoading(true);
    // Add temporary optimistic UI
    const currentQuestion = text;
    setQuestion("");

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: currentQuestion }),
      });

      if (res.ok) {
        const json = await res.json();
        setHistory(prev => [...prev, { q: currentQuestion, a: json.data }]);
      } else {
        const err = await res.json();
        setHistory(prev => [...prev, { q: currentQuestion, a: { summary: err.error || "خطأ في الاتصال", numbers: [], details: "", relatedLinks: [], warnings: [] } }]);
      }
    } catch (e) {
      setHistory(prev => [...prev, { q: currentQuestion, a: { summary: "خطأ في الاتصال", numbers: [], details: "", relatedLinks: [], warnings: [] } }]);
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <ProtectedPage section="reports">
      <div className="mx-auto max-w-4xl py-8 flex flex-col h-[calc(100vh-80px)]">
        <div className="text-center mb-6 shrink-0">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 shadow-xl mb-4">
            <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h1 className="text-3xl font-black text-white">المساعد الذكي للأنظمة</h1>
          <p className="mt-2 text-slate-400">اسألني عن بيانات المرضى، التكاليف، الأدوية، أو أي معلومات إدارية وسأقوم بالبحث والتحليل من أجلك.</p>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-6 bg-slate-900 border border-white/10 rounded-3xl shadow-inner">
          {history.length === 0 && !loading && (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-4">
              <p>أمثلة لما يمكنك سؤاله:</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button onClick={() => askAssistant("ما حالة المريض أحمد؟")} className="bg-slate-800 px-4 py-2 rounded-full text-sm hover:bg-slate-700 transition">ما حالة المريض أحمد؟</button>
                <button onClick={() => askAssistant("كم تكلفة حالة 123؟")} className="bg-slate-800 px-4 py-2 rounded-full text-sm hover:bg-slate-700 transition">كم تكلفة حالة 123؟</button>
                <button onClick={() => askAssistant("ما المتبقي من اعتماد حالة 123؟")} className="bg-slate-800 px-4 py-2 rounded-full text-sm hover:bg-slate-700 transition">ما المتبقي من اعتماد حالة 123؟</button>
                <button onClick={() => askAssistant("أكثر الأدوية صرفًا")} className="bg-slate-800 px-4 py-2 rounded-full text-sm hover:bg-slate-700 transition">أكثر الأدوية صرفًا</button>
              </div>
            </div>
          )}

          {history.map((chat, idx) => (
            <div key={idx} className="space-y-4">
              {/* Question */}
              <div className="flex justify-end">
                <div className="bg-indigo-600 text-white p-4 rounded-2xl rounded-tl-none max-w-[80%] shadow-md">
                  {chat.q}
                </div>
              </div>

              {/* Answer */}
              <div className="flex justify-start">
                <div className="bg-slate-800 border border-white/10 p-5 rounded-3xl rounded-tr-none max-w-[90%] shadow-xl space-y-4">
                  <p className="text-white font-bold leading-relaxed">{chat.a.summary}</p>
                  
                  {chat.a.numbers && chat.a.numbers.length > 0 && (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {chat.a.numbers.map((num: any, i: number) => (
                        <div key={i} className="bg-slate-900 p-3 rounded-xl border border-white/5 text-center">
                          <div className="text-xs text-slate-400 mb-1">{num.label}</div>
                          <div className="text-xl font-black text-sky-400">{num.value.toLocaleString()}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {chat.a.details && (
                    <div className="text-slate-300 text-sm bg-slate-900/50 p-4 rounded-xl border border-white/5 whitespace-pre-wrap leading-relaxed">
                      {chat.a.details}
                    </div>
                  )}

                  {chat.a.warnings && chat.a.warnings.length > 0 && (
                    <div className="space-y-2">
                      {chat.a.warnings.map((w: string, i: number) => (
                        <div key={i} className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-3 rounded-xl text-sm font-bold flex items-center gap-2">
                          <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                          </svg>
                          {w}
                        </div>
                      ))}
                    </div>
                  )}

                  {chat.a.relatedLinks && chat.a.relatedLinks.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                      {chat.a.relatedLinks.map((link: any, i: number) => (
                        <a key={i} href={link.url} className="text-xs bg-sky-500/10 text-sky-400 hover:bg-sky-500 hover:text-white transition px-3 py-1.5 rounded-lg border border-sky-500/20">
                          {link.title} &rarr;
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-slate-800 p-4 rounded-2xl rounded-tr-none flex items-center gap-3">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-sky-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-2 h-2 bg-sky-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-2 h-2 bg-sky-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
                <span className="text-slate-400 text-sm font-bold">يقوم المساعد بتحليل البيانات...</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <div className="mt-4 shrink-0 flex items-center gap-2">
          <input
            type="text"
            placeholder="اسأل المساعد... (مثال: كم تكلفة حالة 123)"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && askAssistant(question)}
            className="flex-1 bg-slate-900 border border-white/20 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all shadow-xl text-lg"
          />
          <button
            onClick={() => askAssistant(question)}
            disabled={loading || !question.trim()}
            className="bg-sky-500 hover:bg-sky-400 text-white p-4 rounded-2xl transition-all shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="w-7 h-7 rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
      </div>
    </ProtectedPage>
  );
}
