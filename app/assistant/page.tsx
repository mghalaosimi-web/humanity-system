"use client";

import { useEffect, useRef, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";

type AssistantAnswer = {
  summary: string;
  numbers?: Array<{ label: string; value: number }>;
  details?: string;
  relatedLinks?: Array<{ title: string; url: string }>;
  warnings?: string[];
};

export default function AssistantPage() {
  const toast = useToast();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<{ q: string; a: AssistantAnswer }[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, loading]);

  const askAssistant = async (text: string) => {
    if (!text.trim()) return;

    setLoading(true);
    const currentQuestion = text.trim();
    setQuestion("");

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: currentQuestion }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "تعذر الوصول إلى المساعد.");
      }

      setHistory((prev) => [...prev, { q: currentQuestion, a: json.data }]);
    } catch (askError) {
      const fallback = {
        summary:
          askError instanceof Error ? askError.message : "تعذر الوصول إلى المساعد.",
        numbers: [],
        details: "",
        relatedLinks: [],
        warnings: ["تعذر إكمال الطلب الحالي."],
      };
      setHistory((prev) => [...prev, { q: currentQuestion, a: fallback }]);
      toast.error("فشل الاستعلام", fallback.summary);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ProtectedPage section="reports">
      <div className="page-shell space-y-6">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">المساعد الذكي</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">مساعد التحليل الداخلي</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            اسأل عن الحالات أو المالية أو الأدوية، وسيعرض المساعد إجابة منظمة داخل نفس واجهة النظام.
          </p>
        </section>

        <section className="glass-panel flex min-h-[65vh] flex-col p-4">
          <div className="flex-1 space-y-6 overflow-y-auto">
            {history.length === 0 && !loading ? (
              <EmptyState
                title="ابدأ أول استعلام"
                description="جرّب سؤالًا عن حالة، اعتماد، مصروف، أو دواء."
              />
            ) : (
              history.map((chat, idx) => (
                <div key={idx} className="space-y-4">
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl bg-[var(--accent)] px-5 py-4 text-sm font-black text-slate-950">
                      {chat.q}
                    </div>
                  </div>

                  <div className="rounded-[1.75rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5">
                    <p className="font-black leading-8">{chat.a.summary}</p>

                    {chat.a.numbers?.length ? (
                      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {chat.a.numbers.map((num, i) => (
                          <div key={i} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] p-4 text-center">
                            <div className="text-sm text-[var(--muted)]">{num.label}</div>
                            <div className="mt-2 text-2xl font-black text-[var(--accent)]">{num.value.toLocaleString("ar-YE")}</div>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {chat.a.details ? (
                      <div className="mt-4 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] p-4 text-sm leading-8 text-[var(--muted)] whitespace-pre-wrap">
                        {chat.a.details}
                      </div>
                    ) : null}

                    {chat.a.warnings?.length ? (
                      <div className="mt-4 space-y-2">
                        {chat.a.warnings.map((warning, i) => (
                          <div key={i} className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm font-black text-rose-200">
                            {warning}
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {chat.a.relatedLinks?.length ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {chat.a.relatedLinks.map((link, i) => (
                          <a
                            key={i}
                            href={link.url}
                            className="rounded-xl border border-[var(--accent)]/30 px-3 py-2 text-xs font-black text-[var(--accent)] transition hover:bg-[var(--accent)]/10"
                          >
                            {link.title}
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))
            )}

            {loading ? (
              <div className="rounded-[1.75rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5 text-sm font-black text-[var(--muted)]">
                جارٍ تحليل البيانات...
              </div>
            ) : null}

            <div ref={bottomRef} />
          </div>

          <div className="mt-4 border-t border-[var(--border-color)] pt-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                placeholder="اكتب سؤالك هنا..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void askAssistant(question)}
                className="flex-1 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 outline-none transition focus:border-[var(--accent)]/60"
              />
              <button
                type="button"
                disabled={loading || !question.trim()}
                onClick={() => void askAssistant(question)}
                className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60"
              >
                إرسال
              </button>
            </div>
          </div>
        </section>
      </div>
    </ProtectedPage>
  );
}
