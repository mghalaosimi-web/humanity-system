"use client";

import { useEffect, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import { formatCurrency } from "@/lib/cases";
import type { PrisonerRecord, PrisonerTransactionRecord } from "@/types/prisoner";

interface Props {
  prisoner: PrisonerRecord;
  transactions: PrisonerTransactionRecord[];
  onAddTransaction: (p: Record<string, unknown>) => Promise<unknown>;
}

interface AccountOpt { id: number; code: string; name: string; }
interface CostCenterOpt { id: number; name: string; }

export default function PrisonerFinanceTab({ prisoner, transactions, onAddTransaction }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("EXPENSE");
  const [accountId, setAccountId] = useState("");
  const [costCenterId, setCostCenterId] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [accounts, setAccounts] = useState<AccountOpt[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenterOpt[]>([]);

  useEffect(() => {
    void fetch("/api/accounts").then(r => r.json()).then(d => setAccounts(d.data ?? [])).catch(() => {});
    void fetch("/api/cost-centers").then(r => r.json()).then(d => setCostCenters(d.data ?? d ?? [])).catch(() => {});
  }, []);

  const remaining = Math.max(prisoner.totalRequiredAmount - prisoner.totalPaidAmount, 0);
  const fc = "w-full rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-2.5 text-sm outline-none transition focus:border-[var(--accent)]/60";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;
    setIsSubmitting(true);
    try {
      await onAddTransaction({ amount: Number(amount), type, accountId: accountId ? Number(accountId) : null, costCenterId: costCenterId ? Number(costCenterId) : null, notes });
      setAmount(""); setNotes(""); setShowForm(false);
    } finally { setIsSubmitting(false); }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-4">
        <Card label="إجمالي المطلوب" value={formatCurrency(prisoner.totalRequiredAmount)} />
        <Card label="إجمالي المدفوع" value={formatCurrency(prisoner.totalPaidAmount)} cls="text-emerald-400" />
        <Card label="المتبقي" value={formatCurrency(remaining)} cls="text-[var(--accent)]" accent />
        <Card label="عدد العمليات" value={String(transactions.length)} />
      </div>

      <div className="flex items-center justify-between">
        <h3 className="text-lg font-black">العمليات المالية</h3>
        <button type="button" onClick={() => setShowForm(!showForm)} className="rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-2 text-sm font-black text-[var(--accent)]">
          {showForm ? "إلغاء" : "إضافة عملية"}
        </button>
      </div>

      {showForm ? (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div><label className="mb-1 block text-sm font-bold">المبلغ *</label><input type="number" value={amount} onChange={e => setAmount(e.target.value)} className={fc} /></div>
            <div><label className="mb-1 block text-sm font-bold">النوع</label><select value={type} onChange={e => setType(e.target.value)} className={fc}><option value="EXPENSE">مصروف</option><option value="INCOME">إيراد</option></select></div>
            <div><label className="mb-1 block text-sm font-bold">الحساب المحاسبي</label><select value={accountId} onChange={e => setAccountId(e.target.value)} className={fc}><option value="">بدون</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}</select></div>
            <div><label className="mb-1 block text-sm font-bold">مركز التكلفة</label><select value={costCenterId} onChange={e => setCostCenterId(e.target.value)} className={fc}><option value="">بدون</option>{costCenters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div className="md:col-span-2"><label className="mb-1 block text-sm font-bold">ملاحظات</label><input value={notes} onChange={e => setNotes(e.target.value)} className={fc} /></div>
          </div>
          <button type="submit" disabled={isSubmitting || !amount} className="accent-button rounded-2xl px-5 py-2.5 text-sm font-black disabled:opacity-60">{isSubmitting ? "جارٍ الحفظ..." : "حفظ العملية"}</button>
        </form>
      ) : null}

      {transactions.length === 0 ? (
        <EmptyState title="لا توجد عمليات مالية" description="أضف عملية مالية جديدة مرتبطة بحساب محاسبي." />
      ) : (
        <div className="table-shell">
          <table className="w-full min-w-[700px] text-right">
            <thead className="text-sm text-[var(--text-muted)]">
              <tr>{["التاريخ", "النوع", "المبلغ", "الحساب", "مركز التكلفة", "ملاحظات"].map(h => <th key={h} className="border-b border-[var(--border-color)] px-4 py-3 font-bold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {transactions.map(t => (
                <tr key={t.id} className="border-t border-[var(--border-color)]">
                  <td className="px-4 py-3 text-sm">{new Date(t.date).toLocaleDateString("ar-YE")}</td>
                  <td className="px-4 py-3"><span className={`rounded-full border px-3 py-1 text-xs font-black ${t.type === "INCOME" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-rose-500/30 bg-rose-500/10 text-rose-300"}`}>{t.type === "INCOME" ? "إيراد" : "مصروف"}</span></td>
                  <td className="px-4 py-3 font-black">{formatCurrency(t.amount)}</td>
                  <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{t.accountName ?? "—"}</td>
                  <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{t.costCenterName ?? "—"}</td>
                  <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{t.notes || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Card({ label, value, cls, accent }: { label: string; value: string; cls?: string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 text-center ${accent ? "border-[var(--accent)]/20 bg-[var(--accent)]/5" : "border-[var(--border-color)] bg-[var(--surface-2)]"}`}>
      <p className={`text-xs font-bold ${accent ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}`}>{label}</p>
      <p className={`mt-2 text-xl font-black ${cls ?? ""}`}>{value}</p>
    </div>
  );
}
