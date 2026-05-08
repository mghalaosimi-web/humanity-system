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
  const [type, setType] = useState("فرد");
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
      toast.error("فشل التحميل", "تعذر جلب بيانات الداعمين.");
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
        toast.success("تم التعديل", "تم تحديث بيانات الداعم بنجاح.");
      } else {
        await createSupporter({ name, type, contactInfo });
        toast.success("تمت الإضافة", "تمت إضافة الداعم بنجاح.");
      }
      setName("");
      setType("فرد");
      setContactInfo("");
      setShowForm(false);
      setEditingId(null);
      loadSupporters();
    } catch (error) {
      toast.error("فشل الحفظ", "حدث خطأ أثناء حفظ البيانات.");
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
              <h1 className="text-3xl font-black">إدارة الداعمين</h1>
              <p className="mt-2 text-[var(--text-muted)]">إدارة الجهات والأفراد الذين يدعمون ملفات السجناء مالياً.</p>
            </div>
            <button
              onClick={() => { setShowForm(!showForm); setEditingId(null); setName(""); setContactInfo(""); }}
              className="accent-button rounded-2xl px-6 py-3 font-black"
            >
              {showForm ? "إلغاء" : "إضافة داعم جديد"}
            </button>
          </header>

          {showForm && (
            <form onSubmit={handleSave} className="glass-panel rounded-[2rem] p-6 space-y-4">
              <h2 className="text-xl font-black">{editingId ? "تعديل داعم" : "إضافة داعم"}</h2>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-2 block text-sm font-bold">الاسم *</label>
                  <input value={name} onChange={e => setName(e.target.value)} className={fieldClass} placeholder="اسم الداعم أو الجهة" required />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-bold">النوع</label>
                  <select value={type} onChange={e => setType(e.target.value)} className={fieldClass}>
                    {SUPPORTER_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-bold">بيانات التواصل</label>
                  <input value={contactInfo} onChange={e => setContactInfo(e.target.value)} className={fieldClass} placeholder="رقم الهاتف أو العنوان" />
                </div>
              </div>
              <button type="submit" disabled={isSubmitting} className="accent-button rounded-2xl px-8 py-3 font-black disabled:opacity-50">
                {isSubmitting ? "جارٍ الحفظ..." : "حفظ"}
              </button>
            </form>
          )}

          {isLoading ? <LoadingBlock label="جارٍ تحميل الداعمين..." /> : (
            supporters.length === 0 ? <EmptyState title="لا يوجد داعمين" description="أضف أول داعم لتبدأ إدارة المساهمات." /> : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {supporters.map(s => (
                  <div key={s.id} className="glass-panel rounded-[2rem] p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start">
                        <span className="rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-1 text-xs font-black text-[var(--accent)]">
                          {s.type}
                        </span>
                        <div className="flex gap-2">
                          <button onClick={() => handleEdit(s)} className="text-sky-400 hover:text-sky-300">تعديل</button>
                          <button onClick={() => requestDelete(s.id)} className="text-rose-400 hover:text-rose-300">حذف</button>
                        </div>
                      </div>
                      <h3 className="mt-4 text-xl font-black">{s.name}</h3>
                      <p className="mt-2 text-sm text-[var(--text-muted)]">{s.contactInfo || "لا توجد بيانات تواصل"}</p>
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
          description="سيتم حذف هذا الداعم من قائمة الداعمين الحالية."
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

