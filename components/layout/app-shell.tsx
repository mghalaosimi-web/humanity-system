"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/layout/sidebar";
import TopHeader from "@/components/layout/top-header";
import {
  MobileBottomNav,
  MobileMenuSheet,
} from "@/components/layout/mobile-navigation";
import { useCurrentUser } from "@/providers/current-user-provider";

import { useToast } from "@/components/feedback/toast-provider";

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
    const handleSessionError = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      toast.info("فشل الاتصال", customEvent.detail);
    };

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
    };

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
        <div className={`transition-[width] duration-300 ${collapsed ? "w-[80px]" : "w-[260px]"}`}>
          <Sidebar
            user={user}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((current) => !current)}
            className="sticky top-0 h-screen"
          />
        </div>
        <div className="min-w-0">
          <TopHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />
          <main className="app-content-stage min-h-[calc(100vh-5.5rem)] px-4 py-4 sm:px-6 xl:px-8">{children}</main>
        </div>
      </div>

      <div className="md:hidden">
        <TopHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="app-content-stage px-3 py-4 pb-24">{children}</main>
        {pathname !== "/" && pathname !== "/login" ? (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="fixed bottom-24 left-4 z-40 grid h-14 w-14 place-items-center rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-strong))] text-slate-950 shadow-[0_18px_40px_var(--accent-ring)]"
            aria-label="إضافة أو انتقال سريع للأعلى"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
          </button>
        ) : null}
        <MobileBottomNav user={user} />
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
    </div>
  );
}
