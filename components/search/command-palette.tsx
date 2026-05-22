"use client";

import { useState, useEffect, useRef, KeyboardEvent, ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { SearchResult } from "@/lib/search";

interface GroupedResults {
  patients: SearchResult[];
  cases: SearchResult[];
  finance: SearchResult[];
  pharmacy: SearchResult[];
  services: SearchResult[];
  prisoners: SearchResult[];
  users: SearchResult[];
  all: SearchResult[];
}

export default function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GroupedResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Listen for Ctrl+K / Cmd+K global shortcuts
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Reset search when opening/closing
  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setResults(null);
      setActiveIndex(0);
      // Delay focus slightly to ensure the modal transitions in
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Debounced search logic (400ms debounce)
  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      setActiveIndex(0);
      return;
    }

    setLoading(true);
    const delayDebounceFn = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&limit=20`);
        if (res.ok) {
          const json = await res.json();
          // Extract result categories safely from response
          const groupedData: GroupedResults = {
            patients: json.data?.patients || [],
            cases: json.data?.cases || [],
            finance: json.data?.finance || [],
            pharmacy: json.data?.pharmacy || [],
            services: json.data?.services || [],
            prisoners: json.data?.prisoners || [],
            users: json.data?.users || [],
            all: json.data?.all || [],
          };
          setResults(groupedData);
          setActiveIndex(0);
        }
      } catch (err) {
        console.error("Search failed:", err);
      } finally {
        setLoading(false);
      }
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  const handleSelect = (url: string) => {
    setIsOpen(false);
    setQuery("");
    router.push(url);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!results || !results.all || results.all.length === 0) return;

    const totalResults = results.all.length;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalResults);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + totalResults) % totalResults);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const selected = results.all[activeIndex];
      if (selected) {
        handleSelect(selected.actionUrl);
      }
    }
  };

  if (!isOpen) return null;

  const hasResults = results && results.all && results.all.length > 0;

  // Helpers to map item types to translations and theme colors
  const getTypeBadge = (type: string) => {
    switch (type) {
      case "patient":
        return { label: "مريض", color: "bg-sky-500/10 text-sky-400 border-sky-500/20" };
      case "prisoner":
        return { label: "نزيل", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" };
      case "case":
        return { label: "حالة", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" };
      case "finance":
        return { label: "مالية", color: "bg-purple-500/10 text-purple-400 border-purple-500/20" };
      case "pharmacy":
        return { label: "صيدلية", color: "bg-rose-500/10 text-rose-400 border-rose-500/20" };
      case "user":
        return { label: "موظف", color: "bg-teal-500/10 text-teal-400 border-teal-500/20" };
      default:
        return { label: "أخرى", color: "bg-slate-500/10 text-slate-400 border-slate-500/20" };
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 overflow-hidden" dir="rtl">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm transition-opacity duration-300 animate-fade-in"
        onClick={() => setIsOpen(false)}
      />

      {/* Main Container */}
      <div className="relative w-full max-w-2xl bg-[#081524] border border-white/10 rounded-2xl shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col max-h-[75vh] animate-[slide-down_0.2s_ease-out]">
        
        {/* Search Input Area */}
        <div className="relative border-b border-white/5 bg-[#0a1b2e] px-4 py-3.5 flex items-center">
          <svg className="w-5 h-5 text-slate-400 shrink-0 ml-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>

          <input
            ref={inputRef}
            type="text"
            placeholder="ابحث عن المرضى، النزلاء، الأدوية، القيود المالية أو الموظفين..."
            value={query}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full bg-transparent text-white placeholder-slate-500 border-0 focus:outline-none focus:ring-0 text-base"
          />

          {loading && (
            <div className="absolute left-4 top-1/2 -translate-y-1/2">
              <svg className="animate-spin h-5 w-5 text-sky-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            </div>
          )}
        </div>

        {/* Results / Navigation Body */}
        <div className="flex-1 overflow-y-auto min-h-[150px] max-h-[50vh] p-2 custom-scrollbar">
          {!query.trim() ? (
            <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
              <div className="p-3 bg-white/5 rounded-full mb-3 text-slate-400">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <p className="text-sm font-semibold text-slate-300">نظام البحث الشامل الذكي</p>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                اكتب أي كلمة للبحث، أو استخدم الكلمات المفتاحية مثل <code className="bg-slate-900 px-1 py-0.5 rounded text-sky-400">patient:</code> لتصفية النتائج.
              </p>
            </div>
          ) : loading && !results ? (
            <div className="py-12 text-center text-sm text-slate-400">جارٍ جلب البيانات...</div>
          ) : !hasResults ? (
            <div className="py-12 text-center text-sm text-slate-400">
              لا توجد نتائج مطابقة لـ &quot;{query}&quot;
            </div>
          ) : (
            <div className="space-y-1">
              {results?.all.map((item, index) => {
                const badge = getTypeBadge(item.type);
                const isSelected = index === activeIndex;

                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item.actionUrl)}
                    className={`w-full text-right px-4 py-3 rounded-xl transition-all duration-150 flex items-center justify-between group border ${
                      isSelected 
                        ? "bg-white/10 border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]" 
                        : "bg-transparent border-transparent hover:bg-white/5"
                    }`}
                  >
                    <div className="flex flex-col min-w-0 flex-1 ml-4">
                      <span className={`font-semibold text-sm transition-colors ${
                        isSelected ? "text-sky-400" : "text-white group-hover:text-sky-400"
                      }`}>
                        {item.title}
                      </span>
                      <span className="text-xs text-slate-400 mt-1 truncate">
                        {item.description}
                      </span>
                    </div>

                    <span className={`text-2xs px-2 py-0.5 rounded border font-medium ${badge.color} shrink-0`}>
                      {badge.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Status / Instructions Footer */}
        <div className="px-4 py-2.5 bg-[#050f1a] border-t border-white/5 text-[11px] text-slate-500 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3 space-x-reverse">
            <span>
              استخدم <span className="bg-slate-900 px-1 py-0.5 rounded text-slate-400 border border-white/5 font-mono">↑↓</span> للتنقل
            </span>
            <span>
              اضغط <span className="bg-slate-900 px-1 py-0.5 rounded text-slate-400 border border-white/5 font-mono">Enter</span> للاختيار
            </span>
          </div>
          <div>
            <span>اضغط <span className="bg-slate-900 px-1 py-0.5 rounded text-slate-400 border border-white/5 font-mono">Esc</span> للإغلاق</span>
          </div>
        </div>

      </div>
    </div>
  );
}
