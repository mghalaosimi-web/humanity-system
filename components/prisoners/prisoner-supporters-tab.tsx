"use client";

import { useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import { formatCurrency } from "@/lib/cases";
import { SUPPORTER_TYPES } from "@/lib/prisoners";
import type { SupporterContributionRecord, SupporterRecord } from "@/types/prisoner";

interface Props {
  contributions: SupporterContributionRecord[];
  supporters: SupporterRecord[];
  onAddContribution: (p: Record<string, unknown>) => Promise<unknown>;
}

export default function PrisonerSupportersTab({ contributions, supporters, onAddContribution }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [supporterId, setSupporterId] = useState("");
  const [amountCommitted, setAmountCommitted] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fc = "w-full rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-2.5 text-sm outline-none transition focus:border-[var(--accent)]/60";
  const getCommittedAmount = (contribution: SupporterContributionRecord) =>
    contribution.amountCommitted ?? contribution.amount;
  const getPaidAmount = (contribution: SupporterContributionRecord) =>
    contribution.amountPaid ?? contribution.amount;
  const getRemainingAmount = (contribution: SupporterContributionRecord) =>
    contribution.remaining ?? Math.max(getCommittedAmount(contribution) - getPaidAmount(contribution), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supporterId || !amountCommitted) return;
    setIsSubmitting(true);
    try {
      await onAddContribution({
        supporterId: Number(supporterId),
        amount: Number(amountPaid || amountCommitted),
        notes,
      });
      setSupporterId(""); setAmountCommitted(""); setAmountPaid(""); setNotes(""); setShowForm(false);
    } finally { setIsSubmitting(false); }
  };

  const totalCommitted = contributions.reduce((s, c) => s + getCommittedAmount(c), 0);
  const totalPaid = contributions.reduce((s, c) => s + getPaidAmount(c), 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-center">
          <p className="text-xs font-bold text-[var(--text-muted)]">إجمالي الالتزامات</p>
          <p className="mt-2 text-xl font-black">{formatCurrency(totalCommitted)}</p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-center">
          <p className="text-xs font-bold text-[var(--text-muted)]">إجمالي المدفوع</p>
          <p className="mt-2 text-xl font-black text-emerald-400">{formatCurrency(totalPaid)}</p>
        </div>
        <div className="rounded-2xl border border-[var(--accent)]/20 bg-[var(--accent)]/5 p-4 text-center">
          <p className="text-xs font-bold text-[var(--accent)]">المتبقي</p>
          <p className="mt-2 text-xl font-black text-[var(--accent)]">{formatCurrency(Math.max(totalCommitted - totalPaid, 0))}</p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="text-lg font-black">الداعمين</h3>
        <button type="button" onClick={() => setShowForm(!showForm)} className="rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-2 text-sm font-black text-[var(--accent)]">
          {showForm ? "إلغاء" : "إضافة مساهمة"}
        </button>
      </div>

      {showForm ? (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-bold">الداعم *</label>
              <select value={supporterId} onChange={e => setSupporterId(e.target.value)} className={fc}>
                <option value="">اختر داعم</option>
                {supporters.map(s => <option key={s.id} value={s.id}>{s.name} ({s.type})</option>)}
              </select>
            </div>
            <div><label className="mb-1 block text-sm font-bold">المبلغ الملتزم *</label><input type="number" value={amountCommitted} onChange={e => setAmountCommitted(e.target.value)} className={fc} /></div>
            <div><label className="mb-1 block text-sm font-bold">المبلغ المدفوع</label><input type="number" value={amountPaid} onChange={e => setAmountPaid(e.target.value)} className={fc} /></div>
            <div><label className="mb-1 block text-sm font-bold">ملاحظات</label><input value={notes} onChange={e => setNotes(e.target.value)} className={fc} /></div>
          </div>
          <button type="submit" disabled={isSubmitting || !supporterId} className="accent-button rounded-2xl px-5 py-2.5 text-sm font-black disabled:opacity-60">{isSubmitting ? "جارٍ الحفظ..." : "حفظ المساهمة"}</button>
        </form>
      ) : null}

      {contributions.length === 0 ? (
        <EmptyState title="لا توجد مساهمات داعمين" description="أضف مساهمة داعم جديدة لتظهر هنا." />
      ) : (
        <div className="space-y-3">
          {contributions.map(c => (
            <article key={c.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-black">{c.supporterName ?? "داعم غير معروف"}</p>
                  {c.notes ? <p className="mt-1 text-xs text-[var(--text-muted)]">{c.notes}</p> : null}
                </div>
                <div className="flex gap-4 text-sm">
                  <div className="text-center"><p className="text-xs text-[var(--text-muted)]">ملتزم</p><p className="font-black">{formatCurrency(getCommittedAmount(c))}</p></div>
                  <div className="text-center"><p className="text-xs text-[var(--text-muted)]">مدفوع</p><p className="font-black text-emerald-400">{formatCurrency(getPaidAmount(c))}</p></div>
                  <div className="text-center"><p className="text-xs text-[var(--accent)]">متبقي</p><p className="font-black text-[var(--accent)]">{formatCurrency(getRemainingAmount(c))}</p></div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
