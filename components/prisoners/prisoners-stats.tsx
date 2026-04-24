import {
  getPrisonerFinancialStatus,
} from "@/lib/prisoners";
import { PrisonerRecord } from "@/types/prisoner";

interface PrisonersStatsProps {
  prisoners: PrisonerRecord[];
}

export default function PrisonersStats({ prisoners }: PrisonersStatsProps) {
  const stats = [
    {
      title: "إجمالي السجناء",
      value: prisoners.length.toString(),
      hint: "كل السجناء الخارجين للعلاج",
    },
    {
      title: "المحولون إلى صنعاء",
      value: prisoners.filter((item) => item.referredToSanaa).length.toString(),
      hint: "حالات تحويل خاصة غالبًا أعلى تكلفة",
    },
    {
      title: "قارب على الانتهاء",
      value: prisoners
        .filter((item) => getPrisonerFinancialStatus(item) === "قارب على الانتهاء")
        .length.toString(),
      hint: "استهلاك 80% أو أكثر من الاعتماد",
    },
    {
      title: "اعتمادات منتهية",
      value: prisoners
        .filter((item) => getPrisonerFinancialStatus(item) === "منتهي")
        .length.toString(),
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
