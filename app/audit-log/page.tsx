"use client";

import { useEffect, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";

type AuditLogRecord = {
  id: number;
  action: string;
  module: string;
  description: string;
  userName?: string | null;
  entityId?: string | null;
  entityName?: string | null;
  ipAddress?: string | null;
  oldValues?: string | null;
  newValues?: string | null;
  createdAt: string;
};

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [meta, setMeta] = useState<{ totalPages: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditLogRecord | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    setError("");

    try {
      const qs = new URLSearchParams({ page: page.toString(), limit: "20" });
      if (actionFilter) qs.append("action", actionFilter);
      if (moduleFilter) qs.append("module", moduleFilter);

      const res = await fetch(`/api/audit-log?${qs.toString()}`);
      const json = (await res.json()) as {
        data?: AuditLogRecord[];
        meta?: { totalPages: number };
        error?: string;
      };

      if (!res.ok) {
        throw new Error(json.error || "تعذر تحميل السجل.");
      }

      setLogs(json.data ?? []);
      setMeta(json.meta ?? null);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "تعذر تحميل السجل.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchLogs();
  }, [page, actionFilter, moduleFilter]);

  return (
    <ProtectedPage section="activity">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">سجل النشاط</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">السجل التدقيقي</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            تتبع الحركات المهمة داخل النظام مع تفاصيل كاملة للحالة القديمة والجديدة عندما تكون متاحة.
          </p>
        </section>

        <section className="glass-panel p-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <select value={actionFilter} onChange={(e) => { setActionFilter(e.target.value); setPage(1); }} className={fieldClass}>
              <option value="">كل العمليات</option>
              <option value="CREATE">إضافة</option>
              <option value="UPDATE">تعديل</option>
              <option value="DELETE">حذف</option>
              <option value="APPROVE">اعتماد</option>
              <option value="LOGIN">دخول</option>
              <option value="SETTINGS_CHANGE">تغيير إعدادات</option>
            </select>
            <select value={moduleFilter} onChange={(e) => { setModuleFilter(e.target.value); setPage(1); }} className={fieldClass}>
              <option value="">كل الوحدات</option>
              <option value="patients">المرضى</option>
              <option value="prisoners">السجناء</option>
              <option value="finance">المالية</option>
              <option value="pharmacy">الصيدلية</option>
              <option value="system">النظام</option>
            </select>
          </div>

          {loading ? <LoadingBlock label="جارٍ تحميل السجل..." /> : null}
          {error ? <div className="mt-6 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">{error}</div> : null}

          {!loading && !error ? (
            <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
              <div>
                {logs.length === 0 ? (
                  <EmptyState title="لا توجد نتائج" description="لا توجد سجلات مطابقة للفلاتر الحالية." />
                ) : (
                  <div className="space-y-3">
                    {logs.map((log) => (
                      <button
                        key={log.id}
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className={`block w-full rounded-[1.5rem] border p-4 text-right transition ${
                          selectedLog?.id === log.id
                            ? "border-[var(--accent)]/40 bg-[var(--surface-1)]"
                            : "border-[var(--border-color)] bg-[var(--surface-2)]"
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-[var(--border-color)] px-3 py-1 text-[11px] font-black">{log.action}</span>
                          <span className="text-xs text-[var(--muted)]">{log.module}</span>
                        </div>
                        <p className="mt-3 font-black">{log.entityName || log.description}</p>
                        <p className="mt-2 text-sm text-[var(--muted)]">{log.description}</p>
                        <p className="mt-3 text-xs text-[var(--muted)]">{new Date(log.createdAt).toLocaleString("ar-YE")}</p>
                      </button>
                    ))}
                  </div>
                )}

                {meta && meta.totalPages > 1 ? (
                  <div className="mt-4 flex items-center justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                    <button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)} className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm font-black disabled:opacity-50">السابق</button>
                    <span className="text-sm font-black text-[var(--muted)]">صفحة {page} من {meta.totalPages}</span>
                    <button type="button" disabled={page === meta.totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm font-black disabled:opacity-50">التالي</button>
                  </div>
                ) : null}
              </div>

              <div className="glass-panel rounded-[1.75rem] p-5">
                <h2 className="text-2xl font-black">تفاصيل العملية</h2>
                {!selectedLog ? (
                  <div className="mt-6">
                    <EmptyState title="اختر عملية" description="اختر عنصرًا من القائمة لعرض التفاصيل." />
                  </div>
                ) : (
                  <div className="mt-5 space-y-4 text-sm">
                    <MetaRow label="الوصف" value={selectedLog.description} />
                    <MetaRow label="المعرف" value={selectedLog.entityId || "-"} />
                    <MetaRow label="اسم الكيان" value={selectedLog.entityName || "-"} />
                    <MetaRow label="المنفذ" value={selectedLog.userName || "النظام"} />
                    <MetaRow label="IP" value={selectedLog.ipAddress || "-"} />
                    <JsonBlock label="القيم القديمة" value={selectedLog.oldValues} tone="rose" />
                    <JsonBlock label="القيم الجديدة" value={selectedLog.newValues} tone="emerald" />
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </ProtectedPage>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      <p className="mt-2 font-black">{value}</p>
    </div>
  );
}

function JsonBlock({ label, value, tone }: { label: string; value?: string | null; tone: "rose" | "emerald" }) {
  if (!value) return null;
  let parsed = value;
  try {
    parsed = JSON.stringify(JSON.parse(value), null, 2);
  } catch {}

  return (
    <div>
      <p className={`mb-2 font-black ${tone === "rose" ? "text-rose-300" : "text-emerald-300"}`}>{label}</p>
      <pre className="overflow-x-auto rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-xs leading-6 text-[var(--text-muted)]">
        {parsed}
      </pre>
    </div>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
