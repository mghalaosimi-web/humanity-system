"use client";

type Props = {
  page: number;
  totalPages: number;
  totalItems: number;
  rangeStart: number;
  rangeEnd: number;
  onPageChange: (page: number) => void;
  onNext: () => void;
  onPrevious: () => void;
};

export default function PaginationControls({
  page,
  totalPages,
  totalItems,
  rangeStart,
  rangeEnd,
  onPageChange,
  onNext,
  onPrevious,
}: Props) {
  if (totalItems <= 0 || totalPages <= 1) {
    return null;
  }

  const startPage = Math.max(1, page - 2);
  const endPage = Math.min(totalPages, startPage + 4);
  const pageNumbers = Array.from({ length: endPage - startPage + 1 }, (_, index) => startPage + index);

  return (
    <div className="mt-5 flex flex-col gap-3 rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-4 md:flex-row md:items-center md:justify-between">
      <p className="text-sm text-[var(--text-muted)]">
        عرض <span className="font-black text-[var(--text-primary)]">{rangeStart}</span> إلى{" "}
        <span className="font-black text-[var(--text-primary)]">{rangeEnd}</span> من أصل{" "}
        <span className="font-black text-[var(--text-primary)]">{totalItems}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onPrevious}
          disabled={page === 1}
          className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-2 text-sm font-bold disabled:opacity-40"
        >
          السابق
        </button>
        {pageNumbers.map((pageNumber) => (
          <button
            key={pageNumber}
            type="button"
            onClick={() => onPageChange(pageNumber)}
            className={`rounded-xl px-3 py-2 text-sm font-black transition ${
              pageNumber === page
                ? "bg-[var(--accent)] text-slate-950"
                : "border border-[var(--border-color)] bg-[var(--surface-1)] text-[var(--text-primary)]"
            }`}
          >
            {pageNumber}
          </button>
        ))}
        <button
          type="button"
          onClick={onNext}
          disabled={page === totalPages}
          className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-2 text-sm font-bold disabled:opacity-40"
        >
          التالي
        </button>
      </div>
    </div>
  );
}
