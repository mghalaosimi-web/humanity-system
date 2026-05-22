"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";


type NotificationItem = {
  id: number;
  title: string;
  description: string;
  tone: "info" | "success" | "warning" | "danger";
  createdAt: string;
  href?: string;
  status: string; // "جديد" or "مقروء"
};

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAsRead: (id: number) => void;
  onMarkAllAsRead: () => void;
  onRemove: (id: number) => void;
  loading: boolean;
}

const ToneIcon = ({ tone }: { tone: NotificationItem["tone"] }) => {
  switch (tone) {
    case "success":
      return <svg viewBox="0 0 24 24" className="h-5 w-5 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" strokeLinecap="round" strokeLinejoin="round" /><path d="M22 4L12 14.01l-3-3" strokeLinecap="round" strokeLinejoin="round" /></svg>;
    case "warning":
      return <svg viewBox="0 0 24 24" className="h-5 w-5 text-amber-400" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" strokeLinecap="round" strokeLinejoin="round" /><path d="M12 9v4M12 17h.01" strokeLinecap="round" strokeLinejoin="round" /></svg>;
    case "danger":
      return <svg viewBox="0 0 24 24" className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" strokeLinecap="round" strokeLinejoin="round" /><path d="M12 9v4M12 17h.01" strokeLinecap="round" strokeLinejoin="round" /></svg>;
    default:
      return <svg viewBox="0 0 24 24" className="h-5 w-5 text-cyan-400" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  }
};

const ToneBg = ({ tone }: { tone: NotificationItem["tone"] }) => {
  switch (tone) {
    case "success":
      return "bg-emerald-400/10 border-emerald-400/20";
    case "warning":
      return "bg-amber-400/10 border-amber-400/20";
    case "danger":
      return "bg-red-400/10 border-red-400/20";
    default:
      return "bg-cyan-400/10 border-cyan-400/20";
  }
};

export default function NotificationDrawer({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onRemove,
  loading,
}: NotificationDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  const newNotifications = notifications.filter((n) => n.status === "جديد");
  const olderNotifications = notifications.filter((n) => n.status === "مقروء");

  const formatRelativeTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    if (diffInSeconds < 60) return "الآن";
    if (diffInSeconds < 3600) return `منذ ${Math.floor(diffInSeconds / 60)} دقيقة`;
    if (diffInSeconds < 86400) return `منذ ${Math.floor(diffInSeconds / 3600)} ساعة`;
    return `منذ ${Math.floor(diffInSeconds / 86400)} يوم`;
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <div 
        ref={drawerRef}
        className="fixed inset-y-0 right-0 z-[101] flex w-full max-w-sm flex-col border-l border-white/10 bg-[linear-gradient(180deg,rgba(10,21,37,0.98),rgba(7,16,28,0.99))] shadow-2xl transition-transform duration-300 ease-out sm:max-w-md"
        dir="rtl"
      >
        <div className="flex items-center justify-between border-b border-white/5 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-cyan-400" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" strokeLinecap="round" strokeLinejoin="round" /><path d="M10 18a2.5 2.5 0 0 0 4 0" strokeLinecap="round" /></svg>
            </div>
            <div>
              <h2 className="text-lg font-black text-white">الإشعارات</h2>
              <p className="text-xs text-white/50">مركز التنبيهات والأحداث</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {newNotifications.length > 0 && (
              <button
                onClick={onMarkAllAsRead}
                className="flex h-9 items-center justify-center rounded-lg bg-cyan-400/10 px-3 text-xs font-bold text-cyan-400 transition-colors hover:bg-cyan-400/20"
                title="تحديد الكل كمقروء"
              >
                <svg viewBox="0 0 24 24" className="ml-1 h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                تحديد الكل كمقروء
              </button>
            )}
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {loading ? (
            <div className="flex h-32 items-center justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/5">
                <svg viewBox="0 0 24 24" className="h-8 w-8 text-white/20" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" strokeLinecap="round" strokeLinejoin="round" /><path d="M10 18a2.5 2.5 0 0 0 4 0" strokeLinecap="round" /></svg>
              </div>
              <p className="text-sm font-bold text-white/70">لا توجد إشعارات</p>
              <p className="mt-1 text-xs text-white/40">أنت على اطلاع بكل جديد.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {newNotifications.length > 0 && (
                <div>
                  <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-white/50">
                    جديد
                  </h3>
                  <div className="space-y-3">
                    {newNotifications.map((notification) => (
                      <NotificationCard
                        key={notification.id}
                        notification={notification}
                        onMarkAsRead={() => onMarkAsRead(notification.id)}
                        onRemove={() => onRemove(notification.id)}
                        formatTime={formatRelativeTime}
                      />
                    ))}
                  </div>
                </div>
              )}

              {olderNotifications.length > 0 && (
                <div>
                  <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-white/50">
                    سابقاً
                  </h3>
                  <div className="space-y-3">
                    {olderNotifications.map((notification) => (
                      <NotificationCard
                        key={notification.id}
                        notification={notification}
                        onMarkAsRead={() => {}}
                        onRemove={() => onRemove(notification.id)}
                        formatTime={formatRelativeTime}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function NotificationCard({
  notification,
  onMarkAsRead,
  onRemove,
  formatTime,
}: {
  notification: NotificationItem;
  onMarkAsRead: () => void;
  onRemove: () => void;
  formatTime: (d: string) => string;
}) {
  const isUnread = notification.status === "جديد";
  
  const content = (
    <div className={`group relative overflow-hidden rounded-xl border p-4 transition-all hover:border-white/20 ${
      isUnread ? "bg-white/5 border-white/10" : "bg-white/[0.02] border-white/5 opacity-70 hover:opacity-100"
    }`}>
      {isUnread && (
        <div className="absolute left-0 top-0 h-full w-1 bg-cyan-400" />
      )}
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${ToneBg({ tone: notification.tone })}`}>
          <ToneIcon tone={notification.tone} />
        </div>
        <div className="flex-1 space-y-1 pr-1">
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-bold text-white line-clamp-1">{notification.title}</h4>
            <span className="shrink-0 text-[10px] text-white/40">{formatTime(notification.createdAt)}</span>
          </div>
          <p className="text-xs leading-relaxed text-white/60 line-clamp-2">{notification.description}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative group/wrapper">
      {notification.href ? (
        <Link href={notification.href} onClick={isUnread ? onMarkAsRead : undefined} className="block">
          {content}
        </Link>
      ) : (
        <div onClick={isUnread ? onMarkAsRead : undefined} className={isUnread ? "cursor-pointer" : ""}>
          {content}
        </div>
      )}
      
      <div className="absolute left-2 top-2 flex opacity-0 transition-opacity group-hover/wrapper:opacity-100">
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onRemove();
          }}
          className="flex h-6 w-6 items-center justify-center rounded-full bg-red-400/10 text-red-400 hover:bg-red-400/20"
          title="حذف الإشعار"
        >
          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
    </div>
  );
}
