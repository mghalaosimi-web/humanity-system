"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type ToastTone = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, "id">) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, description, tone }: Omit<ToastItem, "id">) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((current) => [...current, { id, title, description, tone }].slice(-3));
      window.setTimeout(() => dismissToast(id), tone === "error" ? 4200 : 3200);
    },
    [dismissToast],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast,
      success: (title, description) => showToast({ title, description, tone: "success" }),
      error: (title, description) => showToast({ title, description, tone: "error" }),
      info: (title, description) => showToast({ title, description, tone: "info" }),
      warning: (title, description) => showToast({ title, description, tone: "warning" }),
    }),
    [showToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-3 z-[9999] flex justify-center px-3 sm:top-4 sm:justify-end sm:px-4"
        dir="rtl"
        aria-live="polite"
        aria-atomic="true"
      >
        <div className="flex w-[min(92vw,26rem)] flex-col gap-3">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`toast-card pointer-events-auto flex w-full items-start gap-3 rounded-[1.35rem] border px-4 py-3.5 text-right shadow-2xl backdrop-blur-xl transition-all duration-300 ${
                toast.tone === "success"
                  ? "border-emerald-500/25 bg-[linear-gradient(135deg,rgba(3,57,44,0.96),rgba(4,25,26,0.96))] text-emerald-50"
                  : toast.tone === "error"
                    ? "border-rose-500/25 bg-[linear-gradient(135deg,rgba(87,15,44,0.96),rgba(42,11,22,0.96))] text-rose-50"
                    : toast.tone === "warning"
                      ? "border-amber-400/30 bg-[linear-gradient(135deg,rgba(86,53,9,0.96),rgba(45,26,6,0.96))] text-amber-50"
                      : "border-sky-500/25 bg-[linear-gradient(135deg,rgba(10,49,88,0.96),rgba(8,23,42,0.96))] text-sky-50"
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                {toast.tone === "success" ? (
                  <svg className="h-5 w-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : toast.tone === "error" ? (
                  <svg className="h-5 w-5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                ) : toast.tone === "warning" ? (
                  <svg className="h-5 w-5 text-amber-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v5m0 3h.01" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                  </svg>
                ) : (
                  <svg className="h-5 w-5 text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-black tracking-wide">{toast.title}</p>
                {toast.description ? (
                  <p className="mt-1 text-xs font-medium leading-6 opacity-85">{toast.description}</p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition hover:bg-white/10"
                aria-label="إغلاق"
              >
                <svg className="h-4 w-4 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used inside ToastProvider.");
  }

  return context;
}
