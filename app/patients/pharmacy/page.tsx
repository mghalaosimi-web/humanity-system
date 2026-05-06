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
    name: "", category: "ط£ظ‚ط±ط§طµ", defaultPrice: "", stockQuantity: "", minStockAlert: "10"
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
      setErrorMsg("ط§ظ„ط±ط¬ط§ط، ط§ط®طھظٹط§ط± ط§ظ„ط­ط§ظ„ط©");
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
      setErrorMsg("ط§ظ„ط±ط¬ط§ط، ط¥ط¶ط§ظپط© ط¯ظˆط§ط، ظˆط§ط­ط¯ ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„");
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

      setSuccessMsg("طھظ… طµط±ظپ ط§ظ„ط¹ظ„ط§ط¬ ظˆط®طµظ… ط§ظ„ظ…ط®ط²ظˆظ† ط¨ظ†ط¬ط§ط­");
      setPrescriptionForm({ doctorName: "", diagnosis: "", notes: "" });
      setItems([{ medicineId: "", quantity: 1, dosage: "", duration: "", instructions: "" }]);
      setSelectedCase("");
      
      fetchData(); // reload stock and prescriptions

      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err: any) {
      setErrorMsg(err.message || "ظپط´ظ„ ط§ظ„طµط±ظپ");
    } finally {
      setSubmitting(false);
    }
  };

  const handleExternalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!externalForm.patientName || !externalForm.approvalId) {
      setErrorMsg("ط§ظ„ط±ط¬ط§ط، ط¥ط¯ط®ط§ظ„ ط§ط³ظ… ط§ظ„ظ…ط±ظٹط¶ ظˆط§ط®طھظٹط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط§ظ„ظٹ");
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
      setErrorMsg("ط§ظ„ط±ط¬ط§ط، ط¥ط¶ط§ظپط© ط¯ظˆط§ط، ظˆط§ط­ط¯ ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„");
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

      setSuccessMsg("طھظ… طµط±ظپ ط§ظ„ط¹ظ„ط§ط¬ ط§ظ„ط®ط§ط±ط¬ظٹ ط¨ظ†ط¬ط§ط­ ظˆط®طµظ… ط§ظ„ظ‚ظٹظ…ط© ظ…ظ† ط§ظ„ط§ط¹طھظ…ط§ط¯");
      setExternalForm({ patientName: "", patientPhone: "", age: "", diseaseName: "", diagnosis: "", approvalId: "", notes: "" });
      setItems([{ medicineId: "", quantity: 1, dosage: "", duration: "", instructions: "" }]);
      
      fetchData(); // reload
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err: any) {
      setErrorMsg(err.message || "ظپط´ظ„ ط§ظ„طµط±ظپ ط§ظ„ط®ط§ط±ط¬ظٹ");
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
      setMedicineForm({ name: "", category: "ط£ظ‚ط±ط§طµ", defaultPrice: "", stockQuantity: "", minStockAlert: "10" });
      fetchData();
      setSuccessMsg("طھظ… ط¥ط¶ط§ظپط© ط§ظ„ط¯ظˆط§ط، ط¨ظ†ط¬ط§ط­");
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
      setSuccessMsg("طھظ… طھط¹ط¯ظٹظ„ ط§ظ„ظ…ط®ط²ظˆظ† ط¨ظ†ط¬ط§ط­");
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
      setSuccessMsg("طھظ… طھط­ظˆظٹظ„ ط§ظ„طµط±ظپ ط¥ظ„ظ‰ ط­ط§ظ„ط© ط§ظ„ظ…ط±ظٹط¶ ط¨ظ†ط¬ط§ط­");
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

  if (loading) return <ProtectedPage section="pharmacy"><div className="py-20 text-center text-white">ط¬ط§ط±ظچ ط§ظ„طھط­ظ…ظٹظ„...</div></ProtectedPage>;

  return (
    <ProtectedPage section="pharmacy">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex justify-between items-end">
          <div>
            <p className="text-sm font-semibold text-sky-400">ظ„ظˆط­ط© طھط­ظƒظ… ط§ظ„طµظٹط¯ظ„ظٹط©</p>
            <h1 className="mt-2 text-3xl font-black text-white">ط¥ط¯ط§ط±ط© ط§ظ„ظˆطµظپط§طھ ظˆط§ظ„ظ…ط®ط²ظˆظ† ط§ظ„ط¯ظˆط§ط¦ظٹ</h1>
          </div>
          <div>
            <button onClick={() => setShowAddMedicineModal(true)} className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-white hover:bg-slate-700 transition">
              + ط¥ط¶ط§ظپط© ط¯ظˆط§ط، ط¬ط¯ظٹط¯
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <p className="text-sm text-slate-400 font-semibold mb-2">ط¥ط¬ظ…ط§ظ„ظٹ طھظƒظ„ظپط© ط§ظ„ظٹظˆظ…</p>
            <p className="text-3xl font-black text-sky-400">{todayCost} <span className="text-sm text-sky-500/50">ط±ظٹط§ظ„</span></p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <p className="text-sm text-slate-400 font-semibold mb-2">ظˆطµظپط§طھ ط§ظ„ظٹظˆظ… (ظ…ط³ط¬ظ„ + ط®ط§ط±ط¬ظٹ)</p>
            <p className="text-3xl font-black text-white">{todayPrescriptions.length + todayExternal.length}</p>
          </div>
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6">
            <p className="text-sm text-rose-300 font-semibold mb-2">طھظ†ط¨ظٹظ‡ط§طھ ظ†ظ‚طµ ط§ظ„ظ…ط®ط²ظˆظ† ({lowStockMeds.length})</p>
            <div className="flex gap-2 flex-wrap">
              {lowStockMeds.slice(0, 3).map(m => (
                <button key={m.id} onClick={() => { setSelectedMedicine(m); setShowEditStockModal(true); }} className="text-xs bg-rose-500/20 text-rose-300 px-2 py-1 rounded hover:bg-rose-500/40">
                  {m.name} ({m.stockQuantity})
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6">
            <p className="text-sm text-amber-300 font-semibold mb-2">ط£ط¯ظˆظٹط© ظ‚ط±ظٹط¨ط© ط§ظ„ط§ظ†طھظ‡ط§ط، ({expiringMeds.length})</p>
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
              <h2 className="text-xl font-bold text-white">طµط±ظپ ظˆطµظپط© ط¹ظ„ط§ط¬ظٹط© ط¬ط¯ظٹط¯ط©</h2>
              <div className="flex bg-slate-900 rounded-xl p-1">
                <button onClick={() => setDispenseMode("case")} className={`px-4 py-2 text-sm font-bold rounded-lg transition ${dispenseMode === "case" ? "bg-sky-500 text-white" : "text-slate-400 hover:text-white"}`}>ظ„ظ…ط±ظٹط¶ ظ…ط³ط¬ظ„</button>
                <button onClick={() => setDispenseMode("external")} className={`px-4 py-2 text-sm font-bold rounded-lg transition ${dispenseMode === "external" ? "bg-fuchsia-500 text-white" : "text-slate-400 hover:text-white"}`}>طµط±ظپ ط¹ظ„ط§ط¬ ط®ط§ط±ط¬ظٹ</button>
              </div>
            </div>

            <form onSubmit={dispenseMode === "case" ? handleSubmit : handleExternalSubmit} className="space-y-5">
              {dispenseMode === "case" ? (
                <>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ط®طھط± ط§ظ„ظ…ط±ظٹط¶ / ط§ظ„ط­ط§ظ„ط©</label>
                    <select
                      required
                      value={selectedCase}
                      onChange={(e) => setSelectedCase(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500"
                    >
                      <option value="">-- ط§ط¨ط­ط« ظˆط§ط®طھط± ط§ظ„ط­ط§ظ„ط© --</option>
                      {patients.map(p => 
                        p.cases?.map((c: any) => (
                          <option key={c.id} value={c.id}>
                            {p.fullName} - ط­ط§ظ„ط© ط±ظ‚ظ… {c.id} ({c.caseType})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ظ„ط·ط¨ظٹط¨ ط§ظ„ظ…ط¹ط§ظ„ط¬ (ط§ط®طھظٹط§ط±ظٹ)</label>
                      <input type="text" value={prescriptionForm.doctorName} onChange={(e) => setPrescriptionForm({ ...prescriptionForm, doctorName: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500" />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ظ„طھط´ط®ظٹطµ (ط§ط®طھظٹط§ط±ظٹ)</label>
                      <input type="text" value={prescriptionForm.diagnosis} onChange={(e) => setPrescriptionForm({ ...prescriptionForm, diagnosis: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500" />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10 p-4 mb-4">
                    <label className="mb-2 block text-sm font-bold text-fuchsia-300">ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط§ظ„ظٹ ظ„ظ„ط¹ظ„ط§ط¬ ط§ظ„ط®ط§ط±ط¬ظٹ</label>
                    <select
                      required
                      value={externalForm.approvalId}
                      onChange={(e) => setExternalForm({ ...externalForm, approvalId: e.target.value })}
                      className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500"
                    >
                      <option value="">-- ط§ط®طھط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط§ظ„ظٹ --</option>
                      {treatmentApprovals.filter(a => a.status === "ACTIVE").map(a => (
                        <option key={a.id} value={a.id}>
                          {a.name} (ط§ظ„ظ…طھط¨ظ‚ظٹ: {a.remainingAmount} ط±ظٹط§ظ„)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ط³ظ… ط§ظ„ظ…ط±ظٹط¶ (ظ„ظ„ط¹ظ„ط§ط¬ ط§ظ„ط®ط§ط±ط¬ظٹ)</label>
                      <input required type="text" value={externalForm.patientName} onChange={(e) => setExternalForm({ ...externalForm, patientName: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500" />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ (ط§ط®طھظٹط§ط±ظٹ)</label>
                      <input type="text" value={externalForm.patientPhone} onChange={(e) => setExternalForm({ ...externalForm, patientPhone: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ظ„ط¹ظ…ط±</label>
                      <input type="text" value={externalForm.age} onChange={(e) => setExternalForm({ ...externalForm, age: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500" />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ظ„ظ…ط±ط¶ (Disease)</label>
                      <input type="text" value={externalForm.diseaseName} onChange={(e) => setExternalForm({ ...externalForm, diseaseName: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500" />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ظ„طھط´ط®ظٹطµ</label>
                      <input type="text" value={externalForm.diagnosis} onChange={(e) => setExternalForm({ ...externalForm, diagnosis: e.target.value })} className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-fuchsia-500" />
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-4 border-t border-white/10 pt-4 mt-4">
                <p className="text-sm font-bold text-sky-400">ط§ظ„ط£ط¯ظˆظٹط© ط§ظ„ظ…ظˆطµظˆظپط©</p>
                {items.map((item, index) => (
                  <div key={index} className="rounded-xl border border-white/5 bg-slate-900/30">
                    <div className="flex gap-2 items-end p-3">
                      <div className="flex-1">
                        <label className="mb-1 block text-xs text-slate-400">ط§ظ„ط¯ظˆط§ط،</label>
                        <select required value={item.medicineId} onChange={(e) => handleItemChange(index, "medicineId", e.target.value)} className="w-full rounded-lg border border-white/10 bg-slate-900 p-2 text-white outline-none focus:border-sky-500 text-sm">
                          <option value="">-- ط§ظ„ط¯ظˆط§ط، --</option>
                          {medicines.map(m => (
                            <option key={m.id} value={m.id} disabled={m.stockQuantity <= 0}>
                              {m.name} (ظ…طھظˆظپط±: {m.stockQuantity}) - {m.defaultPrice} ط±ظٹط§ظ„
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="w-20">
                        <label className="mb-1 block text-xs text-slate-400">ط§ظ„ظƒظ…ظٹط©</label>
                        <input type="number" min="1" required value={item.quantity} onChange={(e) => handleItemChange(index, "quantity", e.target.value)} className="w-full rounded-lg border border-white/10 bg-slate-900 p-2 text-white outline-none focus:border-sky-500 text-sm" />
                      </div>
                      <div className="flex-1 min-w-[120px]">
                        <label className="mb-1 block text-xs text-slate-400">ط§ظ„ط¬ط±ط¹ط© / ط§ظ„ط§ط³طھط®ط¯ط§ظ…</label>
                        <input type="text" value={item.dosage} onChange={(e) => handleItemChange(index, "dosage", e.target.value)} className="w-full rounded-lg border border-white/10 bg-slate-900 p-2 text-white outline-none focus:border-sky-500 text-sm" />
                      </div>
                      <div className="w-24">
                        <label className="mb-1 block text-xs text-slate-400">ط§ظ„ظ…ط¯ط©</label>
                        <input type="text" placeholder="ظ…ط«ط§ظ„: ط£ط³ط¨ظˆط¹" value={item.duration} onChange={(e) => handleItemChange(index, "duration", e.target.value)} className="w-full rounded-lg border border-white/10 bg-slate-900 p-2 text-white outline-none focus:border-sky-500 text-sm" />
                      </div>
                      {items.length > 1 && (
                        <button type="button" onClick={() => removeItem(index)} className="rounded-lg bg-rose-500/20 p-2 text-rose-400 hover:bg-rose-500/40">X</button>
                      )}
                    </div>
                    <div className="px-3 pb-3 pt-0">
                      <input type="text" placeholder="طھط¹ظ„ظٹظ…ط§طھ ط¥ط¶ط§ظپظٹط© (ط§ط®طھظٹط§ط±ظٹ)" value={item.instructions} onChange={(e) => handleItemChange(index, "instructions", e.target.value)} className="w-full rounded-lg border border-white/10 bg-slate-900/50 p-2 text-white outline-none focus:border-sky-500 text-sm" />
                    </div>
                  </div>
                ))}
                <button type="button" onClick={addItem} className="text-sm text-sky-400 hover:text-sky-300 font-bold">+ ط¥ط¶ط§ظپط© ط¯ظˆط§ط، ط¢ط®ط±</button>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full rounded-xl px-6 py-4 font-bold text-white transition disabled:opacity-50 ${dispenseMode === "case" ? "bg-sky-500 hover:bg-sky-600" : "bg-fuchsia-500 hover:bg-fuchsia-600"}`}
                >
                  {submitting ? "ط¬ط§ط±ظچ ط§ظ„طµط±ظپ..." : dispenseMode === "case" ? "طµط±ظپ ط§ظ„ظˆطµظپط© ط§ظ„ظ…ط¹طھظ…ط¯ط©" : "ط¥طھظ…ط§ظ… طµط±ظپ ط§ظ„ط¹ظ„ط§ط¬ ط§ظ„ط®ط§ط±ط¬ظٹ ظˆط®طµظ… ط§ظ„ط§ط¹طھظ…ط§ط¯"}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-8 flex flex-col">
            <div className="flex flex-col gap-4 mb-6">
              <h2 className="text-xl font-bold text-white">ط³ط¬ظ„ ط§ظ„ط¹ظ…ظ„ظٹط§طھ ظˆط§ظ„طھظ‚ط§ط±ظٹط±</h2>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="ط¨ط­ط«..." value={prescriptionSearch} onChange={(e) => setPrescriptionSearch(e.target.value)} className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-white outline-none focus:border-sky-500 text-sm" />
                <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-white outline-none focus:border-sky-500 text-sm" />
              </div>
              <select value={filterUser} onChange={(e) => setFilterUser(e.target.value)} className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-white outline-none focus:border-sky-500 text-sm">
                <option value="">ظƒظ„ ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ†</option>
                {users.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
            <div className="space-y-4 flex-1 overflow-y-auto pr-2">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">ط¹ظ„ط§ط¬ط§طھ ط®ط§ط±ط¬ظٹط© (ظ…ط®طµظˆظ…ط© ظ…ظ† ط§ظ„ط§ط¹طھظ…ط§ط¯ط§طھ)</p>
              {filteredExternal.slice(0, 10).map((d: any) => (
                <div key={`d-${d.id}`} className="bg-slate-900/50 p-4 rounded-xl border border-fuchsia-500/20 border-l-2 border-l-fuchsia-500">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-fuchsia-400">طµط±ظپ ط®ط§ط±ط¬ظٹ #{d.id}</p>
                        {d.isConverted && <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1 rounded">طھظ… ط§ظ„طھط­ظˆظٹظ„</span>}
                      </div>
                      <p className="text-sm text-white">{d.patientName}</p>
                      <p className="text-xs text-fuchsia-300/60 mt-1">ظ…ظ† ط§ط¹طھظ…ط§ط¯: {d.approval?.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-emerald-400">{d.total} ط±ظٹط§ظ„</p>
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
                        ط±ط¨ط· ط¨ط­ط§ظ„ط© ظ…ط±ظٹط¶
                      </button>
                    )}
                  </div>
                </div>
              ))}

              <p className="text-xs text-slate-500 uppercase tracking-wider mt-6 mb-2">ظˆطµظپط§طھ ظ…ط³ط¬ظ„ط©</p>
              {filteredPrescriptions.slice(0, 10).map((p: any) => (
                <div key={`p-${p.id}`} className="bg-slate-900/50 p-4 rounded-xl border border-white/5 border-l-2 border-l-sky-500">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="font-bold text-sky-300">ظˆطµظپط© ط±ظ‚ظ… {p.id}</p>
                      <p className="text-sm text-white">{p.patient?.fullName}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-emerald-400">{p.items.reduce((s:number, i:any) => s + i.total, 0)} ط±ظٹط§ظ„</p>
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
                <p className="text-center text-slate-500 py-4">ظ„ط§ طھظˆط¬ط¯ ط¹ظ…ظ„ظٹط§طھ ظ…ط³ط¬ظ„ط©</p>
              )}
            </div>
          </section>
        </div>
      </div>

      {showAddMedicineModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-6">ط¥ط¶ط§ظپط© ط¯ظˆط§ط، ط¬ط¯ظٹط¯ ظ„ظ„ظ…ط®ط²ظˆظ†</h2>
            <form onSubmit={handleAddMedicine} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-300">ط§ط³ظ… ط§ظ„ط¯ظˆط§ط،</label>
                <input type="text" required value={medicineForm.name} onChange={(e) => setMedicineForm({ ...medicineForm, name: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm text-slate-300">ط§ظ„ظ†ظˆط¹ / ط§ظ„ظپط¦ط©</label>
                  <select value={medicineForm.category} onChange={(e) => setMedicineForm({ ...medicineForm, category: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500">
                    <option value="ط£ظ‚ط±ط§طµ">ط£ظ‚ط±ط§طµ</option>
                    <option value="ط´ط±ط§ط¨">ط´ط±ط§ط¨</option>
                    <option value="ط­ظ‚ظ†">ط­ظ‚ظ†</option>
                    <option value="ظ…ط±ظ‡ظ…">ظ…ط±ظ‡ظ…</option>
                    <option value="ظ…ط³طھظ„ط²ظ…ط§طھ">ظ…ط³طھظ„ط²ظ…ط§طھ ط·ط¨ظٹط©</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-300">ط³ط¹ط± ط§ظ„ظˆط­ط¯ط© (ط±ظٹط§ظ„)</label>
                  <input type="number" required value={medicineForm.defaultPrice} onChange={(e) => setMedicineForm({ ...medicineForm, defaultPrice: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm text-slate-300">ط§ظ„ظƒظ…ظٹط© ط§ظ„ط§ظپطھطھط§ط­ظٹط©</label>
                  <input type="number" required value={medicineForm.stockQuantity} onChange={(e) => setMedicineForm({ ...medicineForm, stockQuantity: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-300">طھظ†ط¨ظٹظ‡ ط§ظ„ظ†ظ‚طµ ط¹ظ†ط¯</label>
                  <input type="number" required value={medicineForm.minStockAlert} onChange={(e) => setMedicineForm({ ...medicineForm, minStockAlert: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setShowAddMedicineModal(false)} className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white">ط¥ظ„ط؛ط§ط،</button>
                <button type="submit" disabled={submitting} className="rounded-xl bg-sky-500 px-6 py-2 font-bold text-white hover:bg-sky-600 disabled:opacity-50">ط¥ط¶ط§ظپط© ظ„ظ„ظ…ط®ط²ظˆظ†</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditStockModal && selectedMedicine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-6">طھط¹ط¯ظٹظ„ ظƒظ…ظٹط© ط§ظ„ط¯ظˆط§ط،: {selectedMedicine.name}</h2>
            <form onSubmit={handleAdjustStock} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-300">ظ†ظˆط¹ ط§ظ„ط­ط±ظƒط©</label>
                <select value={stockAdjustment.type} onChange={(e) => setStockAdjustment({ ...stockAdjustment, type: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500">
                  <option value="IN">ط¥ط¯ط®ط§ظ„ ظƒظ…ظٹط© ط¬ط¯ظٹط¯ط© (+)</option>
                  <option value="OUT">ط¥طھظ„ط§ظپ / ط¥ط®ط±ط§ط¬ (-)</option>
                  <option value="ADJUSTMENT">طھطµط­ظٹط­ ط§ظ„ط±طµظٹط¯ (=)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">ط§ظ„ظƒظ…ظٹط©</label>
                <input type="number" required value={stockAdjustment.quantity} onChange={(e) => setStockAdjustment({ ...stockAdjustment, quantity: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">ط§ظ„ط³ط¨ط¨ / ظ…ظ„ط§ط­ط¸ط§طھ</label>
                <input type="text" required value={stockAdjustment.reason} onChange={(e) => setStockAdjustment({ ...stockAdjustment, reason: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-sky-500" />
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setShowEditStockModal(false)} className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white">ط¥ظ„ط؛ط§ط،</button>
                <button type="submit" disabled={submitting} className="rounded-xl bg-sky-500 px-6 py-2 font-bold text-white hover:bg-sky-600 disabled:opacity-50">ط­ظپط¸ ط§ظ„طھط¹ط¯ظٹظ„</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showConvertModal && itemToConvert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-2">ط±ط¨ط· ط§ظ„ط¹ظ„ط§ط¬ ط§ظ„ط®ط§ط±ط¬ظٹ ط¨ط­ط§ظ„ط© ظ…ط³ط¬ظ„ط©</h2>
            <p className="text-sm text-slate-400 mb-6">ط³ظٹطھظ… ط±ط¨ط· طµط±ظپ ط§ظ„ط¹ظ„ط§ط¬ ظ„ظ„ظ…ط±ظٹط¶ &quot;{itemToConvert.patientName}&quot; ط¨ط­ط§ظ„ط© ط±ط³ظ…ظٹط© ظپظٹ ط§ظ„ظ†ط¸ط§ظ… (ظ„ظ† ظٹطھظ… ط§ط­طھط³ط§ط¨ طھظƒظ„ظپط© ظ…ط¶ط§ط¹ظپط©).</p>
            <form onSubmit={handleConvert} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ط®طھط± ط§ظ„ط­ط§ظ„ط© ط§ظ„ظ…ط±ط§ط¯ ط§ظ„ط±ط¨ط· ط¨ظ‡ط§</label>
                <select
                  required
                  value={conversionCaseId}
                  onChange={(e) => setConversionCaseId(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-800 px-4 py-3 text-white outline-none focus:border-emerald-500"
                >
                  <option value="">-- ط§ط¨ط­ط« ظˆط§ط®طھط± ط§ظ„ط­ط§ظ„ط© --</option>
                  {patients.map(p => 
                    p.cases?.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {p.fullName} - ط­ط§ظ„ط© #{c.id}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => { setShowConvertModal(false); setItemToConvert(null); }} className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white">ط¥ظ„ط؛ط§ط،</button>
                <button type="submit" disabled={submitting} className="rounded-xl bg-emerald-500 px-6 py-2 font-bold text-white hover:bg-emerald-600 disabled:opacity-50">طھط£ظƒظٹط¯ ط§ظ„ط±ط¨ط·</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ProtectedPage>
  );
}
