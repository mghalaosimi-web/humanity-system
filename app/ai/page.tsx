"use client";

import { useMemo, useState } from "react";
import ProtectedPage from "@/components/layout/protected-page";
import {
  useCasesData,
  usePharmacyData,
  usePrisonersData,
  useSuppliesData,
} from "@/hooks/use-system-data";
import { formatCurrency } from "@/lib/cases";
import { runSmartSearch, type SmartSearchEntity } from "@/lib/smart-search";

const exampleQuestions = [
  "ابحث عن أحمد",
  "كم صرف على خالد؟",
  "ما حالة عبدالله؟",
  "ما الأدوية المسجلة لأحمد؟",
  "هل توجد مستلزمات لخالد؟",
];

export default function SmartSearchPage() {
  const { records: cases, isReady: casesReady } = useCasesData();
  const { records: prisoners, isReady: prisonersReady } = usePrisonersData();
  const { records: treatments, isReady: pharmacyReady } = usePharmacyData();
  const { records: supplies, isReady: suppliesReady } = useSuppliesData();
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");

  const isReady = casesReady && prisonersReady && pharmacyReady && suppliesReady;
  const result = useMemo(
    () =>
      runSmartSearch({
        query: submittedQuery,
        cases,
        prisoners,
        treatments,
        supplies,
      }),
    [cases, prisoners, submittedQuery, supplies, treatments],
  );

  const submitSearch = (nextQuery = query) => {
    setQuery(nextQuery);
    setSubmittedQuery(nextQuery);
  };

  return (
    <ProtectedPage section="ai">
      <div className="page-shell space-y-8">
        <section className="hero-panel overflow-hidden p-6 lg:p-8">
          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
            <div>
              <p className="text-sm font-bold text-[var(--accent-strong)]">
                البحث الذكي المحلي
              </p>
              <h1 className="mt-3 max-w-4xl text-3xl font-black md:text-5xl">
                اسأل النظام عن أي حالة أو سجين بلغة طبيعية
              </h1>
              <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
                هذه المرحلة تعمل محليًا بدون OpenAI: يتم تحليل السؤال، استخراج الاسم
                والنية، ثم ربط النتائج بالحالات والسجناء والأدوية والمستلزمات
                والمصروفات. البنية جاهزة لاحقًا للاستبدال بمحرك ذكاء اصطناعي خارجي.
              </p>
            </div>
            <div className="rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5 shadow-2xl">
              <p className="text-sm text-[var(--muted)]">نطاق البحث الحالي</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <MiniStat title="الحالات" value={cases.length.toString()} />
                <MiniStat title="السجناء" value={prisoners.length.toString()} />
                <MiniStat title="الأدوية" value={treatments.length.toString()} />
                <MiniStat title="المستلزمات" value={supplies.length.toString()} />
              </div>
            </div>
          </div>
        </section>

        <section className="glass-panel p-5 lg:p-6">
          <form
            className="grid gap-4 lg:grid-cols-[1fr_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              submitSearch();
            }}
          >
            <label className="space-y-2">
              <span className="text-sm font-bold text-[var(--muted)]">
                اكتب سؤالك هنا
              </span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="مثال: كم صرف على أحمد؟"
                className="field-control text-lg"
              />
            </label>
            <button
              type="submit"
              className="accent-button self-end rounded-2xl px-8 py-4 font-black"
            >
              بحث ذكي
            </button>
          </form>

          <div className="mt-5 flex flex-wrap gap-2">
            {exampleQuestions.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => submitSearch(question)}
                className="rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--text)]"
              >
                {question}
              </button>
            ))}
          </div>
        </section>

        {!isReady ? (
          <div className="glass-panel p-8 text-center text-[var(--muted)]">
            جاري تجهيز فهرس البحث الذكي...
          </div>
        ) : null}

        <section className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
          <div className="glass-panel p-6">
            <p className="text-sm font-bold text-[var(--accent-strong)]">
              تحليل السؤال
            </p>
            <h2 className="mt-3 text-2xl font-black">
              {submittedQuery || "لم يتم إدخال سؤال بعد"}
            </h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <InfoPill label="النية" value={result.intent} />
              <InfoPill label="الاسم المستخرج" value={result.extractedName || "غير محدد"} />
              <InfoPill label="عدد النتائج" value={result.entities.length.toString()} />
              <InfoPill label="مصدر التحليل" value="محلي" />
            </div>
            <div className="mt-6 rounded-[1.75rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5 leading-8 text-[var(--text)]">
              {result.answer}
            </div>
            <div className="mt-6">
              <p className="text-sm font-bold text-[var(--muted)]">اقتراحات سريعة</p>
              <div className="mt-3 space-y-2">
                {result.suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => submitSearch(suggestion)}
                    className="block w-full rounded-2xl border border-[var(--border-color)] px-4 py-3 text-right text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--text)]"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {result.entities.length > 0 ? (
              result.entities.map((entity) => (
                <EntityResultCard key={entity.id} entity={entity} />
              ))
            ) : (
              <div className="glass-panel p-8 text-center text-[var(--muted)]">
                ستظهر هنا بيانات الحالة أو السجين، الاعتماد، المصروف، الأدوية
                والمستلزمات عند العثور على نتيجة.
              </div>
            )}
          </div>
        </section>
      </div>
    </ProtectedPage>
  );
}

function EntityResultCard({ entity }: { entity: SmartSearchEntity }) {
  return (
    <article className="glass-panel p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <span className="inline-flex rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-1 text-xs font-bold text-[var(--accent-strong)]">
            {entity.type}
          </span>
          <h2 className="mt-3 text-2xl font-black">{entity.name}</h2>
          <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
            {entity.subtitle} - {entity.hospital} - {entity.branch}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold">
          {entity.financialStatus}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InfoPill
          label="الاعتماد"
          value={
            entity.approvedType === "مفتوح"
              ? "مفتوح"
              : formatCurrency(entity.approvedAmount)
          }
        />
        <InfoPill label="مصروف الاعتماد" value={formatCurrency(entity.usedAmount)} />
        <InfoPill
          label="المتبقي"
          value={
            entity.remainingAmount === null
              ? "مفتوح"
              : formatCurrency(entity.remainingAmount)
          }
        />
        <InfoPill label="الإجمالي مع الملحقات" value={formatCurrency(entity.totalSpent)} />
      </div>

      <div className="mt-5 rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
        <p className="text-sm font-bold text-[var(--muted)]">التشخيص</p>
        <p className="mt-2 leading-8">{entity.diagnosis}</p>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <LinkedList
          title={`الأدوية (${entity.treatments.length})`}
          total={entity.totalTreatments}
          items={entity.treatments.map((item) => ({
            id: item.id,
            title: item.medicineName,
            subtitle: item.diagnosis,
            price: item.price,
          }))}
          emptyMessage="لا توجد أدوية مرتبطة بهذا الاسم."
        />
        <LinkedList
          title={`المستلزمات (${entity.supplies.length})`}
          total={entity.totalSupplies}
          items={entity.supplies.map((item) => ({
            id: item.id,
            title: item.supplyName,
            subtitle: item.supplyType,
            price: item.price,
          }))}
          emptyMessage="لا توجد مستلزمات مرتبطة بهذا الاسم."
        />
      </div>
    </article>
  );
}

function LinkedList({
  title,
  total,
  items,
  emptyMessage,
}: {
  title: string;
  total: number;
  items: Array<{ id: number; title: string; subtitle: string; price: number }>;
  emptyMessage: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-black">{title}</h3>
        <span className="text-sm font-bold text-[var(--accent-strong)]">
          {formatCurrency(total)}
        </span>
      </div>
      <div className="mt-4 space-y-2">
        {items.length > 0 ? (
          items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-3"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-bold">{item.title}</p>
                <span className="text-sm text-[var(--muted)]">
                  {formatCurrency(item.price)}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">{item.subtitle}</p>
            </div>
          ))
        ) : (
          <p className="rounded-2xl border border-dashed border-[var(--border-color)] p-4 text-sm text-[var(--muted)]">
            {emptyMessage}
          </p>
        )}
      </div>
    </div>
  );
}

function MiniStat({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-4">
      <p className="text-xs text-[var(--muted)]">{title}</p>
      <p className="mt-2 text-2xl font-black text-[var(--accent-strong)]">{value}</p>
    </div>
  );
}

function InfoPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-xs font-bold text-[var(--muted)]">{label}</p>
      <p className="mt-2 font-black">{value}</p>
    </div>
  );
}
