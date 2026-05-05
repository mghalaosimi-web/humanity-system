"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export default function GlobalSearchBar() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Debounce hook logic inline for simplicity
  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      return;
    }

    setLoading(true);
    const delayDebounceFn = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&limit=4`);
        if (res.ok) {
          const json = await res.json();
          setResults(json.data);
        }
      } catch (err) {
        console.error("Search failed");
      } finally {
        setLoading(false);
      }
    }, 400); // 400ms debounce

    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  const handleSelect = (url: string) => {
    setIsOpen(false);
    setQuery("");
    router.push(url);
  };

  const hasResults = results && results.all && results.all.length > 0;

  return (
    <div ref={wrapperRef} className="relative w-full max-w-md ml-auto">
      <div className="relative">
        <input
          type="text"
          placeholder="بحث شامل... (مثال: patient:أحمد أو 777)"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          className="w-full bg-slate-800/80 border border-white/10 rounded-full px-5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500 focus:bg-slate-800 transition-all shadow-inner"
        />
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
          {loading ? (
            <svg className="animate-spin h-4 w-4 text-sky-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          )}
        </div>
      </div>

      {isOpen && query.trim().length > 0 && (
        <div className="absolute top-full mt-2 w-full bg-slate-800 border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-50 animate-fade-in">
          {loading && !results ? (
            <div className="p-4 text-center text-sm text-slate-400">جارٍ البحث...</div>
          ) : !hasResults ? (
            <div className="p-4 text-center text-sm text-slate-400">لا توجد نتائج مطابقة</div>
          ) : (
            <div className="max-h-[70vh] overflow-y-auto custom-scrollbar">
              
              {results.patients && results.patients.length > 0 && (
                <div className="border-b border-white/5 last:border-0">
                  <div className="bg-slate-900/50 px-4 py-2 text-xs font-bold text-sky-400 uppercase tracking-wider">مرضى</div>
                  {results.patients.map((r: any) => (
                    <button key={r.id} onClick={() => handleSelect(r.actionUrl)} className="w-full text-right px-4 py-3 hover:bg-white/5 transition-colors group flex flex-col">
                      <span className="font-bold text-white group-hover:text-sky-400">{r.title}</span>
                      <span className="text-xs text-slate-400 mt-1">{r.description}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.cases && results.cases.length > 0 && (
                <div className="border-b border-white/5 last:border-0">
                  <div className="bg-slate-900/50 px-4 py-2 text-xs font-bold text-emerald-400 uppercase tracking-wider">حالات طبية</div>
                  {results.cases.map((r: any) => (
                    <button key={r.id} onClick={() => handleSelect(r.actionUrl)} className="w-full text-right px-4 py-3 hover:bg-white/5 transition-colors group flex flex-col">
                      <span className="font-bold text-white group-hover:text-emerald-400">{r.title}</span>
                      <span className="text-xs text-slate-400 mt-1">{r.description}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.finance && results.finance.length > 0 && (
                <div className="border-b border-white/5 last:border-0">
                  <div className="bg-slate-900/50 px-4 py-2 text-xs font-bold text-amber-400 uppercase tracking-wider">مالية واعتمادات</div>
                  {results.finance.map((r: any) => (
                    <button key={r.id} onClick={() => handleSelect(r.actionUrl)} className="w-full text-right px-4 py-3 hover:bg-white/5 transition-colors group flex flex-col">
                      <span className="font-bold text-white group-hover:text-amber-400">{r.title}</span>
                      <span className="text-xs text-slate-400 mt-1">{r.description}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.pharmacy && results.pharmacy.length > 0 && (
                <div className="border-b border-white/5 last:border-0">
                  <div className="bg-slate-900/50 px-4 py-2 text-xs font-bold text-rose-400 uppercase tracking-wider">صيدلية</div>
                  {results.pharmacy.map((r: any) => (
                    <button key={r.id} onClick={() => handleSelect(r.actionUrl)} className="w-full text-right px-4 py-3 hover:bg-white/5 transition-colors group flex flex-col">
                      <span className="font-bold text-white group-hover:text-rose-400">{r.title}</span>
                      <span className="text-xs text-slate-400 mt-1">{r.description}</span>
                    </button>
                  ))}
                </div>
              )}
              
            </div>
          )}
        </div>
      )}
    </div>
  );
}
