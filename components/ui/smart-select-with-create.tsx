"use client";

import { useMemo, useState } from "react";

export type SmartSelectOption = {
  value: string;
  label: string;
  description?: string;
  metadata?: Record<string, unknown> | null;
};

export type SmartCreateField = {
  id: string;
  label: string;
  type?: "text" | "number" | "textarea" | "select";
  placeholder?: string;
  required?: boolean;
  options?: Array<{ label: string; value: string }>;
};

type SmartSelectWithCreateProps = {
  label: string;
  value: string;
  options: SmartSelectOption[];
  placeholder?: string;
  loading?: boolean;
  error?: string;
  disabled?: boolean;
  canCreate?: boolean;
  createLabel?: string;
  createFields?: SmartCreateField[];
  onSelect: (value: string, option?: SmartSelectOption) => void;
  onCreate?: (values: Record<string, string>) => Promise<SmartSelectOption | null>;
};

const fieldClass =
  "w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/70 focus:ring-1 focus:ring-cyan-300/60";

export default function SmartSelectWithCreate({
  label,
  value,
  options,
  placeholder = "اختر من القائمة",
  loading,
  error,
  disabled,
  canCreate,
  createLabel = "إضافة جديد",
  createFields = [],
  onSelect,
  onCreate,
}: SmartSelectWithCreateProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState("");
  const initialCreateValues = useMemo(() => {
    const nextValues: Record<string, string> = {};
    createFields.forEach((field) => {
      nextValues[field.id] = "";
    });
    return nextValues;
  }, [createFields]);
  const [createValues, setCreateValues] = useState<Record<string, string>>(initialCreateValues);

  const normalizedValue = value.trim().toLowerCase();
  const selectedOption =
    options.find(
      (option) =>
        option.value === value || option.label.trim().toLowerCase() === normalizedValue,
    ) ?? null;

  const filteredOptions = useMemo(() => {
    if (!search.trim()) {
      return options;
    }

    const normalized = search.trim().toLowerCase();
    return options.filter((option) =>
      [option.label, option.description ?? ""].some((value) =>
        value.toLowerCase().includes(normalized),
      ),
    );
  }, [options, search]);

  const handleCreate = async () => {
    if (!onCreate) {
      return;
    }

    const missingRequiredField = createFields.find(
      (field) => field.required && !String(createValues[field.id] ?? "").trim(),
    );
    if (missingRequiredField) {
      setCreateError(`الحقل "${missingRequiredField.label}" مطلوب.`);
      return;
    }

    setSaving(true);
    setCreateError("");

    try {
      const createdOption = await onCreate(createValues);
      if (createdOption) {
        onSelect(createdOption.value, createdOption);
        setCreating(false);
        setOpen(false);
        setSearch("");
        setCreateValues(initialCreateValues);
      }
    } catch (createFailure) {
      setCreateError(
        createFailure instanceof Error ? createFailure.message : "تعذر حفظ القيمة الجديدة.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="block" dir="rtl">
      <span className="mb-2 block text-sm font-bold text-slate-300">{label}</span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className={`${fieldClass} flex items-center justify-between text-right disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <span className={selectedOption ? "text-white" : "text-slate-500"}>
          {selectedOption?.label || placeholder}
        </span>
        <span className="text-xs text-cyan-200">اختيار</span>
      </button>
      {error ? <p className="mt-2 text-xs text-rose-300">{error}</p> : null}

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => {
            setOpen(false);
            setCreating(false);
            setSearch("");
            setCreateError("");
            setCreateValues(initialCreateValues);
          }}
        >
          <div
            className="pointer-events-auto relative z-10 w-full max-w-2xl rounded-[2rem] border border-white/10 bg-[#07111f] p-5 shadow-[0_32px_90px_rgba(2,8,23,0.45)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-black text-white">{label}</h3>
                <p className="mt-2 text-sm text-slate-400">ابحث داخل القائمة أو اختر قيمة جاهزة.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setCreating(false);
                  setSearch("");
                  setCreateError("");
                  setCreateValues(initialCreateValues);
                }}
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-slate-200"
              >
                إغلاق
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="ابحث داخل القائمة"
                className={fieldClass}
              />

              {loading ? <p className="text-sm text-slate-400">جارٍ تحميل الخيارات...</p> : null}
              {error ? <p className="text-sm text-rose-300">{error}</p> : null}

              {!creating ? (
                <>
                  <div className="max-h-[18rem] space-y-2 overflow-y-auto pr-1">
                    {filteredOptions.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => {
                          onSelect(option.value, option);
                          setOpen(false);
                          setCreating(false);
                          setSearch("");
                          setCreateError("");
                        }}
                        className={`block w-full rounded-2xl border px-4 py-3 text-right transition ${
                          option.value === value || option.label.trim().toLowerCase() === normalizedValue
                            ? "border-cyan-300/40 bg-cyan-300/10"
                            : "border-white/10 bg-slate-900/70 hover:border-cyan-300/20"
                        }`}
                      >
                        <p className="font-black text-white">{option.label}</p>
                        {option.description ? (
                          <p className="mt-1 text-sm text-slate-400">{option.description}</p>
                        ) : null}
                      </button>
                    ))}

                    {!loading && filteredOptions.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-white/10 px-4 py-5 text-sm text-slate-400">
                        لا توجد نتائج مطابقة للبحث الحالي.
                      </div>
                    ) : null}
                  </div>

                  {onCreate ? (
                    canCreate ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCreateValues(initialCreateValues);
                          setCreating(true);
                          setCreateError("");
                        }}
                        className="w-full rounded-2xl border border-cyan-300/30 bg-cyan-300/10 px-4 py-3 text-sm font-black text-cyan-200"
                      >
                        + {createLabel}
                      </button>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-white/10 px-4 py-4 text-sm text-slate-400">
                        ليس لديك صلاحية لإضافة خيار جديد.
                      </div>
                    )
                  ) : null}
                </>
              ) : (
                <div className="space-y-4">
                  {createFields.map((field) => (
                    <label key={field.id} className="block">
                      <span className="mb-2 block text-sm font-bold text-slate-300">
                        {field.label}
                        {field.required ? " *" : ""}
                      </span>
                      {field.type === "textarea" ? (
                        <textarea
                          rows={4}
                          value={createValues[field.id] ?? ""}
                          onChange={(event) =>
                            setCreateValues((current) => ({
                              ...current,
                              [field.id]: event.target.value,
                            }))
                          }
                          placeholder={field.placeholder}
                          className={fieldClass}
                        />
                      ) : field.type === "select" ? (
                        <select
                          value={createValues[field.id] ?? ""}
                          onChange={(event) =>
                            setCreateValues((current) => ({
                              ...current,
                              [field.id]: event.target.value,
                            }))
                          }
                          className={fieldClass}
                        >
                          <option value="">اختر</option>
                          {(field.options ?? []).map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={field.type === "number" ? "number" : "text"}
                          value={createValues[field.id] ?? ""}
                          onChange={(event) =>
                            setCreateValues((current) => ({
                              ...current,
                              [field.id]: event.target.value,
                            }))
                          }
                          placeholder={field.placeholder}
                          className={fieldClass}
                        />
                      )}
                    </label>
                  ))}

                  {createError ? <p className="text-sm text-rose-300">{createError}</p> : null}

                  <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setCreating(false);
                        setCreateError("");
                        setCreateValues(initialCreateValues);
                      }}
                      className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-bold text-slate-200"
                    >
                      رجوع
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCreate()}
                      disabled={saving}
                      className="rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60"
                    >
                      {saving ? "جارٍ الحفظ..." : "حفظ واختيار"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
