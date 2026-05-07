"use client";

import { useEffect, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";

type WorkflowEvent = {
  id: number;
  type: string;
  action: string;
  reason: string;
  createdAt: string;
  triggeredByName?: string | null;
  resolvedByName?: string | null;
  resolutionNote?: string | null;
};

export default function WorkflowPage() {
  const toast = useToast();
  const [events, setEvents] = useState<WorkflowEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("pending");
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState<Record<number, string>>({});

  const fetchEvents = async () => {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/workflow?status=${filter}`);
      const json = (await res.json()) as { data?: WorkflowEvent[]; error?: string };
      if (!res.ok) {
        throw new Error(json.error || "تعذر تحميل طلبات سير العمل.");
      }

      setEvents(json.data ?? []);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : "تعذر تحميل طلبات سير العمل.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchEvents();
  }, [filter]);

  const handleResolve = async (id: number, action: "approve" | "reject") => {
    setResolvingId(id);

    try {
      const res = await fetch(`/api/workflow/${id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolutionNote: resolutionNotes[id] || "" }),
      });

      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "فشل تنفيذ الطلب.");
      }

      setEvents((current) => current.filter((item) => item.id !== id));
      setResolutionNotes((current) => ({ ...current, [id]: "" }));
      toast.success(
        action === "approve" ? "تم اعتماد الطلب" : "تم رفض الطلب",
        "تم تحديث قائمة الانتظار.",
      );
    } catch (resolveError) {
      toast.error(
        "فشل المعالجة",
        resolveError instanceof Error ? resolveError.message : "تعذر تنفيذ الطلب.",
      );
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <ProtectedPage section="workflow">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">سير العمل</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">مركز الموافقات والتصعيد</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            متابعة الطلبات التي تحتاج قرارًا إداريًا، مع ملاحظات قرار واضحة وحالة عرض
            موحدة على الهاتف والكمبيوتر.
          </p>
        </section>

        <section className="flex flex-wrap gap-2">
          {[
            ["pending", "بانتظار الموافقة"],
            ["approved", "تمت الموافقة"],
            ["rejected", "مرفوضة"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`rounded-2xl px-5 py-3 text-sm font-black transition ${
                filter === id
                  ? "bg-[var(--accent)] text-slate-950"
                  : "border border-[var(--border-color)] bg-[var(--surface-2)]"
              }`}
            >
              {label}
            </button>
          ))}
        </section>

        {loading ? <LoadingBlock label="جارٍ تحميل طلبات سير العمل..." /> : null}

        {error ? (
          <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        ) : null}

        {!loading && !error ? (
          <section className="space-y-4">
            {events.length === 0 ? (
              <EmptyState
                title="لا توجد طلبات"
                description="لا توجد عمليات ضمن الحالة الحالية."
              />
            ) : (
              events.map((event) => (
                <article
                  key={event.id}
                  className="glass-panel rounded-[1.75rem] p-5"
                >
                  <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-[var(--accent)]/20 bg-[var(--accent)]/10 px-3 py-1 text-[11px] font-black text-[var(--accent)]">
                          {event.type}
                        </span>
                        <span className="text-xs text-[var(--muted)]">
                          {new Date(event.createdAt).toLocaleString("ar-YE")}
                        </span>
                      </div>
                      <h2 className="mt-3 text-2xl font-black">{event.action}</h2>
                      <p className="mt-3 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm leading-7 text-rose-200">
                        سبب التصعيد: {event.reason}
                      </p>
                      <div className="mt-4 grid gap-3 md:grid-cols-2">
                        <MetaCard label="بواسطة" value={event.triggeredByName || "غير معروف"} />
                        <MetaCard
                          label="حالة القرار"
                          value={
                            filter === "pending"
                              ? "بانتظار المراجعة"
                              : event.resolvedByName || "تمت المعالجة"
                          }
                        />
                      </div>
                      {filter !== "pending" ? (
                        <div className="mt-4 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-sm text-[var(--muted)]">
                          <p>
                            <span className="font-black text-[var(--text-primary)]">صاحب القرار:</span>{" "}
                            {event.resolvedByName || "غير معروف"}
                          </p>
                          <p className="mt-2">
                            <span className="font-black text-[var(--text-primary)]">ملاحظة القرار:</span>{" "}
                            {event.resolutionNote || "بدون ملاحظات"}
                          </p>
                        </div>
                      ) : null}
                    </div>

                    {filter === "pending" ? (
                      <div className="w-full rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 xl:w-[22rem]">
                        <label className="mb-2 block text-sm font-black">ملاحظة القرار</label>
                        <textarea
                          value={resolutionNotes[event.id] || ""}
                          onChange={(e) =>
                            setResolutionNotes((current) => ({
                              ...current,
                              [event.id]: e.target.value,
                            }))
                          }
                          rows={4}
                          className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)]/60"
                        />
                        <div className="mt-4 flex gap-2">
                          <button
                            type="button"
                            disabled={resolvingId === event.id}
                            onClick={() => void handleResolve(event.id, "approve")}
                            className="flex-1 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-black text-white disabled:opacity-60"
                          >
                            اعتماد
                          </button>
                          <button
                            type="button"
                            disabled={resolvingId === event.id}
                            onClick={() => void handleResolve(event.id, "reject")}
                            className="flex-1 rounded-xl bg-rose-500 px-4 py-3 text-sm font-black text-white disabled:opacity-60"
                          >
                            رفض
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </article>
              ))
            )}
          </section>
        ) : null}
      </div>
    </ProtectedPage>
  );
}

function MetaCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      <p className="mt-2 font-black">{value}</p>
    </div>
  );
}
