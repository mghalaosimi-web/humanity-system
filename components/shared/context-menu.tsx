"use client";

import { useEffect, useRef, useState } from "react";

export type ContextMenuItem = {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  danger?: boolean;
};

type ContextMenuProps = {
  items: ContextMenuItem[];
  align?: "left" | "right";
};

export default function ContextMenu({ items, align = "left" }: ContextMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className="relative inline-block text-right" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-[var(--text-muted)] hover:border-[var(--accent)]/30 hover:text-white transition active:scale-95"
        title="إجراءات"
      >
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.5">
          <circle cx="12" cy="12" r="1.2" />
          <circle cx="12" cy="5" r="1.2" />
          <circle cx="12" cy="19" r="1.2" />
        </svg>
      </button>

      {isOpen && (
        <div
          className={`absolute ${align === "left" ? "left-0" : "right-0"} mt-1.5 w-44 z-50 rounded-[1.2rem] border border-white/10 bg-[#081220]/95 p-1.5 shadow-[0_12px_30px_rgba(0,0,0,0.5)] backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-150`}
        >
          <div className="flex flex-col gap-0.5">
            {items.map((item, idx) => (
              <button
                key={`${item.label}-${idx}`}
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  item.onClick();
                }}
                className={`flex w-full items-center gap-2.5 rounded-[0.85rem] px-3 py-2 text-right text-xs font-bold transition ${
                  item.danger
                    ? "bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                    : "text-slate-200 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                {item.icon && <span className="shrink-0">{item.icon}</span>}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
