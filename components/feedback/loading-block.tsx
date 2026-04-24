export default function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="glass-panel rounded-[2rem] p-8 text-center">
      <div className="mx-auto h-12 w-12 animate-pulse rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/15" />
      <p className="mt-4 text-sm font-bold text-[var(--text-muted)]">{label}</p>
    </div>
  );
}
