"use client";

import { useEffect, useState } from "react";
import ProtectedPage from "@/components/layout/protected-page";
import LoadingBlock from "@/components/feedback/loading-block";
import EmptyState from "@/components/feedback/empty-state";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
import { useToast } from "@/components/feedback/toast-provider";
// Missing api-client imports replaced with local fetch wrappers to preserve full feature set
async function fetchSupporters() {
  const res = await fetch("/api/supporters");
  if (!res.ok) throw new Error("Failed to fetch supporters");
  const data = await res.json();
  return data.data || data || [];
}

async function createSupporter(payload: any) {
  const res = await fetch("/api/supporters", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("Failed to create supporter");
  const data = await res.json();
  return data.data || data;
}

async function updateSupporter(id: number, payload: any) {
  const res = await fetch(`/api/supporters/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("Failed to update supporter");
  const data = await res.json();
  return data.data || data;
}

async function deleteSupporter(id: number) {
  const res = await fetch(`/api/supporters/${id}`, {
    method: "DELETE"
  });
  if (!res.ok) throw new Error("Failed to delete supporter");
  const data = await res.json();
  return data;
}

import type { SupporterRecord } from "@/types/prisoner";
import { SUPPORTER_TYPES } from "@/lib/prisoners";

export default function SupportersPage() {
  const [supporters, setSupporters] = useState<SupporterRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState("ظپط±ط¯");
  const [contactInfo, setContactInfo] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const toast = useToast();

  useEffect(() => {
    loadSupporters();
  }, []);

  const loadSupporters = async () => {
    setIsLoading(true);
    try {
      const data = await fetchSupporters();
      setSupporters(data);
    } catch (error) {
      toast.error("ظپط´ظ„ ط§ظ„طھط­ظ…ظٹظ„", "طھط¹ط°ط± ط¬ظ„ط¨ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¯ط§ط¹ظ…ظٹظ†.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    setIsSubmitting(true);
    try {
      if (editingId) {
        await updateSupporter(editingId, { name, type, contactInfo });
        toast.success("طھظ… ط§ظ„طھط¹ط¯ظٹظ„", "طھظ… طھط­ط¯ظٹط« ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¯ط§ط¹ظ… ط¨ظ†ط¬ط§ط­.");
      } else {
        await createSupporter({ name, type, contactInfo });
        toast.success("طھظ…طھ ط§ظ„ط¥ط¶ط§ظپط©", "طھظ…طھ ط¥ط¶ط§ظپط© ط§ظ„ط¯ط§ط¹ظ… ط¨ظ†ط¬ط§ط­.");
      }
      setName("");
      setType("ظپط±ط¯");
      setContactInfo("");
      setShowForm(false);
      setEditingId(null);
      loadSupporters();
    } catch (error) {
      toast.error("ظپط´ظ„ ط§ظ„ط­ظپط¸", "ط­ط¯ط« ط®ط·ط£ ط£ط«ظ†ط§ط، ط­ظپط¸ ط§ظ„ط¨ظٹط§ظ†ط§طھ.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (s: SupporterRecord) => {
    setName(s.name);
    setType(s.type);
    setContactInfo(s.contactInfo || "");
    setEditingId(s.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const requestDelete = (id: number) => {
    setPendingDeleteId(id);
  };

  const handleDelete = async () => {
    if (pendingDeleteId === null) return;
    try {
      await deleteSupporter(pendingDeleteId);
      setPendingDeleteId(null);
      toast.success("تم الحذف", "تم حذف الداعم بنجاح.");
      loadSupporters();
    } catch (error) {
      toast.error("فشل الحذف", "تعذر حذف الداعم.");
    }
  };

  return (
    <ProtectedPage section="prisoners">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <header className="glass-panel rounded-[2rem] p-6 flex flex-col md:flex-row justify-between items-center gap-4">
            <div>
              <h1 className="text-3xl font-black">ط¥ط¯ط§ط±ط© ط§ظ„ط¯ط§ط¹ظ…ظٹظ†</h1>
              <p className="mt-2 text-[var(--text-muted)]">ط¥ط¯ط§ط±ط© ط§ظ„ط¬ظ‡ط§طھ ظˆط§ظ„ط£ظپط±ط§ط¯ ط§ظ„ط°ظٹظ† ظٹط¯ط¹ظ…ظˆظ† ظ…ظ„ظپط§طھ ط§ظ„ط³ط¬ظ†ط§ط، ظ…ط§ظ„ظٹط§ظ‹.</p>
            </div>
            <button
              onClick={() => { setShowForm(!showForm); setEditingId(null); setName(""); setContactInfo(""); }}
              className="accent-button rounded-2xl px-6 py-3 font-black"
            >
              {showForm ? "ط¥ظ„ط؛ط§ط،" : "ط¥ط¶ط§ظپط© ط¯ط§ط¹ظ… ط¬ط¯ظٹط¯"}
            </button>
          </header>

          {showForm && (
            <form onSubmit={handleSave} className="glass-panel rounded-[2rem] p-6 space-y-4">
              <h2 className="text-xl font-black">{editingId ? "طھط¹ط¯ظٹظ„ ط¯ط§ط¹ظ…" : "ط¥ط¶ط§ظپط© ط¯ط§ط¹ظ…"}</h2>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-2 block text-sm font-bold">ط§ظ„ط§ط³ظ… *</label>
                  <input value={name} onChange={e => setName(e.target.value)} className={fieldClass} placeholder="ط§ط³ظ… ط§ظ„ط¯ط§ط¹ظ… ط£ظˆ ط§ظ„ط¬ظ‡ط©" required />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-bold">ط§ظ„ظ†ظˆط¹</label>
                  <select value={type} onChange={e => setType(e.target.value)} className={fieldClass}>
                    {SUPPORTER_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-bold">ط¨ظٹط§ظ†ط§طھ ط§ظ„طھظˆط§طµظ„</label>
                  <input value={contactInfo} onChange={e => setContactInfo(e.target.value)} className={fieldClass} placeholder="ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ ط£ظˆ ط§ظ„ط¹ظ†ظˆط§ظ†" />
                </div>
              </div>
              <button type="submit" disabled={isSubmitting} className="accent-button rounded-2xl px-8 py-3 font-black disabled:opacity-50">
                {isSubmitting ? "ط¬ط§ط±ظچ ط§ظ„ط­ظپط¸..." : "ط­ظپط¸"}
              </button>
            </form>
          )}

          {isLoading ? <LoadingBlock label="ط¬ط§ط±ظچ طھط­ظ…ظٹظ„ ط§ظ„ط¯ط§ط¹ظ…ظٹظ†..." /> : (
            supporters.length === 0 ? <EmptyState title="ظ„ط§ ظٹظˆط¬ط¯ ط¯ط§ط¹ظ…ظٹظ†" description="ط£ط¶ظپ ط£ظˆظ„ ط¯ط§ط¹ظ… ظ„طھط¨ط¯ط£ ط¥ط¯ط§ط±ط© ط§ظ„ظ…ط³ط§ظ‡ظ…ط§طھ." /> : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {supporters.map(s => (
                  <div key={s.id} className="glass-panel rounded-[2rem] p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start">
                        <span className="rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-1 text-xs font-black text-[var(--accent)]">
                          {s.type}
                        </span>
                        <div className="flex gap-2">
                          <button onClick={() => handleEdit(s)} className="text-sky-400 hover:text-sky-300">طھط¹ط¯ظٹظ„</button>
                          <button onClick={() => requestDelete(s.id)} className="text-rose-400 hover:text-rose-300">ط­ط°ظپ</button>
                        </div>
                      </div>
                      <h3 className="mt-4 text-xl font-black">{s.name}</h3>
                      <p className="mt-2 text-sm text-[var(--text-muted)]">{s.contactInfo || "ظ„ط§ طھظˆط¬ط¯ ط¨ظٹط§ظ†ط§طھ طھظˆط§طµظ„"}</p>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </div>
        <ConfirmDialog
          open={pendingDeleteId !== null}
          title="تأكيد حذف الداعم"
          description="سيتم حذف هذا الداعم من سجل داعمي السجناء."
          confirmLabel="حذف"
          cancelLabel="إلغاء"
          tone="danger"
          onCancel={() => setPendingDeleteId(null)}
          onConfirm={() => void handleDelete()}
        />
    </ProtectedPage>
  );
}

const fieldClass = "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none focus:border-[var(--accent)]/60";
