"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function QuickAssistantBox() {
  const [question, setQuestion] = useState("");
  const router = useRouter();

  const handleAsk = () => {
    if (!question.trim()) return;
    // We navigate to /assistant, we could pass the question in query, but for now we just redirect
    router.push(`/assistant`);
  };

  return (
    <div className="bg-gradient-to-br from-indigo-900 to-slate-900 border border-white/10 p-6 rounded-3xl shadow-2xl flex flex-col relative overflow-hidden">
      <div className="absolute -top-10 -right-10 w-40 h-40 bg-sky-500/20 blur-3xl rounded-full pointer-events-none"></div>
      
      <div className="flex items-center gap-4 mb-4 z-10">
        <div className="w-12 h-12 rounded-full bg-sky-500/20 flex items-center justify-center border border-sky-500/30">
          <svg className="w-6 h-6 text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <div>
          <h3 className="text-xl font-bold text-white">المساعد الذكي (AI)</h3>
          <p className="text-xs text-slate-400">اسألني لأحلل لك البيانات فوراً.</p>
        </div>
      </div>

      <div className="flex gap-2 z-10">
        <input 
          type="text" 
          placeholder="مثال: كم تكلفة حالة 123؟" 
          value={question}
          onChange={e => setQuestion(e.target.value)}
          onKeyDown={e => e.key === "Enter" && handleAsk()}
          className="flex-1 bg-slate-950/50 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-sky-500"
        />
        <button onClick={handleAsk} className="bg-sky-500 hover:bg-sky-400 text-white font-bold py-3 px-6 rounded-xl transition">
          اسأل
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 z-10">
        <span className="text-xs text-slate-500">اقتراحات:</span>
        <button onClick={() => router.push('/assistant')} className="text-xs bg-white/5 hover:bg-white/10 text-slate-300 px-2 py-1 rounded-md transition">ما حالة المريض فلان؟</button>
        <button onClick={() => router.push('/assistant')} className="text-xs bg-white/5 hover:bg-white/10 text-slate-300 px-2 py-1 rounded-md transition">المتبقي من الحالات</button>
      </div>
    </div>
  );
}
