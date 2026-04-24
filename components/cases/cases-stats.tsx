import type { CaseRecord } from "@/types/case";
import { formatCurrency, getCaseFinancialStatus, getCaseRemainingAmount } from "@/lib/cases";

interface CasesStatsProps {
  cases: CaseRecord[];
}

export default function CasesStats({ cases }: CasesStatsProps) {
  const totalCases = cases.length;
  const prisonerCases = cases.filter((item) => item.isPrisoner).length;
  const criticalCases = cases.filter((item) => item.caseType === "حالة حرجة").length;
  const deceasedCases = cases.filter((item) => item.beneficiaryStatus === "متوفى").length;
  const endingSoon = cases.filter((item) => getCaseFinancialStatus(item) === "قارب على الانتهاء").length;
  const totalUsed = cases.reduce((sum, item) => sum + item.usedAmount, 0);
  const totalRemaining = cases.reduce((sum, item) => {
    const remaining = getCaseRemainingAmount(item);
    return remaining === null ? sum : sum + remaining;
  }, 0);

  const cards = [
    { title: "إجمالي الحالات", value: totalCases.toString() },
    { title: "السجناء الخارجون للعلاج", value: prisonerCases.toString() },
    { title: "الحالات الحرجة", value: criticalCases.toString() },
    { title: "حالات الوفاة", value: deceasedCases.toString() },
    { title: "قارب على الانتهاء", value: endingSoon.toString() },
    { title: "إجمالي المصروف", value: formatCurrency(totalUsed) },
    { title: "إجمالي المتبقي المحدود", value: formatCurrency(totalRemaining) },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.title}
          className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 shadow-xl shadow-slate-950/20"
        >
          <p className="text-sm text-slate-400">{card.title}</p>
          <h3 className="mt-3 text-3xl font-black text-white">{card.value}</h3>
        </div>
      ))}
    </div>
  );
}
