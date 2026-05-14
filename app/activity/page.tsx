"use client";

import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import ProtectedPage from "@/components/layout/protected-page";
import MobileListCard from "@/components/shared/mobile-list-card";
import { useAuditLog } from "@/hooks/use-audit-log";
import { useUsersData } from "@/hooks/use-system-data";
import type { AuditAction } from "@/types/audit";

const ALL = "الكل";

const actionOptions: Array<AuditAction | typeof ALL> = [ALL, "إضافة", "تعديل", "حذف", "دخول", "خروج", "رفض وصول"];

export default function ActivityPage() {
  const { entries } = useAuditLog();
  const { records: users } = useUsersData();
  const [search, setSearch] = useState("");
  const [selectedAction, setSelectedAction] = useState<AuditAction | typeof ALL>(ALL);
  const [selectedActor, setSelectedActor] = useState(ALL);
  const [selectedDate, setSelectedDate] = useState("");

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase();

    return entries.filter((entry) => {
      const matchesSearch =
        !query ||
        [entry.actorName, entry.module, entry.details, entry.entityName ?? "", entry.action]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(query));

      const matchesAction = selectedAction === ALL || entry.action === selectedAction;
      const matchesActor = selectedActor === ALL || entry.actorName === selectedActor;
      const matchesDate = !selectedDate || entry.createdAt.slice(0, 10) === selectedDate;

      return matchesSearch && matchesAction && matchesActor && matchesDate;
    });
  }, [entries, search, selectedAction, selectedActor, selectedDate]);

  const actorOptions = [
    ...new Set(users.map((user) => user.name)),
    ...new Set(entries.map((entry) => entry.actorName)),
  ].filter((value, index, array) => value && array.indexOf(value) === index);

  return (
    <ProtectedPage section="activity">
      <div className="page-shell space-y-3">
        <section className="hero-panel">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[var(--accent)]">More</p>
          <h1 className="mt-1 text-lg font-black">سجل النشاط والعمليات</h1>
          <p className="mt-2 text-[12px] leading-6 text-[var(--text-muted)]">
            متابعة الإضافات والتعديلات والحذف والدخول والخروج ضمن واجهة مضغوطة مناسبة للهاتف.
          </p>
        </section>

        <section className="glass-panel space-y-3">
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
            <Field label="بحث">
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث بالمستخدم أو الوحدة أو الوصف" className="field-control" />
            </Field>
            <Field label="نوع العملية">
              <select value={selectedAction} onChange={(event) => setSelectedAction(event.target.value as AuditAction | typeof ALL)} className="field-control">
                {actionOptions.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="المستخدم">
              <select value={selectedActor} onChange={(event) => setSelectedActor(event.target.value)} className="field-control">
                <option value={ALL}>{ALL}</option>
                {actorOptions.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </Field>
            <Field label="التاريخ">
              <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} className="field-control" />
            </Field>
          </div>
        </section>

        <section className="glass-panel space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[var(--accent)]">Audit</p>
              <h2 className="text-base font-black">العمليات المسجلة</h2>
            </div>
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] font-black">{filteredEntries.length} سجل</span>
          </div>

          {filteredEntries.length ? (
            <div className="space-y-2">
              {filteredEntries.map((entry) => (
                <MobileListCard
                  key={entry.id}
                  defaultOpen={false}
                  title={entry.entityName ?? entry.entityId ?? "سجل نشاط"}
                  subtitle={`${entry.module} • ${entry.actorName}`}
                  meta={new Date(entry.createdAt).toLocaleString("ar-YE")}
                  statusBadge={<span className={`rounded-full px-2 py-1 text-[10px] font-black ${actionTone(entry.action)}`}>{entry.action}</span>}
                  details={
                    <div className="grid gap-2">
                      <InfoRow label="الوحدة" value={entry.module} />
                      <InfoRow label="المستخدم" value={entry.actorName} />
                      <InfoRow label="الوصف" value={entry.details} />
                      <InfoRow label="التاريخ" value={new Date(entry.createdAt).toLocaleString("ar-YE")} />
                    </div>
                  }
                />
              ))}
            </div>
          ) : (
            <EmptyState title="لا توجد أنشطة مطابقة" description="غيّر البحث أو الفلاتر لعرض سجلات أخرى." />
          )}
        </section>
      </div>
    </ProtectedPage>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[12px] font-bold text-[var(--text-soft)]">{label}</span>
      {children}
    </label>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[0.95rem] border border-white/10 bg-white/[0.03] p-3">
      <p className="text-[10px] text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-sm font-bold">{value}</p>
    </div>
  );
}

function actionTone(action: AuditAction) {
  if (action === "حذف" || action === "رفض وصول") return "bg-rose-500/12 text-rose-300";
  if (action === "إضافة" || action === "دخول") return "bg-emerald-500/12 text-emerald-300";
  if (action === "خروج") return "bg-amber-500/12 text-amber-300";
  return "bg-sky-500/12 text-sky-300";
}
