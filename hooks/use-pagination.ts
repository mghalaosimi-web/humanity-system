"use client";

import { useMemo, useState } from "react";

export function usePagination<T>(items: T[], pageSize = 10) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [currentPage, items, pageSize]);

  return {
    page: currentPage,
    totalPages,
    totalItems: items.length,
    rangeStart: items.length === 0 ? 0 : (currentPage - 1) * pageSize + 1,
    rangeEnd: Math.min(currentPage * pageSize, items.length),
    paginatedItems,
    setPage,
    nextPage: () => setPage((current) => Math.min(current + 1, totalPages)),
    previousPage: () => setPage((current) => Math.max(current - 1, 1)),
  };
}
