"use client";

type Point = {
  label: string;
  value: number;
};

export default function LineChartCard({
  title,
  subtitle,
  points,
}: {
  title: string;
  subtitle: string;
  points: Point[];
}) {
  const width = 420;
  const height = 180;
  const padding = 20;
  const max = Math.max(...points.map((point) => point.value), 1);

  const path = points
    .map((point, index) => {
      const x = padding + (index * (width - padding * 2)) / Math.max(points.length - 1, 1);
      const y = height - padding - (point.value / max) * (height - padding * 2);
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");

  return (
    <div className="glass-panel rounded-[2rem] p-6">
      <p className="text-sm font-bold text-[var(--accent)]">{title}</p>
      <h3 className="mt-2 text-xl font-black">{subtitle}</h3>

      <div className="mt-5 rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full">
          {[0.25, 0.5, 0.75].map((ratio) => {
            const y = height - padding - ratio * (height - padding * 2);
            return (
              <line
                key={ratio}
                x1={padding}
                y1={y}
                x2={width - padding}
                y2={y}
                stroke="var(--border-color)"
                strokeDasharray="4 6"
              />
            );
          })}
          <path
            d={path}
            fill="none"
            stroke="url(#trendGradient)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {points.map((point, index) => {
            const x = padding + (index * (width - padding * 2)) / Math.max(points.length - 1, 1);
            const y = height - padding - (point.value / max) * (height - padding * 2);
            return (
              <g key={point.label}>
                <circle cx={x} cy={y} r="5" fill="var(--accent)" />
                <text x={x} y={height - 2} textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                  {point.label}
                </text>
              </g>
            );
          })}
          <defs>
            <linearGradient id="trendGradient" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor="var(--accent)" />
              <stop offset="100%" stopColor="var(--accent-strong)" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    </div>
  );
}
