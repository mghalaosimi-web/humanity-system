"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import ConfirmDialog from "@/components/feedback/confirm-dialog";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import { useTheme } from "@/components/theme/theme-provider";
import { useCurrentUser } from "@/providers/current-user-provider";

interface BackupFile {
  filename: string;
  size: number;
  createdAt: string;
}

export default function SettingsBackupPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const appearance = useTheme();
  
  const [backups, setBackups] = useState<BackupFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [backupRunning, setBackupRunning] = useState(false);
  const [confirmBackup, setConfirmBackup] = useState(false);
  const [error, setError] = useState("");

  const isAuthorized = user?.role === "مدير النظام" || user?.role === "مالك النظام";

  // Fetch list of backups
  const fetchBackups = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/backup/list", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "تعذر تحميل سجل النسخ الاحتياطية.");
      }
      setBackups(Array.isArray(data.backups) ? data.backups : []);
    } catch (err: any) {
      setError(err.message || "تعذر تحميل سجل النسخ الاحتياطية.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBackups();
  }, []);

  // Format bytes to human readable format
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Format date to Arabic locale
  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleString("ar-YE", {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch (e) {
      return dateString;
    }
  };

  // Trigger backup creation
  const handleCreateBackup = async () => {
    setBackupRunning(true);
    try {
      const response = await fetch("/api/backup/create", { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "تعذر إنشاء النسخة الاحتياطية.");
      }

      toast.success("اكتمل النسخ الاحتياطي", "تم تصدير وحفظ قاعدة البيانات بنجاح كملف JSON.");
      fetchBackups(); // Refresh list
    } catch (err: any) {
      toast.error("فشل النسخ الاحتياطي", err.message || "تعذر إنشاء النسخة الاحتياطية.");
    } finally {
      setBackupRunning(false);
      setConfirmBackup(false);
    }
  };

  // Download backup file
  const handleDownload = (filename: string) => {
    try {
      const link = document.createElement("a");
      link.href = `/api/backup/download?file=${encodeURIComponent(filename)}`;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("بدء التحميل", "يتم الآن تحميل ملف النسخة الاحتياطية.");
    } catch (err) {
      toast.error("خطأ في التحميل", "فشل تشغيل عملية تحميل الملف.");
    }
  };

  return (
    <ProtectedPage section="settings">
      <div className="page-shell space-y-4 text-right" dir="rtl">
        {/* Hero Section */}
        <section className="hero-panel">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[var(--accent)]">System Backup</p>
              <h1 className="mt-1 text-xl font-black text-white">نظام النسخ الاحتياطي الداخلي</h1>
              <p className="mt-2 text-xs leading-6 text-[var(--text-muted)]">
                تصدير آمن وفوري لكافة جداول البيانات وسجلات النظام في ملفات JSON محلية قابلة للتحميل.
              </p>
            </div>
            <div>
              <Link
                href="/settings"
                className="inline-flex items-center gap-1 rounded-[1rem] border border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs font-black text-[var(--text-soft)] hover:bg-white/[0.06] transition"
              >
                <span>← العودة للإعدادات</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Access Warning if not Manager/Owner */}
        {!isAuthorized && (
          <div className="rounded-[1rem] border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-300">
            عذرًا، هذه الواجهة مخصصة فقط لمدير النظام ومالك النظام لمراجعة البيانات وحماية السجلات.
          </div>
        )}

        {isAuthorized && (
          <>
            {/* Grid of Actions / Systems */}
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              {/* Manual Backup Card (Active) */}
              <div className="glass-panel relative overflow-hidden flex flex-col justify-between p-4 border border-[var(--accent)]/20">
                <div className="absolute top-0 right-0 h-[2px] w-2/3 bg-gradient-to-l from-[var(--accent)] to-transparent" />
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[var(--accent)]/10 px-2 py-0.5 text-[9px] font-black text-[var(--accent)]">نشط</span>
                    <span className="text-xl">💾</span>
                  </div>
                  <h3 className="mt-3 text-sm font-black text-white">نسخ احتياطي يدوي</h3>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">
                    تصدير فوري لكامل الجداول في ملف JSON مضغوط ومحمي داخل الخادم المحلي.
                  </p>
                </div>
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => setConfirmBackup(true)}
                    disabled={backupRunning}
                    className="w-full rounded-[0.8rem] bg-[var(--accent)] px-3 py-2 text-xs font-black text-[#04101B] hover:opacity-90 transition disabled:opacity-50"
                  >
                    {backupRunning ? "جاري النسخ..." : "تشغيل النسخ الفوري"}
                  </button>
                </div>
              </div>

              {/* Automated Schedule Card (Disabled - Coming Soon) */}
              <div className="glass-panel flex flex-col justify-between p-4 opacity-60">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold text-[var(--text-muted)]">لاحقًا</span>
                    <span className="text-xl">⏱️</span>
                  </div>
                  <h3 className="mt-3 text-sm font-black text-[var(--text-soft)]">الجدولة التلقائية</h3>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">
                    تحديد مواعيد دورية (يومي/أسبوعي) لتوليد النسخ الاحتياطية وإرسال تقارير دورية.
                  </p>
                </div>
                <div className="mt-4">
                  <button
                    type="button"
                    disabled
                    className="w-full rounded-[0.8rem] border border-white/5 bg-white/[0.01] px-3 py-2 text-xs font-bold text-[var(--text-muted)] cursor-not-allowed"
                  >
                    غير متاح حاليًا
                  </button>
                </div>
              </div>

              {/* Google Drive / Cloud Card (Disabled - Coming Soon) */}
              <div className="glass-panel flex flex-col justify-between p-4 opacity-60">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold text-[var(--text-muted)]">لاحقًا</span>
                    <span className="text-xl">☁️</span>
                  </div>
                  <h3 className="mt-3 text-sm font-black text-[var(--text-soft)]">الربط السحابي</h3>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">
                    تأمين النسخ وحفظها خارجيًا بشكل تلقائي على Google Drive أو خوادم سحابية أخرى.
                  </p>
                </div>
                <div className="mt-4">
                  <button
                    type="button"
                    disabled
                    className="w-full rounded-[0.8rem] border border-white/5 bg-white/[0.01] px-3 py-2 text-xs font-bold text-[var(--text-muted)] cursor-not-allowed"
                  >
                    غير متاح حاليًا
                  </button>
                </div>
              </div>

              {/* Restore Card (Disabled - Phase 2) */}
              <div className="glass-panel flex flex-col justify-between p-4 opacity-60">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[9px] font-bold text-amber-400">لاحقًا (المرحلة 2)</span>
                    <span className="text-xl">🔄</span>
                  </div>
                  <h3 className="mt-3 text-sm font-black text-[var(--text-soft)]">استعادة النظام</h3>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">
                    رفع ملف نسخة احتياطية سابقة واستعراض محتواها واسترداد قاعدة البيانات بأمان.
                  </p>
                </div>
                <div className="mt-4">
                  <button
                    type="button"
                    disabled
                    className="w-full rounded-[0.8rem] border border-white/5 bg-white/[0.01] px-3 py-2 text-xs font-bold text-[var(--text-muted)] cursor-not-allowed"
                  >
                    غير متاح حاليًا
                  </button>
                </div>
              </div>
            </div>

            {/* Backups History Section */}
            <div className="glass-panel space-y-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[var(--accent)]">Backup Logs</p>
                <h2 className="text-base font-black text-white">سجل الملفات الاحتياطية المنتجة</h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  قائمة بجميع النسخ الاحتياطية المحفوظة محليًا على الخادم. يمكنك تحميلها بأمان لاستخدامها عند الحاجة.
                </p>
              </div>

              {loading ? (
                <LoadingBlock label="جاري تحميل سجل النسخ الاحتياطية..." />
              ) : error ? (
                <div className="rounded-[1rem] border border-rose-500/20 bg-rose-500/10 p-4 text-xs text-rose-300">
                  {error}
                </div>
              ) : backups.length === 0 ? (
                <EmptyState
                  title="لا توجد نسخ احتياطية حاليًا"
                  description="لم يتم إنشاء أي نسخة احتياطية يدوية بعد. اضغط على زر 'تشغيل النسخ الفوري' بالأعلى لإنشاء أول نسخة."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] font-black text-[var(--text-muted)] uppercase">
                        <th className="py-2.5 px-3">اسم الملف</th>
                        <th className="py-2.5 px-3">حجم الملف</th>
                        <th className="py-2.5 px-3">تاريخ الإنشاء</th>
                        <th className="py-2.5 px-3 text-left">العمليات المتاحة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-xs">
                      {backups.map((backup) => (
                        <tr key={backup.filename} className="hover:bg-white/[0.02] transition">
                          <td className="py-3 px-3 font-mono text-[var(--text-soft)]" dir="ltr">
                            {backup.filename}
                          </td>
                          <td className="py-3 px-3 font-medium text-white">
                            {formatBytes(backup.size)}
                          </td>
                          <td className="py-3 px-3 text-[var(--text-muted)]">
                            {formatDate(backup.createdAt)}
                          </td>
                          <td className="py-3 px-3 text-left space-x-2 space-x-reverse">
                            <button
                              type="button"
                              onClick={() => handleDownload(backup.filename)}
                              className="inline-flex items-center gap-1 rounded-[0.6rem] border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-2.5 py-1.5 text-[11px] font-black text-[var(--accent)] hover:bg-[var(--accent)]/20 transition"
                            >
                              📥 تحميل
                            </button>
                            <button
                              type="button"
                              disabled
                              className="inline-flex items-center gap-1 rounded-[0.6rem] border border-white/5 bg-white/[0.01] px-2.5 py-1.5 text-[11px] font-bold text-[var(--text-muted)] cursor-not-allowed"
                            >
                              🔄 استعادة (لاحقًا)
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Confirm Action Dialog */}
      <ConfirmDialog
        open={confirmBackup}
        title="إنشاء نسخة احتياطية جديدة"
        description="سيقوم النظام الآن بتصدير جميع جداول قاعدة البيانات والبيانات النشطة إلى ملف JSON محلي وحفظه في مسار آمن. هل تريد البدء في تصدير البيانات؟"
        confirmLabel="بدء التصدير"
        loading={backupRunning}
        tone="primary"
        onCancel={() => setConfirmBackup(false)}
        onConfirm={() => void handleCreateBackup()}
      />
    </ProtectedPage>
  );
}
