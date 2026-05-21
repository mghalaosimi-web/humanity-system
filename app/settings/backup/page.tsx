"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import ConfirmDialog from "@/components/feedback/confirm-dialog";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import { useCurrentUser } from "@/providers/current-user-provider";

// ─── Types ───────────────────────────────────────────────────────────────────

interface BackupFile {
  filename: string;
  size: number;
  createdAt: string;
  encrypted: boolean;
}

interface BackupListResponse {
  backups: BackupFile[];
  encryptionEnabled: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

function formatDate(dateString: string) {
  try {
    return new Date(dateString).toLocaleString("ar-YE", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return dateString;
  }
}

function getLatestDate(backups: BackupFile[]) {
  if (backups.length === 0) return null;
  return backups[0].createdAt;
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function SettingsBackupPage() {
  const toast = useToast();
  const { user } = useCurrentUser();

  const [backups, setBackups] = useState<BackupFile[]>([]);
  const [encryptionEnabled, setEncryptionEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Action states
  const [backupRunning, setBackupRunning] = useState(false);
  const [confirmBackup, setConfirmBackup] = useState(false);
  const [deletingFile, setDeletingFile] = useState<string | null>(null);
  const [confirmDeleteFile, setConfirmDeleteFile] = useState<string | null>(null);

  const isAuthorized = user?.role === "مدير النظام" || user?.role === "مالك النظام";

  // ── Fetch backup list ───────────────────────────────────────────────────
  const fetchBackups = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/backup/list", { cache: "no-store" });
      const data: BackupListResponse = await res.json();
      if (!res.ok) throw new Error((data as any).error || "تعذر تحميل سجل النسخ الاحتياطية.");
      setBackups(Array.isArray(data.backups) ? data.backups : []);
      setEncryptionEnabled(data.encryptionEnabled ?? false);
    } catch (err: any) {
      setError(err.message || "تعذر تحميل سجل النسخ الاحتياطية.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBackups();
  }, [fetchBackups]);

  // ── Create backup ───────────────────────────────────────────────────────
  const handleCreateBackup = async () => {
    setBackupRunning(true);
    try {
      const res = await fetch("/api/backup/create", { method: "POST" });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "تعذر إنشاء النسخة الاحتياطية.");

      const encMsg = payload.encrypted ? " (مشفرة بـ AES-256)" : "";
      const driveMsg = payload.googleDriveUploaded ? " — تم الرفع على Google Drive ✓" : "";
      toast.success("اكتمل النسخ الاحتياطي", `تم إنشاء: ${payload.fileName}${encMsg}${driveMsg}`);
      fetchBackups();
    } catch (err: any) {
      toast.error("فشل النسخ الاحتياطي", err.message || "تعذر إنشاء النسخة الاحتياطية.");
    } finally {
      setBackupRunning(false);
      setConfirmBackup(false);
    }
  };

  // ── Download backup ─────────────────────────────────────────────────────
  const handleDownload = (filename: string) => {
    try {
      const link = document.createElement("a");
      link.href = `/api/backup/download?file=${encodeURIComponent(filename)}`;
      // Download name is always .json even if stored as .enc (server decrypts)
      link.setAttribute("download", filename.replace(/\.enc$/, ".json"));
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("بدء التحميل", "يتم الآن تحميل ملف النسخة الاحتياطية (مفكوك التشفير).");
    } catch {
      toast.error("خطأ في التحميل", "فشل تشغيل عملية تحميل الملف.");
    }
  };

  // ── Delete backup ───────────────────────────────────────────────────────
  const handleDeleteConfirmed = async () => {
    if (!confirmDeleteFile) return;
    setDeletingFile(confirmDeleteFile);
    setConfirmDeleteFile(null);
    try {
      const res = await fetch(`/api/backup/delete?file=${encodeURIComponent(confirmDeleteFile)}`, {
        method: "DELETE",
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "فشل حذف النسخة الاحتياطية.");
      toast.success("تم الحذف", payload.message || "تم حذف النسخة الاحتياطية بنجاح.");
      fetchBackups();
    } catch (err: any) {
      toast.error("فشل الحذف", err.message || "فشل حذف النسخة الاحتياطية.");
    } finally {
      setDeletingFile(null);
    }
  };

  // ── Derived stats ───────────────────────────────────────────────────────
  const latestDate = getLatestDate(backups);
  const totalSize = backups.reduce((acc, b) => acc + b.size, 0);
  const encryptedCount = backups.filter((b) => b.encrypted).length;

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <ProtectedPage section="settings">
      <div className="page-shell space-y-5 text-right" dir="rtl">

        {/* ── Hero ── */}
        <section className="hero-panel">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[var(--accent)]">
                Advanced Backup
              </p>
              <h1 className="mt-1 text-xl font-black text-white">نظام النسخ الاحتياطي المتقدم</h1>
              <p className="mt-2 text-xs leading-6 text-[var(--text-muted)]">
                نسخ احتياطي مشفر بـ AES-256، قابل للتحميل والحذف الآمن، مع دعم اختياري لـ Google
                Drive.
              </p>
            </div>
            <Link
              href="/settings"
              className="inline-flex items-center gap-1 rounded-[1rem] border border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs font-black text-[var(--text-soft)] transition hover:bg-white/[0.06]"
            >
              ← العودة للإعدادات
            </Link>
          </div>
        </section>

        {/* ── Access Warning ── */}
        {!isAuthorized && (
          <div className="rounded-[1rem] border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-300">
            عذرًا، هذه الواجهة مخصصة فقط لمدير النظام ومالك النظام لمراجعة البيانات وحماية
            السجلات.
          </div>
        )}

        {isAuthorized && (
          <>
            {/* ── Stats Bar ── */}
            <div className="grid gap-3 md:grid-cols-4">
              {/* Total Backups */}
              <div className="glass-panel flex flex-col gap-1 p-4">
                <span className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--text-muted)]">
                  إجمالي النسخ
                </span>
                <span className="text-2xl font-black text-white">{backups.length}</span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {formatBytes(totalSize)} مجموع الحجم
                </span>
              </div>

              {/* Latest Backup */}
              <div className="glass-panel flex flex-col gap-1 p-4">
                <span className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--text-muted)]">
                  آخر نسخة
                </span>
                <span className="text-sm font-black text-white">
                  {latestDate ? formatDate(latestDate) : "—"}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {encryptedCount} مشفرة من {backups.length}
                </span>
              </div>

              {/* Encryption Status */}
              <div className="glass-panel flex flex-col gap-1 p-4">
                <span className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--text-muted)]">
                  التشفير
                </span>
                {encryptionEnabled ? (
                  <span className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-black text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    AES-256 مفعّل
                  </span>
                ) : (
                  <span className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-black text-amber-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    غير مشفر
                  </span>
                )}
                <span className="text-[11px] text-[var(--text-muted)]">
                  {encryptionEnabled
                    ? "BACKUP_ENCRYPTION_KEY محددة"
                    : "أضف BACKUP_ENCRYPTION_KEY للتفعيل"}
                </span>
              </div>

              {/* Google Drive Status */}
              <div className="glass-panel flex flex-col gap-1 p-4">
                <span className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--text-muted)]">
                  Google Drive
                </span>
                <span className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-black text-[var(--text-muted)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]" />
                  معتمد على الإعداد
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  يعمل إذا أُعدّت متغيرات البيئة
                </span>
              </div>
            </div>

            {/* ── Action Cards ── */}
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              {/* Manual Backup — ACTIVE */}
              <div className="glass-panel relative flex flex-col justify-between overflow-hidden border border-[var(--accent)]/20 p-4">
                <div className="absolute right-0 top-0 h-[2px] w-2/3 bg-gradient-to-l from-[var(--accent)] to-transparent" />
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[var(--accent)]/10 px-2 py-0.5 text-[9px] font-black text-[var(--accent)]">
                      نشط
                    </span>
                    <span className="text-xl">💾</span>
                  </div>
                  <h3 className="mt-3 text-sm font-black text-white">نسخ احتياطي يدوي</h3>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">
                    تصدير فوري لكامل الجداول. يُشفَّر تلقائيًا إذا كانت المفتاح محددة.
                  </p>
                </div>
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => setConfirmBackup(true)}
                    disabled={backupRunning}
                    className="w-full rounded-[0.8rem] bg-[var(--accent)] px-3 py-2 text-xs font-black text-[#04101B] transition hover:opacity-90 disabled:opacity-50"
                  >
                    {backupRunning ? "جاري النسخ..." : "تشغيل النسخ الفوري"}
                  </button>
                </div>
              </div>

              {/* Scheduled — Coming Soon */}
              <div className="glass-panel flex flex-col justify-between p-4 opacity-55">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold text-[var(--text-muted)]">
                      لاحقًا
                    </span>
                    <span className="text-xl">⏱️</span>
                  </div>
                  <h3 className="mt-3 text-sm font-black text-[var(--text-soft)]">
                    الجدولة التلقائية
                  </h3>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">
                    مواعيد دورية (يومي/أسبوعي) لتوليد النسخ تلقائيًا وإرسال تقارير.
                  </p>
                </div>
                <div className="mt-4">
                  <div className="flex items-center gap-2 rounded-[0.8rem] border border-white/5 bg-white/[0.01] px-3 py-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]" />
                    <span className="text-[11px] font-bold text-[var(--text-muted)]">
                      غير مفعّل
                    </span>
                  </div>
                </div>
              </div>

              {/* Google Drive */}
              <div className="glass-panel flex flex-col justify-between p-4 opacity-55">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold text-[var(--text-muted)]">
                      اختياري
                    </span>
                    <span className="text-xl">☁️</span>
                  </div>
                  <h3 className="mt-3 text-sm font-black text-[var(--text-soft)]">الربط السحابي</h3>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">
                    رفع تلقائي لـ Google Drive عند الضبط بمتغيرات البيئة المطلوبة.
                  </p>
                </div>
                <div className="mt-4">
                  <div className="flex items-center gap-2 rounded-[0.8rem] border border-white/5 bg-white/[0.01] px-3 py-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]" />
                    <span className="text-[11px] font-bold text-[var(--text-muted)]">
                      يعمل عند الإعداد تلقائيًا
                    </span>
                  </div>
                </div>
              </div>

              {/* Restore — Placeholder */}
              <div className="glass-panel flex flex-col justify-between p-4 opacity-55">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-[9px] font-bold text-amber-400">
                      مرحلة 2
                    </span>
                    <span className="text-xl">🔄</span>
                  </div>
                  <h3 className="mt-3 text-sm font-black text-[var(--text-soft)]">استعادة النظام</h3>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">
                    استعادة آمنة من ملف نسخة احتياطية مع إعادة تحقق بالبصمة أو كلمة المرور.
                  </p>
                </div>
                <div className="mt-4">
                  <button
                    type="button"
                    disabled
                    className="w-full cursor-not-allowed rounded-[0.8rem] border border-white/5 bg-white/[0.01] px-3 py-2 text-xs font-bold text-[var(--text-muted)]"
                  >
                    يتطلب إعادة التحقق — قريبًا
                  </button>
                </div>
              </div>
            </div>

            {/* ── Backups Table ── */}
            <div className="glass-panel space-y-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[var(--accent)]">
                    Backup Logs
                  </p>
                  <h2 className="text-base font-black text-white">سجل الملفات الاحتياطية</h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    جميع النسخ المحفوظة محليًا — التحميل يفك التشفير تلقائيًا قبل الإرسال.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchBackups}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-[0.8rem] border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] font-black text-[var(--text-soft)] transition hover:bg-white/[0.06] disabled:opacity-50"
                >
                  🔄 تحديث
                </button>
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
                  description="اضغط على 'تشغيل النسخ الفوري' بالأعلى لإنشاء أول نسخة احتياطية."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-right">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] font-black uppercase text-[var(--text-muted)]">
                        <th className="px-3 py-2.5">اسم الملف</th>
                        <th className="px-3 py-2.5">الحالة</th>
                        <th className="px-3 py-2.5">الحجم</th>
                        <th className="px-3 py-2.5">تاريخ الإنشاء</th>
                        <th className="px-3 py-2.5 text-left">العمليات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-xs">
                      {backups.map((backup) => (
                        <tr
                          key={backup.filename}
                          className="transition hover:bg-white/[0.02]"
                        >
                          {/* Filename */}
                          <td
                            className="max-w-[200px] truncate px-3 py-3 font-mono text-[var(--text-soft)]"
                            dir="ltr"
                            title={backup.filename}
                          >
                            {backup.filename}
                          </td>

                          {/* Encrypted badge */}
                          <td className="px-3 py-3">
                            {backup.encrypted ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-black text-emerald-400">
                                🔒 مشفر
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                                📄 عادي
                              </span>
                            )}
                          </td>

                          {/* Size */}
                          <td className="px-3 py-3 font-medium text-white">
                            {formatBytes(backup.size)}
                          </td>

                          {/* Date */}
                          <td className="px-3 py-3 text-[var(--text-muted)]">
                            {formatDate(backup.createdAt)}
                          </td>

                          {/* Actions */}
                          <td className="px-3 py-3 text-left">
                            <div className="flex items-center gap-1.5">
                              {/* Download */}
                              <button
                                type="button"
                                onClick={() => handleDownload(backup.filename)}
                                title="تحميل النسخة (مفكوك التشفير)"
                                className="inline-flex items-center gap-1 rounded-[0.6rem] border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-2.5 py-1.5 text-[11px] font-black text-[var(--accent)] transition hover:bg-[var(--accent)]/20"
                              >
                                📥 تحميل
                              </button>

                              {/* Delete */}
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFile(backup.filename)}
                                disabled={deletingFile === backup.filename}
                                title="حذف النسخة الاحتياطية"
                                className="inline-flex items-center gap-1 rounded-[0.6rem] border border-rose-500/20 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-black text-rose-400 transition hover:bg-rose-500/20 disabled:opacity-50"
                              >
                                {deletingFile === backup.filename ? "..." : "🗑 حذف"}
                              </button>

                              {/* Restore placeholder */}
                              <button
                                type="button"
                                disabled
                                title="الاستعادة تتطلب إعادة التحقق — متاحة في مرحلة قادمة"
                                className="inline-flex cursor-not-allowed items-center gap-1 rounded-[0.6rem] border border-white/5 bg-white/[0.01] px-2.5 py-1.5 text-[11px] font-bold text-[var(--text-muted)] opacity-50"
                              >
                                🔄 استعادة
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Security notice */}
              <div className="rounded-[1rem] border border-amber-500/10 bg-amber-500/5 px-4 py-3 text-right text-[11px] leading-6 text-amber-400/80">
                ⚠️ الملفات المشفرة (.enc) تُفك شفرتها تلقائيًا على الخادم عند التحميل.
                مفتاح التشفير لا يُرسل أبدًا للمتصفح. عملية الاستعادة تتطلب إعادة التحقق بالبصمة
                أو كلمة المرور.
              </div>
            </div>
          </>
        )}
      </div>

      {/* ── Confirm: Create Backup ── */}
      <ConfirmDialog
        open={confirmBackup}
        title="إنشاء نسخة احتياطية جديدة"
        description={`سيقوم النظام بتصدير جميع جداول قاعدة البيانات إلى ملف JSON${encryptionEnabled ? " مشفر بـ AES-256" : ""} وحفظه محليًا. هل تريد البدء؟`}
        confirmLabel="بدء التصدير"
        loading={backupRunning}
        tone="primary"
        onCancel={() => setConfirmBackup(false)}
        onConfirm={() => void handleCreateBackup()}
      />

      {/* ── Confirm: Delete Backup ── */}
      <ConfirmDialog
        open={Boolean(confirmDeleteFile)}
        title="تأكيد حذف النسخة الاحتياطية"
        description={`هل أنت متأكد من حذف "${confirmDeleteFile}"؟ هذا الإجراء لا يمكن التراجع عنه.`}
        confirmLabel="حذف نهائيًا"
        loading={Boolean(deletingFile)}
        tone="danger"
        onCancel={() => setConfirmDeleteFile(null)}
        onConfirm={() => void handleDeleteConfirmed()}
      />
    </ProtectedPage>
  );
}
