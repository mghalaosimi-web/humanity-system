import { PrisonerRecord } from "@/types/prisoner";

interface PrisonersStatsProps {
  prisoners: PrisonerRecord[];
  totals?: {
    totalPrisoners?: number;
    referredToSanaaCount?: number;
    nearingEndCount?: number;
    endedCount?: number;
  };
}

export default function PrisonersStats({ prisoners, totals }: PrisonersStatsProps) {
  const isEndingSoon = (approvedAmount: number, usedAmount: number, approvedType: string) =>
    !approvedType.includes("مفتوح") &&
    approvedAmount > 0 &&
    usedAmount < approvedAmount &&
    usedAmount >= approvedAmount * 0.8;
  const isEnded = (approvedAmount: number, usedAmount: number, approvedType: string) =>
    !approvedType.includes("مفتوح") &&
    approvedAmount > 0 &&
    usedAmount >= approvedAmount;
  const stats = [
    {
      title: "إجمالي السجناء",
      value: String(totals?.totalPrisoners ?? prisoners.length),
      hint: "كل السجناء الخارجين للعلاج",
    },
    {
      title: "المحولون إلى صنعاء",
      value: String(
        totals?.referredToSanaaCount ?? prisoners.filter((item) => item.referredToSanaa).length,
      ),
      hint: "حالات تحويل خاصة غالبًا أعلى تكلفة",
    },
    {
      title: "قارب على الانتهاء",
      value: String(
        totals?.nearingEndCount ??
          prisoners.filter((item) => isEndingSoon(item.approvedAmount, item.usedAmount, item.approvedType)).length,
      ),
      hint: "استهلاك 80% أو أكثر من الاعتماد",
    },
    {
      title: "اعتمادات منتهية",
      value: String(
        totals?.endedCount ??
          prisoners.filter((item) => isEnded(item.approvedAmount, item.usedAmount, item.approvedType)).length,
      ),
      hint: "تحتاج قرار تمديد أو إغلاق",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {stats.map((item) => (
        <div key={item.title} className="glass-panel rounded-[1.75rem] p-5">
          <p className="text-sm text-[var(--text-muted)]">{item.title}</p>
          <h3 className="mt-3 text-3xl font-black">{item.value}</h3>
          <p className="mt-2 text-xs leading-6 text-[var(--text-muted)]">
            {item.hint}
          </p>
        </div>
      ))}
    </div>
  );
}

