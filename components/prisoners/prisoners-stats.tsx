import { PrisonerRecord } from "@/types/prisoner";

interface PrisonersStatsProps {
  prisoners: PrisonerRecord[];
}

export default function PrisonersStats({ prisoners }: PrisonersStatsProps) {
  const isEndingSoon = (approvedAmount: number, usedAmount: number, approvedType: string) =>
    !approvedType.includes("ط§ط¹طھظ…ط§ط¯ ظ…ظپطھظˆط­") &&
    approvedAmount > 0 &&
    usedAmount < approvedAmount &&
    usedAmount >= approvedAmount * 0.8;
  const isEnded = (approvedAmount: number, usedAmount: number, approvedType: string) =>
    !approvedType.includes("ط§ط¹طھظ…ط§ط¯ ظ…ظپطھظˆط­") &&
    approvedAmount > 0 &&
    usedAmount >= approvedAmount;
  const stats = [
    {
      title: "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط³ط¬ظ†ط§ط،",
      value: prisoners.length.toString(),
      hint: "ظƒظ„ ط§ظ„ط³ط¬ظ†ط§ط، ط§ظ„ط®ط§ط±ط¬ظٹظ† ظ„ظ„ط¹ظ„ط§ط¬",
    },
    {
      title: "ط§ظ„ظ…ط­ظˆظ„ظˆظ† ط¥ظ„ظ‰ طµظ†ط¹ط§ط،",
      value: prisoners.filter((item) => item.referredToSanaa).length.toString(),
      hint: "ط­ط§ظ„ط§طھ طھط­ظˆظٹظ„ ط®ط§طµط© ط؛ط§ظ„ط¨ظ‹ط§ ط£ط¹ظ„ظ‰ طھظƒظ„ظپط©",
    },
    {
      title: "ظ‚ط§ط±ط¨ ط¹ظ„ظ‰ ط§ظ„ط§ظ†طھظ‡ط§ط،",
      value: prisoners
        .filter((item) => isEndingSoon(item.approvedAmount, item.usedAmount, item.approvedType))
        .length.toString(),
      hint: "ط§ط³طھظ‡ظ„ط§ظƒ 80% ط£ظˆ ط£ظƒط«ط± ظ…ظ† ط§ظ„ط§ط¹طھظ…ط§ط¯",
    },
    {
      title: "ط§ط¹طھظ…ط§ط¯ط§طھ ظ…ظ†طھظ‡ظٹط©",
      value: prisoners
        .filter((item) => isEnded(item.approvedAmount, item.usedAmount, item.approvedType))
        .length.toString(),
      hint: "طھط­طھط§ط¬ ظ‚ط±ط§ط± طھظ…ط¯ظٹط¯ ط£ظˆ ط¥ط؛ظ„ط§ظ‚",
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

