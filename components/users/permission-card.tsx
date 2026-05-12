"use client";

type PermissionEntry = {
  key: string;
  label: string;
  description: string;
  kind: "core" | "special";
};

type PermissionCardProps = {
  title: string;
  description: string;
  permissions: PermissionEntry[];
  selectedKeys: string[];
  roleKeys?: string[];
  readOnly?: boolean;
  onToggle: (key: string, checked: boolean) => void;
  onSelectAll?: () => void;
  onClearAll?: () => void;
};

export default function PermissionCard({
  title,
  description,
  permissions,
  selectedKeys,
  roleKeys = [],
  readOnly = false,
  onToggle,
  onSelectAll,
  onClearAll,
}: PermissionCardProps) {
  const selected = new Set(selectedKeys);
  const inherited = new Set(roleKeys);

  return (
    <section className="rounded-[1.7rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-lg font-black text-white">{title}</h3>
          <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{description}</p>
        </div>
        <div className="text-left">
          <div className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-black text-cyan-100">
            {Array.from(selected).filter((key) => permissions.some((item) => item.key === key)).length} / {permissions.length}
          </div>
          {!readOnly ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={onSelectAll} className="rounded-full border border-[var(--border-color)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)]">
                تحديد الكل
              </button>
              <button type="button" onClick={onClearAll} className="rounded-full border border-[var(--border-color)] px-3 py-1.5 text-xs font-bold text-[var(--muted)]">
                إلغاء الكل
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-5 grid gap-3">
        {permissions.map((permission) => {
          const isChecked = selected.has(permission.key);
          const isInherited = inherited.has(permission.key);

          return (
            <label
              key={permission.key}
              className={`flex items-start gap-3 rounded-[1.2rem] border px-4 py-3 transition ${
                isChecked
                  ? "border-[var(--accent)]/35 bg-[var(--accent)]/10"
                  : "border-[var(--border-color)] bg-[var(--surface)]"
              }`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                disabled={readOnly}
                onChange={(event) => onToggle(permission.key, event.target.checked)}
                className="mt-1 h-4 w-4 rounded border-[var(--border-color)] bg-transparent text-[var(--accent)]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-black text-white">{permission.label}</p>
                  <span className="rounded-full border border-[var(--border-color)] px-2 py-0.5 text-[10px] font-bold text-[var(--muted)]">
                    {permission.kind === "core" ? "أساسية" : "خاصة"}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isInherited
                        ? "border border-emerald-400/20 bg-emerald-400/10 text-emerald-200"
                        : "border border-amber-400/20 bg-amber-400/10 text-amber-200"
                    }`}
                  >
                    {isInherited ? "من الدور" : "تخصيص للمستخدم"}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{permission.description}</p>
                <p className="mt-1 text-[11px] text-[var(--muted)]">{permission.key}</p>
              </div>
            </label>
          );
        })}
      </div>
    </section>
  );
}
