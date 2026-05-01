"use client";

import { useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import type { PrisonerCaseRecord } from "@/types/prisoner";

interface PrisonerCasesTabProps {
  cases: PrisonerCaseRecord[];
  onAddCase: (payload: Record<string, unknown>) => Promise<unknown>;
}

const CASE_STATUSES = ["قيد النظر", "حكم صادر", "استئناف", "محكوم", "مفرج"];

export default function PrisonerCasesTab({ cases, onAddCase }: PrisonerCasesTabProps) {
  const [showForm, setShowForm] = useState(false);
  const [description, setDescription] = useState("");
  const [courtName, setCourtName] = useState("");
  const [lawyerName, setLawyerName] = useState("");
  const [status, setStatus] = useState("قيد النظر");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    setIsSubmitting(true);
    try {
      await onAddCase({ description, courtName, lawyerName, status });
      setDescription("");
      setCourtName("");
      setLawyerName("");
      setStatus("قيد النظر");
      setShowForm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-black">قضايا السجين</h3>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-2 text-sm font-black text-[var(--accent)] transition hover:bg-[var(--accent)]/20"
        >
          {showForm ? "إلغاء" : "إضافة قضية"}
        </button>
      </div>

      {showForm ? (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-bold">وصف القضية *</label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="وصف تفصيلي للقضية" className={fieldClass + " min-h-20"} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold">اسم المحكمة</label>
              <input value={courtName} onChange={(e) => setCourtName(e.target.value)} placeholder="مثال: المحكمة الجزائية" className={fieldClass} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold">اسم المحامي</label>
              <input value={lawyerName} onChange={(e) => setLawyerName(e.target.value)} placeholder="اسم المحامي" className={fieldClass} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold">حالة القضية</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className={fieldClass}>
                {CASE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <button type="submit" disabled={isSubmitting || !description.trim()} className="accent-button rounded-2xl px-5 py-2.5 text-sm font-black disabled:opacity-60">
            {isSubmitting ? "جارٍ الحفظ..." : "حفظ القضية"}
          </button>
        </form>
      ) : null}

      {cases.length === 0 ? (
        <EmptyState title="لا توجد قضايا مسجلة" description="أضف قضية جديدة لتظهر هنا." />
      ) : (
        <div className="space-y-3">
          {cases.map((c) => (
            <article key={c.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex-1">
                  <p className="font-black">{c.description}</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
                    {c.courtName ? <span>المحكمة: {c.courtName}</span> : null}
                    {c.lawyerName ? <span>• المحامي: {c.lawyerName}</span> : null}
                    <span>• آخر تحديث: {new Date(c.lastUpdateDate).toLocaleDateString("ar-YE")}</span>
                  </div>
                </div>
                <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-black text-sky-300">
                  {c.status}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

const fieldClass = "w-full rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
