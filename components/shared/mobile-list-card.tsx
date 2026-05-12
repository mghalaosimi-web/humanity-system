"use client";

import { ReactNode } from "react";

export default function MobileListCard({ children }: { children: ReactNode }) {
  return (
    <article className="rounded-[1.6rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5 shadow-[var(--panel-shadow)] lg:hidden">
      {children}
    </article>
  );
}
