"use client";

import { useEffect, useState } from "react";
import ProtectedPage from "@/components/layout/protected-page";

export default function PharmacyModulePage() {
  const [patients, setPatients] = useState<any[]>([]);
  const [medicines, setMedicines] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [externalDispenses, setExternalDispenses] = useState<any[]>([]);
  const [treatmentApprovals, setTreatmentApprovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [dispenseMode, setDispenseMode] = useState<"case" | "external">("case");
  const [selectedCase, setSelectedCase] = useState("");
  const [prescriptionForm, setPrescriptionForm] = useState({
    doctorName: "", diagnosis: "", notes: ""
  });
  const [externalForm, setExternalForm] = useState({
    patientName: "", patientPhone: "", age: "", diseaseName: "", diagnosis: "", approvalId: "", notes: ""
  });
  const [items, setItems] = useState<any[]>([{ medicineId: "", quantity: 1, dosage: "", duration: "", instructions: "" }]);

  const [showAddMedicineModal, setShowAddMedicineModal] = useState(false);
  const [showEditStockModal, setShowEditStockModal] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState<any>(null);
  const [stockAdjustment, setStockAdjustment] = useState({ type: "IN", quantity: "", reason: "" });
  const [filterDate, setFilterDate] = useState(new Date().toISOString().split('T')[0]);
  const [filterUser, setFilterUser] = useState("");
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [itemToConvert, setItemToConvert] = useState<any>(null);
  const [conversionCaseId, setConversionCaseId] = useState("");
  const [medicineForm, setMedicineForm] = useState({
    name: "", category: "أقراص", defaultPrice: "", stockQuantity: "", minStockAlert: "10"
  });

  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [patientsRes, medsRes, prescRes, extRes, appRes] = await Promise.all([
        fetch("/api/patients"),
        fetch("/api/pharmacy/medicines"),
        fetch("/api/pharmacy/prescriptions"),
        fetch("/api/pharmacy/external-dispense"),
        fetch("/api/pharmacy/treatment-approvals")
      ]);

      const pData = await patientsRes.json();
      const mData = await medsRes.json();
      const prData = await prescRes.json();
      const extData = await extRes.json();
      const appData = await appRes.json();

      setPatients(pData.data || []);
      setMedicines(mData.data || []);
      setPrescriptions(prData.data || []);
      setExternalDispenses(extData.data || []);
      setTreatmentApprovals(appData.data || []);
    } catch (error) {
      console.error("Failed to fetch data", error);
    } finally {
      setLoading(false);
    }
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  const addItem = () => {
    setItems([...items, { medicineId: "", quantity: 1, dosage: "", duration: "", instructions: "" }]);
  };

  const removeItem = (index: number) => {
    const newItems = [...items];
    newItems.splice(index, 1);
    setItems(newItems);
  };

  const [prescriptionSearch, setPrescriptionSearch] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase) {
      setErrorMsg("الرجاء اختيار الحالة");
      return;
    }

    const patient = patients.find(p => p.cases?.some((c: any) => c.id.toString() === selectedCase));

    const finalItems = items.filter(i => i.medicineId).map(i => {
      const med = medicines.find(m => m.id.toString() === i.medicineId);
      const qty = parseFloat(i.quantity);
      return {
        medicineId: parseInt(i.medicineId),
        medicineName: med.name,
        quantity: qty,
        unitPrice: med.defaultPrice,
        total: med.defaultPrice * qty,
        dosage: i.dosage,
        duration: i.duration,
        instructions: i.instructions
      };
    });

    if (finalItems.length === 0) {
      setErrorMsg("الرجاء إضافة دواء واحد على الأقل");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/pharmacy/prescriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId: parseInt(selectedCase),
          patientId: patient.id,
          doctorName: prescriptionForm.doctorName,
          diagnosis: prescriptionForm.diagnosis,
          notes: prescriptionForm.notes,
          items: finalItems
        })
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);

      setSuccessMsg("تم صرف العلاج وخصم المخزون بنجاح");
      setPrescriptionForm({ doctorName: "", diagnosis: "", notes: "" });
      setItems([{ medicineId: "", quantity: 1, dosage: "", duration: "", instructions: "" }]);
      setSelectedCase("");
      
      fetchData(); // reload stock and prescriptions

      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err: any) {
      setErrorMsg(err.message || "فشل الصرف");
    } finally {
      setSubmitting(false);
    }
  };

  const handleExternalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!externalForm.patientName || !externalForm.approvalId) {
      setErrorMsg("الرجاء إدخال اسم المريض واختيار الاعتماد المالي");
      return;
    }

    const finalItems = items.filter(i => i.medicineId).map(i => {
      const med = medicines.find(m => m.id.toString() === i.medicineId);
      const qty = parseFloat(i.quantity);
      return {
        medicineId: parseInt(i.medicineId),
        medicineName: med.name,
        quantity: qty,
        unitPrice: med.defaultPrice,
        total: med.defaultPrice * qty
      };
    });

    if (finalItems.length === 0) {
      setErrorMsg("الرجاء إضافة دواء واحد على الأقل");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/pharmacy/external-dispense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...externalForm, items: finalItems })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setSuccessMsg("تم صرف العلاج الخارجي بنجاح وخصم القيمة من الاعتماد");
      setExternalForm({ patientName: "", patientPhone: "", age: "", diseaseName: "", diagnosis: "", approvalId: "", notes: "" });
      setItems([{ medicineId: "", quantity: 1, dosage: "", duration: "", instructions: "" }]);
      
      fetchData(); // reload
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err: any) {
      setErrorMsg(err.message || "فشل الصرف الخارجي");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/pharmacy/medicines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(medicineForm)
      });
      if (!res.ok) throw new Error("Failed to add medicine");
      setShowAddMedicineModal(false);
      setMedicineForm({ name: "", category: "أقراص", defaultPrice: "", stockQuantity: "", minStockAlert: "10" });
      fetchData();
      setSuccessMsg("تم إضافة الدواء بنجاح");
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (error: any) {
      setErrorMsg(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMedicine) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/pharmacy/stock-movements", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...stockAdjustment, medicineId: selectedMedicine.id })
      });
      if (!res.ok) throw new Error("Failed to adjust stock");
      setShowEditStockModal(false);
      setStockAdjustment({ type: "IN", quantity: "", reason: "" });
      fetchData();
      setSuccessMsg("تم تعديل المخزون بنجاح");
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (error: any) {
      setErrorMsg(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemToConvert || !conversionCaseId) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/pharmacy/direct-dispense/${itemToConvert.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId: conversionCaseId })
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to convert");
      }
      setShowConvertModal(false);
      setItemToConvert(null);
      setConversionCaseId("");
      fetchData();
      setSuccessMsg("تم تحويل الصرف إلى حالة المريض بنجاح");
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (error: any) {
      setErrorMsg(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const lowStockMeds = medicines.filter(m => m.stockQuantity <= m.minStockAlert);
  const expiringMeds = medicines.filter(m => {
    if (!m.expiryDate) return false;
    const daysToExpiry = (new Date(m.expiryDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24);
    return daysToExpiry <= 60 && daysToExpiry > 0;
  });
  
  const filteredPrescriptions = prescriptions.filter(p => {
    const query = prescriptionSearch.toLowerCase();
    const matchesSearch = !prescriptionSearch || p.patient?.fullName?.toLowerCase().includes(query) || p.id.toString().includes(query) || p.items?.some((i:any) => i.medicineName.toLowerCase().includes(query));
    const matchesDate = !filterDate || new Date(p.createdAt).toISOString().split('T')[0] === filterDate;
    const matchesUser = !filterUser || p.createdById?.toString() === filterUser;
    return matchesSearch && matchesDate && matchesUser;
  });

  const filteredExternal = externalDispenses.filter(d => {
    const query = prescriptionSearch.toLowerCase();
    const matchesSearch = !prescriptionSearch || d.patientName.toLowerCase().includes(query) || d.medicineName.toLowerCase().includes(query);
    const matchesDate = !filterDate || new Date(d.dispensedAt).toISOString().split('T')[0] === filterDate;
    const matchesUser = !filterUser || d.dispensedById?.toString() === filterUser;
    return matchesSearch && matchesDate && matchesUser;
  });

  const users = Array.from(new Set([
    ...prescriptions.map(p => ({ id: p.createdById, name: p.createdBy?.name })),
    ...externalDispenses.map(d => ({ id: d.dispensedById, name: d.dispensedBy?.name }))
  ].filter(u => u.id))).filter((v, i, a) => a.findIndex(t => t.id === v.id) === i);

  const todayPrescriptions = prescriptions.filter(p => new Date(p.createdAt).toDateString() === new Date().toDateString());
  const todayExternal = externalDispenses.filter(d => new Date(d.dispensedAt).toDateString() === new Date().toDateString());
  
  const todayCost = todayPrescriptions.reduce((sum, p) => sum + p.items.reduce((s: number, i: any) => s + i.total, 0), 0) 
                  + todayExternal.reduce((sum, d) => sum + d.total, 0);

  if (loading) return <ProtectedPage section="pharmacy"><div className="py-20 text-center text-white">جارٍ التحميل...</div></ProtectedPage>;

  return (
    <ProtectedPage section="pharmacy">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex justify-between items-end">
          <div>
            <p className="text-sm font-semibold text-sky-400">لوحة تحكم الصيدلية</p>
            <h1 className="mt-2 text-3xl font-black text-white">إدارة الوصفات والمخزون الدوائي</h1>
          </div>
          <div>
            <button onClick={() => setShowAddMedicineModal(true)} className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-white hover:bg-slate-700 transition">
              + إضافة دواء جديد
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <p className="text-sm text-slate-400 font-semibold mb-2">إجمالي تكلفة اليوم</p>
            <p className="text-3xl font-black text-sky-400">{todayCost} <span className="text-sm text-sky-500/50">ريال</span></p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <p className="text-sm text-slate-400 font-semibold mb-2">وصفات اليوم (مسجل + خارجي)</p>
            <p className="text-3xl font-black text-white">{todayPrescriptions.length + todayExternal.length}</p>
          </div>
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6">
            <p className="text-sm text-rose-300 font-semibold mb-2">تنبيهات نقص المخزون ({lowStockMeds.length})</p>
            <div className="flex gap-2 flex-wrap">
              {lowStockMeds.slice(0, 3).map(m => (
                <button key={m.id} onClick={() => { setSelectedMedicine(m); setShowEditStockModal(true); }} className="text-xs bg-rose-500/20 text-rose-300 px-2 py-1 rounded hover:bg-rose-500/40">
                  {m.name} ({m.stockQuantity})
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6">
            <p className="text-sm text-amber-300 font-semibold mb-2">أدوية قريبة الانتهاء ({expiringMeds.length})</p>
            <div className="flex gap-2 flex-wrap">
              {expiringMeds.slice(0, 3).map(m => (
                <span key={m.id} className="text-xs bg-amber-500/20 text-amber-300 px-2 py-1 rounded">
                  {m.name}
                </span>
              ))}
            </div>
          </div>
        </div>

        {successMsg && (
          <div className="mb-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-emerald-300 font-bold">
            {successMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mb-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 text-rose-300 font-bold">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-white">صرف وصفة علاجية جديدة</h2>
              <div className="flex bg-slate-900 rounded-xl p-1">
                <button onClick={() => setDispenseMode("case")} className={`px-4 py-2 text-sm font-bold rounded-lg transition ${dispenseMode === "case" ? "bg-sky-500 text-white" : "text-slate-400 hover:text-white"}`}>لمريض مسجل</button>
                <button onClick={() => setDispenseMode("external")} className={`px-4 py-2 text-sm font-bold rounded-lg transition ${dispenseMode === "external" ? "bg-fuchsia-500 text-white" : "text-slate-400 hover:text-white"}`}>صرف علاج خارجي</button>
              </div>
            </div>

            <form onSubmit={dispenseMode === "case" ? handleSubmit : handleExternalSubmit} className="space-y-5">
              {dispenseMode === "case" ? (
                <>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-300">اختر المريض / الحالة</label>
                    <select
                      required
                      value={selectedCase}
                      onChange={(e) => setSelectedCase(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500"
                    >
                      <option value="">-- ابحث واختر الحالة --</option>
                      {patients.map(p => 
                        p.cases?.map((c: any) => (
                          <option key={c.id} value={c.id}>
                            {p.fullName} - حالة رقم {c.id} ({c.caseType})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">الطبيب المعالج (اختياري)</label>
                      <input type="text" value={prescriptionForm.doctorName} onChange={(e) => setPrescriptionForm({ ...prescriptionForm, doctorName: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500" />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">التشخيص (اختياري)</label>
                      <input type="text" value={prescriptionForm.diagnosis} onChange={(e) => setPrescriptionForm({ ...prescriptionForm, diagnosis: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500" />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10 p-4 mb-4">
                    <label className="mb-2 block text-sm font-bold text-fuchsia-300">الاعتماد المالي للعلاج الخارجي</label>
                    <select
                      required
                      value={externalForm.approvalId}
                      onChange={(e) => setExternalForm({ ...externalForm, approvalId: e.target.value })}
                      className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500"
                    >
                      <option value="">-- اختر الاعتماد المالي --</option>
                      {treatmentApprovals.filter(a => a.status === "ACTIVE").map(a => (
                        <option key={a.id} value={a.id}>
                          {a.name} (المتبقي: {a.remainingAmount} ريال)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">اسم المريض (للعلاج الخارجي)</label>
                      <input required type="text" value={externalForm.patientName} onChange={(e) => setExternalForm({ ...externalForm, patientName: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500" />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">رقم الهاتف (اختياري)</label>
                      <input type="text" value={externalForm.patientPhone} onChange={(e) => setExternalForm({ ...externalForm, patientPhone: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">العمر</label>
                      <input type="text" value={externalForm.age} onChange={(e) => setExternalForm({ ...externalForm, age: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500" />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">المرض (Disease)</label>
                      <input type="text" value={externalForm.diseaseName} onChange={(e) => setExternalForm({ ...externalForm, diseaseName: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500" />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">التشخيص</label>
                      <input type="text" value={externalForm.diagnosis} onChange={(e) => setExternalForm({ ...externalForm, diagnosis: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500" />
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-4 border-t border-white/10 pt-4 mt-4">
                <p className="text-sm font-bold text-sky-400">الأدوية الموصوفة</p>
                {items.map((item, index) => (
                  <div key={index} className="rounded-xl border border-white/5 bg-slate-900/30">
                    <div className="flex gap-2 items-end p-3">
                      <div className="flex-1">
                        <label className="mb-1 block text-xs text-slate-400">الدواء</label>
                        <select required value={item.medicineId} onChange={(e) => handleItemChange(index, "medicineId", e.target.value)} className="w-full rounded-lg border border-white/10 bg-slate-900 p-2 text-white outline-none focus:border-sky-500 text-sm">
                          <option value="">-- الدواء --</option>
                          {medicines.map(m => (
                            <option key={m.id} value={m.id} disabled={m.stockQuantity <= 0}>
                              {m.name} (متوفر: {m.stockQuantity}) - {m.defaultPrice} ريال
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="w-20">
                        <label className="mb-1 block text-xs text-slate-400">الكمية</label>
                        <input type="number" min="1" required value={item.quantity} onChange={(e) => handleItemChange(index, "quantity", e.target.value)} className="w-full rounded-lg border border-white/10 bg-slate-900 p-2 text-white outline-none focus:border-sky-500 text-sm" />
                      </div>
                      <div className="flex-1 min-w-[120px]">
                        <label className="mb-1 block text-xs text-slate-400">الجرعة / الاستخدام</label>
                        <input type="text" value={item.dosage} onChange={(e) => handleItemChange(index, "dosage", e.target.value)} className="w-full rounded-lg border border-white/10 bg-slate-900 p-2 text-white outline-none focus:border-sky-500 text-sm" />
                      </div>
                      <div className="w-24">
                        <label className="mb-1 block text-xs text-slate-400">المدة</label>
                        <input type="text" placeholder="مثال: أسبوع" value={item.duration} onChange={(e) => handleItemChange(index, "duration", e.target.value)} className="w-full rounded-lg border border-white/10 bg-slate-900 p-2 text-white outline-none focus:border-sky-500 text-sm" />
                      </div>
                      {items.length > 1 && (
                        <button type="button" onClick={() => removeItem(index)} className="rounded-lg bg-rose-500/20 p-2 text-rose-400 hover:bg-rose-500/40">X</button>
                      )}
                    </div>
                    <div className="px-3 pb-3 pt-0">
                      <input type="text" placeholder="تعليمات إضافية (اختياري)" value={item.instructions} onChange={(e) => handleItemChange(index, "instructions", e.target.value)} className="w-full rounded-lg border border-white/10 bg-slate-900/50 p-2 text-white outline-none focus:border-sky-500 text-sm" />
                    </div>
                  </div>
                ))}
                <button type="button" onClick={addItem} className="text-sm text-sky-400 hover:text-sky-300 font-bold">+ إضافة دواء آخر</button>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full rounded-xl px-6 py-4 font-bold text-white transition disabled:opacity-50 ${dispenseMode === "case" ? "bg-sky-500 hover:bg-sky-600" : "bg-fuchsia-500 hover:bg-fuchsia-600"}`}
                >
                  {submitting ? "جارٍ الصرف..." : dispenseMode === "case" ? "صرف الوصفة المعتمدة" : "إتمام صرف العلاج الخارجي وخصم الاعتماد"}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-8 flex flex-col">
            <div className="flex flex-col gap-4 mb-6">
              <h2 className="text-xl font-bold text-white">سجل العمليات والتقارير</h2>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="بحث..." value={prescriptionSearch} onChange={(e) => setPrescriptionSearch(e.target.value)} className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-white outline-none focus:border-sky-500 text-sm" />
                <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-white outline-none focus:border-sky-500 text-sm" />
              </div>
              <select value={filterUser} onChange={(e) => setFilterUser(e.target.value)} className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-white outline-none focus:border-sky-500 text-sm">
                <option value="">كل المستخدمين</option>
                {users.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
            <div className="space-y-4 flex-1 overflow-y-auto pr-2">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">علاجات خارجية (مخصومة من الاعتمادات)</p>
              {filteredExternal.slice(0, 10).map((d: any) => (
                <div key={`d-${d.id}`} className="bg-slate-900/50 p-4 rounded-xl border border-fuchsia-500/20 border-l-2 border-l-fuchsia-500">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-fuchsia-400">صرف خارجي #{d.id}</p>
                        {d.isConverted && <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1 rounded">تم التحويل</span>}
                      </div>
                      <p className="text-sm text-white">{d.patientName}</p>
                      <p className="text-xs text-fuchsia-300/60 mt-1">من اعتماد: {d.approval?.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-emerald-400">{d.total} ريال</p>
                      <p className="text-xs text-slate-500">{new Date(d.dispensedAt).toLocaleTimeString('ar-YE')}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex justify-between items-end">
                    <div className="text-xs text-slate-400">
                      {d.medicineName} ({d.quantity}) - {d.diseaseName}
                    </div>
                    {!d.isConverted && (
                      <button 
                        onClick={() => { setItemToConvert(d); setShowConvertModal(true); }}
                        className="text-[10px] font-bold text-fuchsia-400 border border-fuchsia-400/30 px-2 py-1 rounded hover:bg-fuchsia-400/10"
                      >
                        ربط بحالة مريض
                      </button>
                    )}
                  </div>
                </div>
              ))}

              <p className="text-xs text-slate-500 uppercase tracking-wider mt-6 mb-2">وصفات مسجلة</p>
              {filteredPrescriptions.slice(0, 10).map((p: any) => (
                <div key={`p-${p.id}`} className="bg-slate-900/50 p-4 rounded-xl border border-white/5 border-l-2 border-l-sky-500">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="font-bold text-sky-300">وصفة رقم {p.id}</p>
                      <p className="text-sm text-white">{p.patient?.fullName}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-emerald-400">{p.items.reduce((s:number, i:any) => s + i.total, 0)} ريال</p>
                      <p className="text-xs text-slate-500">{new Date(p.createdAt).toLocaleDateString('ar-YE')}</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1">
                    {p.items.map((item: any) => (
                      <div key={item.id} className="flex justify-between text-xs text-slate-400 pl-2 border-r-2 border-slate-700">
                        <span>{item.medicineName} ({item.quantity})</span>
                        <span>{item.total}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {filteredPrescriptions.length === 0 && filteredExternal.length === 0 && (
                <p className="text-center text-slate-500 py-4">لا توجد عمليات مسجلة</p>
              )}
            </div>
          </section>
        </div>
      </div>

      {showAddMedicineModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-6">إضافة دواء جديد للمخزون</h2>
            <form onSubmit={handleAddMedicine} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-300">اسم الدواء</label>
                <input type="text" required value={medicineForm.name} onChange={(e) => setMedicineForm({ ...medicineForm, name: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm text-slate-300">النوع / الفئة</label>
                  <select value={medicineForm.category} onChange={(e) => setMedicineForm({ ...medicineForm, category: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500">
                    <option value="أقراص">أقراص</option>
                    <option value="شراب">شراب</option>
                    <option value="حقن">حقن</option>
                    <option value="مرهم">مرهم</option>
                    <option value="مستلزمات">مستلزمات طبية</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-300">سعر الوحدة (ريال)</label>
                  <input type="number" required value={medicineForm.defaultPrice} onChange={(e) => setMedicineForm({ ...medicineForm, defaultPrice: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm text-slate-300">الكمية الافتتاحية</label>
                  <input type="number" required value={medicineForm.stockQuantity} onChange={(e) => setMedicineForm({ ...medicineForm, stockQuantity: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-300">تنبيه النقص عند</label>
                  <input type="number" required value={medicineForm.minStockAlert} onChange={(e) => setMedicineForm({ ...medicineForm, minStockAlert: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setShowAddMedicineModal(false)} className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white">إلغاء</button>
                <button type="submit" disabled={submitting} className="rounded-xl bg-sky-500 px-6 py-2 font-bold text-white hover:bg-sky-600 disabled:opacity-50">إضافة للمخزون</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditStockModal && selectedMedicine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-6">تعديل كمية الدواء: {selectedMedicine.name}</h2>
            <form onSubmit={handleAdjustStock} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-300">نوع الحركة</label>
                <select value={stockAdjustment.type} onChange={(e) => setStockAdjustment({ ...stockAdjustment, type: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500">
                  <option value="IN">إدخال كمية جديدة (+)</option>
                  <option value="OUT">إتلاف / إخراج (-)</option>
                  <option value="ADJUSTMENT">تصحيح الرصيد (=)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">الكمية</label>
                <input type="number" required value={stockAdjustment.quantity} onChange={(e) => setStockAdjustment({ ...stockAdjustment, quantity: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">السبب / ملاحظات</label>
                <input type="text" required value={stockAdjustment.reason} onChange={(e) => setStockAdjustment({ ...stockAdjustment, reason: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setShowEditStockModal(false)} className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white">إلغاء</button>
                <button type="submit" disabled={submitting} className="rounded-xl bg-sky-500 px-6 py-2 font-bold text-white hover:bg-sky-600 disabled:opacity-50">حفظ التعديل</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showConvertModal && itemToConvert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-2">ربط العلاج الخارجي بحالة مسجلة</h2>
            <p className="text-sm text-slate-400 mb-6">سيتم ربط صرف العلاج للمريض &quot;{itemToConvert.patientName}&quot; بحالة رسمية في النظام (لن يتم احتساب تكلفة مضاعفة).</p>
            <form onSubmit={handleConvert} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">اختر الحالة المراد الربط بها</label>
                <select
                  required
                  value={conversionCaseId}
                  onChange={(e) => setConversionCaseId(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-800 px-4 py-3 text-white outline-none focus:border-emerald-500"
                >
                  <option value="">-- ابحث واختر الحالة --</option>
                  {patients.map(p => 
                    p.cases?.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {p.fullName} - حالة #{c.id}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => { setShowConvertModal(false); setItemToConvert(null); }} className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white">إلغاء</button>
                <button type="submit" disabled={submitting} className="rounded-xl bg-emerald-500 px-6 py-2 font-bold text-white hover:bg-emerald-600 disabled:opacity-50">تأكيد الربط</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ProtectedPage>
  );
}
