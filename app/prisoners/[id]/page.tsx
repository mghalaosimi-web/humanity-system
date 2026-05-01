"use client";

import { use, useState } from "react";
import Link from "next/link";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import PrisonerDetailHeader from "@/components/prisoners/prisoner-detail-header";
import PrisonerProfileTab from "@/components/prisoners/prisoner-profile-tab";
import PrisonerCasesTab from "@/components/prisoners/prisoner-cases-tab";
import PrisonerFinanceTab from "@/components/prisoners/prisoner-finance-tab";
import PrisonerSupportersTab from "@/components/prisoners/prisoner-supporters-tab";
import PrisonerTimelineTab from "@/components/prisoners/prisoner-timeline-tab";
import PrisonerAttachmentsTab from "@/components/prisoners/prisoner-attachments-tab";
import { usePrisonerDetail } from "@/hooks/use-prisoner-detail";

const TABS = [
  { key: "profile", label: "الملف" },
  { key: "cases", label: "القضية" },
  { key: "finance", label: "المالية" },
  { key: "supporters", label: "الداعمين" },
  { key: "timeline", label: "السجل" },
  { key: "attachments", label: "المرفقات" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function PrisonerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const numericId = Number(id);
  const [activeTab, setActiveTab] = useState<TabKey>("profile");

  const {
    prisoner,
    cases,
    transactions,
    contributions,
    attachments,
    logs,
    supporters,
    isReady,
    addCase,
    addTransaction,
    addContribution,
    addAttachment,
    addLog,
  } = usePrisonerDetail(numericId);

  return (
    <ProtectedPage section="prisoners">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-6">
          {/* Back link */}
          <Link href="/prisoners" className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-bold transition hover:border-[var(--accent)]/40">
            → العودة لقائمة السجناء
          </Link>

          {!isReady ? <LoadingBlock label="جاري تحميل ملف السجين..." /> : null}

          {isReady && !prisoner ? (
            <div className="glass-panel rounded-[2rem] p-8 text-center">
              <h2 className="text-2xl font-black">السجين غير موجود</h2>
              <p className="mt-3 text-[var(--text-muted)]">تعذر العثور على السجين بالمعرف المحدد.</p>
            </div>
          ) : null}

          {prisoner ? (
            <>
              <PrisonerDetailHeader prisoner={prisoner} />

              {/* Tabs */}
              <div className="flex flex-wrap gap-2">
                {TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`rounded-2xl px-5 py-3 text-sm font-black transition ${
                      activeTab === tab.key
                        ? "border border-[var(--accent)]/40 bg-[var(--accent)]/15 text-[var(--accent)]"
                        : "border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:border-[var(--accent)]/20"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <section className="glass-panel rounded-[2rem] p-6">
                {activeTab === "profile" ? <PrisonerProfileTab prisoner={prisoner} /> : null}
                {activeTab === "cases" ? <PrisonerCasesTab cases={cases} onAddCase={addCase} /> : null}
                {activeTab === "finance" ? <PrisonerFinanceTab prisoner={prisoner} transactions={transactions} onAddTransaction={addTransaction} /> : null}
                {activeTab === "supporters" ? <PrisonerSupportersTab contributions={contributions} supporters={supporters} onAddContribution={addContribution} /> : null}
                {activeTab === "timeline" ? <PrisonerTimelineTab logs={logs} /> : null}
                {activeTab === "attachments" ? <PrisonerAttachmentsTab attachments={attachments} onAddAttachment={addAttachment} /> : null}
              </section>
            </>
          ) : null}
        </div>
      </div>
    </ProtectedPage>
  );
}
