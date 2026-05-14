"use client";

import { useEffect, useMemo, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import MobileListCard from "@/components/shared/mobile-list-card";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";

type ServiceRecord = {
  id: number;
  name: string;
  category: string;
  defaultPrice: number;
  providerType: string;
};

const TEXT = {
  title: "\u0627\u0644\u062e\u062f\u0645\u0627\u062a\u0020\u0627\u0644\u0637\u0628\u064a\u0629",
  subtitle: "\u0628\u062d\u062b\u0020\u0648\u062a\u0646\u0638\u064a\u0645\u0020\u0627\u0644\u062e\u062f\u0645\u0627\u062a\u0020\u0648\u0627\u0644\u0623\u0633\u0639\u0627\u0631\u0020\u0628\u0648\u0627\u062c\u0647\u0629\u0020\u0645\u0636\u063a\u0648\u0637\u0629\u0020\u0648\u0648\u0627\u0636\u062d\u0629\u002e",
  add: "\u0625\u0636\u0627\u0641\u0629\u0020\u062e\u062f\u0645\u0629",
  loading: "\u062c\u0627\u0631\u064a\u0020\u062a\u062d\u0645\u064a\u0644\u0020\u0627\u0644\u062e\u062f\u0645\u0627\u062a\u002e\u002e\u002e",
  noResults: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u062e\u062f\u0645\u0627\u062a\u0020\u0645\u0637\u0627\u0628\u0642\u0629",
  noResultsDescription: "\u063a\u064a\u0651\u0631\u0020\u0627\u0644\u0628\u062d\u062b\u0020\u0623\u0648\u0020\u0627\u0644\u0641\u0644\u0627\u062a\u0631\u0020\u0644\u0639\u0631\u0636\u0020\u0628\u064a\u0627\u0646\u0627\u062a\u0020\u0623\u062e\u0631\u0649\u002e",
  allCategories: "\u0643\u0644\u0020\u0627\u0644\u062a\u0635\u0646\u064a\u0641\u0627\u062a",
  allProviders: "\u0643\u0644\u0020\u0645\u0642\u062f\u0645\u064a\u0020\u0627\u0644\u062e\u062f\u0645\u0629",
  searchPlaceholder: "\u0627\u0628\u062d\u062b\u0020\u0628\u0627\u0633\u0645\u0020\u0627\u0644\u062e\u062f\u0645\u0629",
  searchError: "\u062a\u0639\u0630\u0631\u0020\u062a\u062d\u0645\u064a\u0644\u0020\u0627\u0644\u062e\u062f\u0645\u0627\u062a\u002e",
  addDone: "\u062a\u0645\u062a\u0020\u0625\u0636\u0627\u0641\u0629\u0020\u0627\u0644\u062e\u062f\u0645\u0629",
  addFailed: "\u0641\u0634\u0644\u0020\u0627\u0644\u0625\u0636\u0627\u0641\u0629",
  save: "\u062d\u0641\u0638",
  cancel: "\u0625\u0644\u063a\u0627\u0621",
  creating: "\u062c\u0627\u0631\u064a\u002e\u002e\u002e",
  serviceName: "\u0627\u0633\u0645\u0020\u0627\u0644\u062e\u062f\u0645\u0629",
  category: "\u0627\u0644\u0641\u0626\u0629",
  provider: "\u0645\u0642\u062f\u0645\u0020\u0627\u0644\u062e\u062f\u0645\u0629",
  price: "\u0627\u0644\u0633\u0639\u0631",
  open: "\u0641\u062a\u062d",
  priceUnknown: "\u063a\u064a\u0631\u0020\u0645\u062d\u062f\u062f",
  serviceDetails: "\u062a\u0641\u0627\u0635\u064a\u0644\u0020\u0627\u0644\u062e\u062f\u0645\u0629",
} as const;

const categoryOptions = [
  { value: "", label: TEXT.allCategories },
  { value: "Medical", label: "\u0637\u0628\u064a\u0629" },
  { value: "Surgery", label: "\u0639\u0644\u0627\u062c\u064a\u0629" },
  { value: "Lab", label: "\u062a\u0634\u062e\u064a\u0635\u064a\u0629" },
  { value: "Radiology", label: "\u0623\u0634\u0639\u0629" },
  { value: "Medication", label: "\u062f\u0648\u0627\u0626\u064a\u0629" },
];

const providerOptions = [
  { value: "", label: TEXT.allProviders },
  { value: "pharmacy", label: "\u0635\u064a\u062f\u0644\u064a\u0629" },
  { value: "lab", label: "\u0645\u062e\u062a\u0628\u0631" },
  { value: "hospital", label: "\u0645\u0633\u062a\u0634\u0641\u0649" },
  { value: "external", label: "\u062e\u0627\u0631\u062c\u064a" },
];

export default function ServicesPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterProvider, setFilterProvider] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState({
    name: "",
    category: "Medical",
    defaultPrice: "",
    providerType: "hospital",
  });
  const [submitting, setSubmitting] = useState(false);

  const canCreateService = !!user && canUserPerform(user, "hospitalServices", "create");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 280);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const fetchServices = async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (filterCategory) params.append("category", filterCategory);
      if (filterProvider) params.append("providerType", filterProvider);

      const res = await fetch(`/api/services?${params.toString()}`);
      const data = (await res.json()) as { data?: ServiceRecord[]; error?: string };
      if (!res.ok) throw new Error(data.error || TEXT.searchError);
      setServices(data.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : TEXT.searchError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchServices();
  }, [filterCategory, filterProvider]);

  const filteredServices = useMemo(() => {
    if (!debouncedSearch) return services;
    const normalized = debouncedSearch.toLowerCase();
    return services.filter((item) =>
      [item.name, item.category, item.providerType].some((value) => value?.toLowerCase().includes(normalized)),
    );
  }, [debouncedSearch, services]);

  const handleAddService = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || TEXT.addFailed);
      toast.success(TEXT.addDone);
      setShowAddModal(false);
      setForm({ name: "", category: "Medical", defaultPrice: "", providerType: "hospital" });
      await fetchServices();
    } catch (err) {
      toast.error(TEXT.addFailed, err instanceof Error ? err.message : TEXT.addFailed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedPage section="hospitalServices">
      <div className="page-shell space-y-4">
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-black md:text-3xl">{TEXT.title}</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-2">{TEXT.subtitle}</p>
          </div>
          {canCreateService ? (
            <button
              onClick={() => setShowAddModal(true)}
              className="rounded-[1rem] bg-[var(--accent)] px-4 py-2.5 text-xs font-black text-slate-950 shadow-[0_8px_20px_var(--accent-ring)] active:scale-[0.985]"
            >
              {TEXT.add}
            </button>
          ) : null}
        </section>

        <section className="rounded-[1.35rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] p-3 shadow-[0_18px_34px_rgba(0,0,0,0.22)]">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.8fr_0.8fr]">
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={TEXT.searchPlaceholder}
              className={fieldClass}
            />
            <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className={fieldClass}>
              {categoryOptions.map((option) => (
                <option key={option.value || "all"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select value={filterProvider} onChange={(e) => setFilterProvider(e.target.value)} className={fieldClass}>
              {providerOptions.map((option) => (
                <option key={option.value || "all"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        <div className="flex gap-2 overflow-x-auto compact-chip-row pb-1">
          {categoryOptions.slice(1).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilterCategory((current) => (current === option.value ? "" : option.value))}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-black transition ${
                filterCategory === option.value
                  ? "bg-[var(--accent)] text-slate-950"
                  : "border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-soft)]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        {loading ? <LoadingBlock label={TEXT.loading} /> : null}
        {error ? <div className="rounded-[1rem] border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div> : null}

        {!loading && !error ? (
          filteredServices.length === 0 ? (
            <EmptyState title={TEXT.noResults} description={TEXT.noResultsDescription} />
          ) : (
            <div className="grid gap-2.5">
              {filteredServices.map((service) => (
                <MobileListCard
                  key={service.id}
                  leading={<ServiceIcon category={service.category} />}
                  title={service.name}
                  subtitle={translateCategory(service.category)}
                  meta={translateProvider(service.providerType)}
                  statusBadge={<StatusPill value={service.defaultPrice} />}
                  primaryAction={<span className="rounded-[0.85rem] bg-[var(--surface-3)] px-2.5 py-1 text-[10px] font-bold">{TEXT.open}</span>}
                  details={
                    <div className="grid gap-2 sm:grid-cols-3">
                      <InfoTile label={TEXT.category} value={translateCategory(service.category)} />
                      <InfoTile label={TEXT.provider} value={translateProvider(service.providerType)} />
                      <InfoTile
                        label={TEXT.price}
                        value={service.defaultPrice > 0 ? formatCurrency(service.defaultPrice) : TEXT.priceUnknown}
                      />
                    </div>
                  }
                />
              ))}
            </div>
          )
        ) : null}
      </div>

      {showAddModal ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#020617]/70 p-4 backdrop-blur-md md:items-center">
          <div className="w-full max-w-sm rounded-[1.75rem] border border-[var(--border-color)] bg-[linear-gradient(180deg,rgba(10,20,36,0.98),rgba(8,24,41,0.98))] p-5 shadow-2xl">
            <h2 className="text-lg font-black">{TEXT.add}</h2>
            <form onSubmit={handleAddService} className="mt-4 space-y-3">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={TEXT.serviceName}
                className={fieldClass}
              />
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={fieldClass}>
                {categoryOptions.slice(1).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select value={form.providerType} onChange={(e) => setForm({ ...form, providerType: e.target.value })} className={fieldClass}>
                {providerOptions.slice(1).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={form.defaultPrice}
                onChange={(e) => setForm({ ...form, defaultPrice: e.target.value })}
                placeholder={TEXT.price}
                className={fieldClass}
              />
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowAddModal(false)} className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-xs font-black">
                  {TEXT.cancel}
                </button>
                <button type="submit" disabled={submitting} className="rounded-[1rem] bg-[var(--accent)] px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-60">
                  {submitting ? TEXT.creating : TEXT.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </ProtectedPage>
  );
}

function ServiceIcon({ category }: { category: string }) {
  const tone =
    category === "Medication"
      ? "text-cyan-400 bg-cyan-400/10"
      : category === "Lab"
        ? "text-violet-400 bg-violet-400/10"
        : category === "Radiology"
          ? "text-amber-400 bg-amber-400/10"
          : category === "Surgery"
            ? "text-rose-400 bg-rose-400/10"
            : "text-emerald-400 bg-emerald-400/10";

  return (
    <span className={`grid h-11 w-11 place-items-center rounded-[1rem] ${tone}`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M8 6h8" strokeLinecap="round" />
        <path d="M9 3h6v6a3 3 0 0 1-6 0Z" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7 13h10" strokeLinecap="round" />
        <path d="M6 18h12" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function StatusPill({ value }: { value: number }) {
  return (
    <span className="rounded-full bg-sky-400/12 px-2 py-1 text-[10px] font-black text-sky-300">
      {value > 0 ? formatCurrency(value) : TEXT.priceUnknown}
    </span>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-3)] p-3">
      <p className="text-[10px] text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-sm font-black">{value}</p>
    </div>
  );
}

function translateCategory(value: string) {
  if (value === "Medication") return "\u062f\u0648\u0627\u0626\u064a\u0629";
  if (value === "Lab") return "\u062a\u0634\u062e\u064a\u0635\u064a\u0629";
  if (value === "Radiology") return "\u0623\u0634\u0639\u0629";
  if (value === "Medical") return "\u0637\u0628\u064a\u0629";
  if (value === "Surgery") return "\u0639\u0644\u0627\u062c\u064a\u0629";
  return value || TEXT.serviceDetails;
}

function translateProvider(value: string) {
  if (value === "pharmacy") return "\u0635\u064a\u062f\u0644\u064a\u0629";
  if (value === "lab") return "\u0645\u062e\u062a\u0628\u0631";
  if (value === "hospital") return "\u0645\u0633\u062a\u0634\u0641\u0649";
  if (value === "external") return "\u062e\u0627\u0631\u062c\u064a";
  return value || "-";
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

const fieldClass =
  "w-full rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-3.5 py-2.5 text-sm font-bold text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
