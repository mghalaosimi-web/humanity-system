"use client";

import { Component, useEffect, useState } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/layout/sidebar";
import TopHeader from "@/components/layout/top-header";
import { MobileBottomNav, MobileMenuSheet } from "@/components/layout/mobile-navigation";
import { useCurrentUser } from "@/providers/current-user-provider";
import { useToast } from "@/components/feedback/toast-provider";
import CommandPalette from "@/components/search/command-palette";

// ─── Global Error Boundary ────────────────────────────────────────────────────
// Catches any React rendering crash inside the app shell and logs it immediately.
// Task 2 requirement: add global error boundary catch with console.error logging.
interface BoundaryState {
  hasError: boolean;
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Immediate console log so the developer can see exactly what crashed
    console.error("[AppShell ErrorBoundary] UI Crash caught:", error);
    console.error("[AppShell ErrorBoundary] Component stack:", info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-6 shadow-xl">
            <p className="text-[10px] font-black uppercase tracking-widest text-rose-400">UI Error</p>
            <h2 className="mt-2 text-lg font-black text-white">حدث خطأ في عرض هذه الصفحة</h2>
            <p className="mt-2 text-xs text-rose-200/70">{this.state.error?.message || "خطأ غير محدد"}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, error: null })}
              className="mt-4 rounded-xl bg-rose-500/20 px-5 py-2 text-sm font-bold text-rose-200 hover:bg-rose-500/40 transition"
            >
              إعادة المحاولة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
// ─────────────────────────────────────────────────────────────────────────────

const SIDEBAR_STORAGE_KEY = "sidebarCollapsed";
const LEGACY_SIDEBAR_STORAGE_KEY = "humanity-system.sidebar-collapsed";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useCurrentUser();
  const toast = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }

    const currentValue = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    const legacyValue = window.localStorage.getItem(LEGACY_SIDEBAR_STORAGE_KEY);
    return (currentValue ?? legacyValue) === "true";
  });

  useEffect(() => {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    const handleSessionError = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      toast.info("فشل الاتصال", customEvent.detail);
    };

    const handleDragOver = (event: DragEvent) => event.preventDefault();
    const handleDrop = (event: DragEvent) => event.preventDefault();

    window.addEventListener("session-error", handleSessionError);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("drop", handleDrop);

    return () => {
      window.removeEventListener("session-error", handleSessionError);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("drop", handleDrop);
    };
  }, [toast]);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[var(--app-bg)] text-[var(--text-primary)]">
      <div className="hidden md:grid md:min-h-screen md:grid-cols-[auto_1fr]">
        <div className={`p-3 transition-[width] duration-300 ${collapsed ? "w-[96px]" : "w-[284px]"}`}>
          <Sidebar user={user} collapsed={collapsed} onToggleCollapse={() => setCollapsed((current) => !current)} className="sticky top-3 h-[calc(100vh-1.5rem)] rounded-[1.6rem]" />
        </div>
        <div className="min-w-0">
          <TopHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />
          <main className="app-content-stage min-h-[calc(100vh-5rem)] px-4 py-3 xl:px-6">
            <AppErrorBoundary>{children}</AppErrorBoundary>
          </main>
        </div>
      </div>

      <div className="md:hidden">
        <TopHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="app-content-stage px-2.5 py-2.5 pb-[calc(var(--mobile-bottom-offset)+0.75rem)]">
          <AppErrorBoundary>{children}</AppErrorBoundary>
        </main>
        <MobileBottomNav />
        <MobileMenuSheet open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)}>
          <Sidebar
            user={user}
            collapsed={false}
            onToggleCollapse={() => setMobileMenuOpen(false)}
            onNavigate={() => setMobileMenuOpen(false)}
            className="h-full"
          />
        </MobileMenuSheet>
      </div>

      <CommandPalette />
    </div>
  );
}

