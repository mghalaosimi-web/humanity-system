"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
import LoadingBlock from "@/components/feedback/loading-block";
import EmptyState from "@/components/feedback/empty-state";

type SessionRecord = {
  id: number;
  isCurrent: boolean;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  device: string | null;
  ipAddress: string | null;
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("ar-SA", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isExpired(iso: string) {
  return new Date(iso) <= new Date();
}

export default function SessionsPage() {
  const toast = useToast();
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [revokeId, setRevokeId] = useState<number | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/security/sessions", { cache: "no-store" });
      if (!resp.ok) throw new Error("تعذر تحميل الجلسات.");
      const payload = (await resp.json()) as { data: SessionRecord[] };
      setSessions(Array.isArray(payload.data) ? payload.data : []);
    } catch (err) {
      toast.error("خطأ", err instanceof Error ? err.message : "تعذر تحميل الجلسات.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  const handleRevoke = async () => {
    if (revokeId === null) return;
    setRevoking(true);
    try {
      const resp = await fetch(`/api/security/sessions/${revokeId}`, { method: "DELETE" });
      if (!resp.ok) {
        const payload = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error || "فشل إنهاء الجلسة.");
      }
      toast.success("تم إنهاء الجلسة", "تم إنهاء الجلسة المحددة بنجاح.");
      setRevokeId(null);
      await fetchSessions();
    } catch (err) {
      toast.error("فشل الإجراء", err instanceof Error ? err.message : "فشل إنهاء الجلسة.");
    } finally {
      setRevoking(false);
    }
  };

  const handleRevokeAll = async () => {
    setRevokingAll(true);
    try {
      const resp = await fetch("/api/security/sessions/revoke-all", { method: "POST" });
      if (!resp.ok) {
        const payload = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error || "فشل إنهاء الجلسات الأخرى.");
      }
      const payload = (await resp.json()) as { deleted?: number };
      toast.success("تم الإنهاء", `تم إنهاء ${payload.deleted ?? 0} جلسة أخرى بنجاح.`);
      setConfirmRevokeAll(false);
      await fetchSessions();
    } catch (err) {
      toast.error("فشل الإجراء", err instanceof Error ? err.message : "فشل إنهاء الجلسات الأخرى.");
    } finally {
      setRevokingAll(false);
    }
  };

  const otherSessions = sessions.filter((s) => !s.isCurrent);
  const currentSession = sessions.find((s) => s.isCurrent);

  return (
    <ProtectedPage section="settings">
      <div className="page-shell space-y-3">
        {/* Header */}
        <section className="hero-panel">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[var(--accent)]">
            Security
          </p>
          <h1 className="mt-1 text-lg font-black">الأجهزة والجلسات النشطة</h1>
          <p className="mt-2 text-[12px] leading-6 text-[var(--text-muted)]">
            راجع الجلسات النشطة حاليًا على حسابك وأنهِ أي جلسة غير مألوفة فوراً لحماية حسابك.
          </p>
        </section>

        {loading ? (
          <LoadingBlock label="جاري تحميل الجلسات..." />
        ) : (
          <>
            {/* Current Session */}
            <section className="glass-panel space-y-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#4FD8FF]">
                  Current Session
                </p>
                <h2 className="mt-1 text-base font-black">الجلسة الحالية</h2>
              </div>

              {currentSession ? (
                <div className="rounded-[1.1rem] border border-[#4FD8FF]/20 bg-[#4FD8FF]/5 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-2 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-black text-emerald-400">
                          ● نشطة الآن
                        </span>
                      </div>
                      <InfoRow label="تاريخ البدء" value={formatDate(currentSession.createdAt)} />
                      <InfoRow label="آخر نشاط" value={formatDate(currentSession.updatedAt)} />
                      <InfoRow label="تنتهي في" value={isExpired(currentSession.expiresAt) ? "منتهية" : formatDate(currentSession.expiresAt)} />
                      <InfoRow label="الجهاز" value={currentSession.device ?? "غير متوفر"} />
                      <InfoRow label="عنوان IP" value={currentSession.ipAddress ?? "غير متوفر"} />
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">لم يتم التعرف على الجلسة الحالية.</p>
              )}
            </section>

            {/* Other Sessions */}
            <section className="glass-panel space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#F6D58A]">
                    Other Sessions
                  </p>
                  <h2 className="mt-1 text-base font-black">الجلسات الأخرى النشطة</h2>
                </div>
                {otherSessions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmRevokeAll(true)}
                    className="rounded-[1rem] border border-rose-500/25 bg-rose-500/10 px-4 py-2 text-xs font-black text-rose-400 hover:bg-rose-500/20 transition"
                  >
                    إنهاء جميع الجلسات الأخرى
                  </button>
                )}
              </div>

              {otherSessions.length === 0 ? (
                <EmptyState
                  title="لا توجد جلسات أخرى"
                  description="أنت مسجل الدخول من جهاز واحد فقط حاليًا."
                />
              ) : (
                <div className="space-y-2">
                  {otherSessions.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-[1.1rem] border border-white/8 bg-white/[0.025] p-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <button
                          type="button"
                          onClick={() => setRevokeId(s.id)}
                          className="shrink-0 self-center rounded-[0.9rem] border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-black text-rose-400 hover:bg-rose-500/20 transition"
                        >
                          إنهاء
                        </button>
                        <div className="min-w-0 flex-1 space-y-2 text-right">
                          <InfoRow label="تاريخ البدء" value={formatDate(s.createdAt)} />
                          <InfoRow label="آخر نشاط" value={formatDate(s.updatedAt)} />
                          <InfoRow
                            label="تنتهي في"
                            value={isExpired(s.expiresAt) ? "منتهية" : formatDate(s.expiresAt)}
                          />
                          <InfoRow label="الجهاز" value={s.device ?? "غير متوفر"} />
                          <InfoRow label="عنوان IP" value={s.ipAddress ?? "غير متوفر"} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Revoke single session dialog */}
      <ConfirmDialog
        open={revokeId !== null}
        title="إنهاء الجلسة"
        description="سيتم إنهاء هذه الجلسة فوراً وسيضطر المستخدم لتسجيل الدخول مجدداً من ذلك الجهاز. هل تريد المتابعة؟"
        confirmLabel="إنهاء الجلسة"
        loading={revoking}
        tone="danger"
        onCancel={() => setRevokeId(null)}
        onConfirm={() => void handleRevoke()}
      />

      {/* Revoke all other sessions dialog */}
      <ConfirmDialog
        open={confirmRevokeAll}
        title="إنهاء جميع الجلسات الأخرى"
        description="سيتم إنهاء جميع الجلسات النشطة الأخرى. ستبقى جلستك الحالية سليمة. هل تريد المتابعة؟"
        confirmLabel="إنهاء الجميع"
        loading={revokingAll}
        tone="danger"
        onCancel={() => setConfirmRevokeAll(false)}
        onConfirm={() => void handleRevokeAll()}
      />
    </ProtectedPage>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="shrink-0 text-xs text-[var(--text-muted)]">{value}</span>
      <span className="text-xs font-bold text-[var(--text-soft)]">{label}</span>
    </div>
  );
}
