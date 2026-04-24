"use client";

import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import ProtectedPage from "@/components/layout/protected-page";
import { useAuditLog } from "@/hooks/use-audit-log";
import { useUsersData } from "@/hooks/use-system-data";
import type { AuditAction } from "@/types/audit";

const actionOptions: Array<AuditAction | "الكل"> = [
  "الكل",
  "إضافة",
  "تعديل",
  "حذف",
  "دخول",
  "خروج",
  "رفض وصول",
];

export default function ActivityPage() {
  const { entries } = useAuditLog();
  const { records: users } = useUsersData();
  const [search, setSearch] = useState("");
  const [selectedAction, setSelectedAction] = useState<AuditAction | "الكل">("الكل");
  const [selectedActor, setSelectedActor] = useState("الكل");
  const [selectedDate, setSelectedDate] = useState("");

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase();

    return entries.filter((entry) => {
      const matchesSearch =
        !query ||
        [
          entry.actorName,
          entry.module,
          entry.details,
          entry.entityName ?? "",
          entry.action,
        ].some((value) => value.toLowerCase().includes(query));

      const matchesAction = selectedAction === "الكل" || entry.action === selectedAction;
      const matchesActor = selectedActor === "الكل" || entry.actorName === selectedActor;
      const matchesDate =
        !selectedDate || entry.createdAt.slice(0, 10) === selectedDate;

      return matchesSearch && matchesAction && matchesActor && matchesDate;
    });
  }, [entries, search, selectedAction, selectedActor, selectedDate]);

  const actorOptions = [
    ...new Set(users.map((user) => user.name)),
    ...new Set(entries.map((entry) => entry.actorName)),
  ].filter((value, index, array) => value && array.indexOf(value) === index);

  return (
    <ProtectedPage section="activity">
      <div className="page-shell space-y-8">
        <section className="hero-panel rounded-[2rem] p-6">
          <p className="text-sm font-bold text-[var(--accent)]">سجل النشاط</p>
          <h1 className="mt-2 text-3xl font-black">
            متابعة العمليات والأنشطة داخل النظام
          </h1>
          <p className="mt-3 max-w-4xl leading-8 text-[var(--text-muted)]">
            تعرض هذه الصفحة من أضاف أو عدل أو حذف أو سجل الدخول والخروج، مع إمكانية
            البحث والفلترة حسب المستخدم ونوع العملية والتاريخ.
          </p>
        </section>

        <section className="glass-panel rounded-[2rem] p-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Field label="بحث">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="ابحث بالمستخدم أو الوحدة أو الوصف"
                className="field-control"
              />
            </Field>
            <Field label="نوع العملية">
              <select
                value={selectedAction}
                onChange={(event) =>
                  setSelectedAction(event.target.value as AuditAction | "الكل")
                }
                className="field-control"
              >
                {actionOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="المستخدم">
              <select
                value={selectedActor}
                onChange={(event) => setSelectedActor(event.target.value)}
                className="field-control"
              >
                <option value="الكل">الكل</option>
                {actorOptions.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="التاريخ">
              <input
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
                className="field-control"
              />
            </Field>
          </div>
        </section>

        <section className="glass-panel rounded-[2rem] p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[var(--accent)]">آخر الأنشطة</p>
              <h2 className="text-2xl font-black">العمليات المسجلة</h2>
            </div>
            <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-black">
              {filteredEntries.length} سجل
            </span>
          </div>

          {filteredEntries.length ? (
            <div className="table-shell">
              <table className="w-full min-w-[1100px] text-right">
                <thead>
                  <tr>
                    {[
                      "العملية",
                      "الكيان",
                      "الوحدة",
                      "المستخدم",
                      "الوصف",
                      "التاريخ",
                    ].map((head) => (
                      <th
                        key={head}
                        className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--text-muted)]"
                      >
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredEntries.map((entry) => (
                    <tr key={entry.id}>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">
                        <span
                          className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${actionTone(entry.action)}`}
                        >
                          {entry.action}
                        </span>
                      </td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm">
                        {entry.entityName ?? entry.entityId ?? "غير محدد"}
                      </td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--text-muted)]">
                        {entry.module}
                      </td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--text-muted)]">
                        {entry.actorName}
                      </td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--text-muted)]">
                        {entry.details}
                      </td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--text-muted)]">
                        {new Date(entry.createdAt).toLocaleString("ar-YE")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="لا توجد أنشطة مطابقة"
              description="غيّر معايير البحث أو الفلترة لعرض سجلات النشاط المطلوبة."
            />
          )}
        </section>
      </div>
    </ProtectedPage>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-bold">{label}</label>
      {children}
    </div>
  );
}

function actionTone(action: AuditAction) {
  if (action === "حذف" || action === "رفض وصول") {
    return "border-rose-500/30 bg-rose-500/10 text-rose-300";
  }
  if (action === "إضافة" || action === "دخول") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
  }
  if (action === "خروج") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-300";
  }
  return "border-sky-500/30 bg-sky-500/10 text-sky-300";
}
