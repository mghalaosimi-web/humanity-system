"use client";

type Segment = {
  label: string;
  value: number;
  color: string;
};

export default function DonutChartCard({
  title,
  subtitle,
  segments,
}: {
  title: string;
  subtitle: string;
  segments: Segment[];
}) {
  const total = Math.max(segments.reduce((sum, segment) => sum + segment.value, 0), 1);
  const chartSegments = segments.map((segment, index) => {
    const previousTotal = segments
      .slice(0, index)
      .reduce((sum, current) => sum + current.value, 0);

    return {
      ...segment,
      dash: (segment.value / total) * 264,
      offset: (previousTotal / total) * 264,
    };
  });

  return (
    <div className="glass-panel rounded-[2rem] p-6">
      <p className="text-sm font-bold text-[var(--accent)]">{title}</p>
      <h3 className="mt-2 text-xl font-black">{subtitle}</h3>

      <div className="mt-5 grid gap-4 lg:grid-cols-[12rem_1fr] lg:items-center">
        <div className="mx-auto w-full max-w-[12rem]">
          <svg viewBox="0 0 120 120" className="h-44 w-full">
            <circle cx="60" cy="60" r="42" fill="none" stroke="var(--border-color)" strokeWidth="14" />
            {chartSegments.map((segment) => {
              return (
                <circle
                  key={segment.label}
                  cx="60"
                  cy="60"
                  r="42"
                  fill="none"
                  stroke={segment.color}
                  strokeWidth="14"
                  strokeDasharray={`${segment.dash} 264`}
                  strokeDashoffset={-segment.offset}
                  strokeLinecap="round"
                  transform="rotate(-90 60 60)"
                />
              );
            })}
            <text x="60" y="56" textAnchor="middle" fill="var(--text-muted)" fontSize="10">
              إجمالي
            </text>
            <text x="60" y="70" textAnchor="middle" fill="var(--text-primary)" fontSize="16" fontWeight="800">
              {total}
            </text>
          </svg>
        </div>

        <div className="space-y-3">
          {segments.map((segment) => (
            <div key={segment.label} className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: segment.color }} />
                <span className="font-bold">{segment.label}</span>
              </div>
              <span className="text-sm font-black text-[var(--text-muted)]">{segment.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
