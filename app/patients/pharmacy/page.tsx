"use client";

import { useEffect, useState } from "react";
import ProtectedPage from "@/components/layout/protected-page";

export default function PatientPharmacyPage() {
  const [patients, setPatients] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    caseId: "",
    serviceId: "",
    customName: "",
    quantity: "1",
    unitPrice: "",
    discount: "0",
    source: "internal"
  });

  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [patientsRes, servicesRes] = await Promise.all([
        fetch("/api/patients"),
        fetch("/api/services?category=Medication") // Fetch only medications initially
      ]);

      const pData = await patientsRes.json();
      const sData = await servicesRes.json();

      setPatients(pData.data || []);
      setServices(sData.data || []);
    } catch (error) {
      console.error("Failed to fetch data", error);
    } finally {
      setLoading(false);
    }
  };

  const handleServiceSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const sId = e.target.value;
    const srv = services.find(s => s.id.toString() === sId);
    setForm({
      ...form,
      serviceId: sId,
      customName: srv ? srv.name : "",
      unitPrice: srv ? srv.defaultPrice.toString() : "",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.caseId || (!form.serviceId && !form.customName)) {
      alert("الرجاء اختيار الحالة والدواء");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/case-services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);

      setSuccessMsg("تم صرف العلاج بنجاح وإضافته لملف المريض المالي والتاريخي");
      setForm({ ...form, serviceId: "", customName: "", quantity: "1", unitPrice: "", discount: "0" });
      
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err: any) {
      alert(err.message || "فشل الصرف");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedPage section="pharmacy">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-sm font-semibold text-emerald-300">صيدلية المرضى</p>
          <h1 className="mt-2 text-3xl font-black text-white">صرف العلاج وتحديث الملف</h1>
          <p className="mt-3 text-slate-300">
            يتم خصم العلاج وإضافته لمديونية الحالة وتسجيله في السجل الزمني للمريض بشكل تلقائي.
          </p>
        </div>

        {successMsg && (
          <div className="mb-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-emerald-300 font-bold">
            {successMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-8">
            <h2 className="text-xl font-bold text-white mb-6">صرف دواء جديد</h2>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">اختر المريض / الحالة</label>
                <select
                  required
                  value={form.caseId}
                  onChange={(e) => setForm({ ...form, caseId: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-emerald-500"
                >
                  <option value="">-- اختر الحالة العلاجية --</option>
                  {patients.map(p => 
                    p.cases?.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {p.fullName} - {c.caseType} ({c.hospital})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">الدواء (من دليل الخدمات)</label>
                <select
                  value={form.serviceId}
                  onChange={handleServiceSelect}
                  className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-emerald-500"
                >
                  <option value="">-- دواء غير مسجل في الدليل --</option>
                  {services.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} - {s.defaultPrice} ريال
                    </option>
                  ))}
                </select>
              </div>

              {!form.serviceId && (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">اسم الدواء (يدوي)</label>
                  <input
                    type="text"
                    value={form.customName}
                    onChange={(e) => setForm({ ...form, customName: e.target.value })}
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-emerald-500"
                    placeholder="اكتب اسم الدواء إذا لم يكن في القائمة"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">الكمية</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">سعر الوحدة</label>
                  <input
                    type="number"
                    required
                    value={form.unitPrice}
                    onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">المصدر</label>
                <select
                  value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-emerald-500"
                >
                  <option value="internal">صيدلية المستشفى (داخلي)</option>
                  <option value="external">صيدلية خارجية</option>
                </select>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-emerald-500 px-6 py-4 font-bold text-white transition hover:bg-emerald-600 disabled:opacity-50"
                >
                  {submitting ? "جارٍ الصرف..." : "صرف وتسجيل في السجل"}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-8">
            <h2 className="text-xl font-bold text-white mb-6">تعليمات الصيدلي</h2>
            <div className="space-y-4 text-slate-300 leading-relaxed text-sm">
              <p>✔ عند صرف العلاج، يتم إضافته فوراً إلى السجل المالي للحالة.</p>
              <p>✔ تظهر العملية في (سجل المريض الزمني Timeline) لجميع الموظفين.</p>
              <p>✔ لا توجد صلاحيات لتعديل بيانات المريض أو المالية من هنا لضمان الشفافية، حسب تعليمات الإدارة.</p>
              <hr className="border-white/5 my-4" />
              <p className="text-amber-400 font-semibold">
                ملاحظة: إذا لم تجد الدواء في القائمة، يمكنك كتابة اسمه يدوياً في خانة (اسم الدواء اليدوي).
              </p>
            </div>
          </section>
        </div>
      </div>
    </ProtectedPage>
  );
}
