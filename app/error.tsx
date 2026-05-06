"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an error reporting service like Sentry
    console.error("System Error Caught:", error);
    
    // Attempt to log via internal API (Audit log or Error tracker)
    fetch('/api/audit-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'ERROR',
        module: 'النظام',
        details: `System Crash: ${error.message}`
      })
    }).catch(e => console.error("Failed to log error internally", e));
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-6 text-center">
      <div className="w-full max-w-md rounded-3xl border border-rose-500/20 bg-rose-500/10 p-8 shadow-2xl backdrop-blur-xl">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-rose-500/20">
          <svg className="h-10 w-10 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="mb-2 text-2xl font-black text-white">عذراً، حدث خطأ غير متوقع</h2>
        <p className="mb-8 text-sm text-rose-200/80">لقد تم تسجيل الخطأ وسيقوم فريق الدعم بمراجعته. يرجى المحاولة مرة أخرى أو العودة للرئيسية.</p>
        
        <div className="flex flex-col gap-3">
          <button
            onClick={() => reset()}
            className="rounded-xl bg-rose-500 px-6 py-3 font-bold text-white transition-all hover:bg-rose-400 active:scale-95"
          >
            إعادة المحاولة
          </button>
          <Link
            href="/"
            className="rounded-xl border border-white/10 bg-white/5 px-6 py-3 font-bold text-white transition-all hover:bg-white/10 active:scale-95"
          >
            العودة للرئيسية
          </Link>
        </div>

        {process.env.NODE_ENV !== 'production' && (
          <div className="mt-8 rounded-xl bg-black/50 p-4 text-left">
            <p className="text-xs font-mono text-red-400 break-words">{error.message}</p>
          </div>
        )}
      </div>
    </div>
  );
}
