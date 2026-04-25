export default function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="glass-panel rounded-[2rem] p-8 text-center">
      <div className="mx-auto flex max-w-sm flex-col gap-3">
        <div className="skeleton-line mx-auto h-12 w-12 rounded-full" />
        <div className="skeleton-line h-4 rounded-full" />
        <div className="skeleton-line mx-auto h-4 w-2/3 rounded-full" />
      </div>
      <p className="mt-5 text-sm font-bold text-[var(--text-muted)]">{label}</p>
    </div>
  );
}
