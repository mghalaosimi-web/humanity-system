"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import ProtectedPage from "@/components/layout/protected-page";

export default function PatientDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const [patient, setPatient] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showNewCaseModal, setShowNewCaseModal] = useState(false);
  const [caseForm, setCaseForm] = useState({
    hospital: "",
    doctor: "",
    caseType: "ط¹ظ„ط§ط¬",
    estimatedCost: "",
    sponsor: "",
  });
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [activeCaseId, setActiveCaseId] = useState<number | null>(null);
  const [submittingCase, setSubmittingCase] = useState(false);

  const [approvalForm, setApprovalForm] = useState({ type: "ط³ظ‚ظپ ظ…ط§ظ„ظٹ", amount: "", hasLimit: true, dayLimit: "", reason: "" });
  const [expenseForm, setExpenseForm] = useState({ category: "ط¹ظ„ط§ط¬", description: "", amount: "", quantity: "1", source: "internal" });
  const [submittingAction, setSubmittingAction] = useState(false);

  useEffect(() => {
    fetchPatient();
  }, [resolvedParams.id]);

  const fetchPatient = async () => {
    try {
      const patientRes = await fetch(`/api/patients/${resolvedParams.id}`);
      const patientData = await patientRes.json();

      if (patientData.data) {
        setPatient(patientData.data);
      } else {
        setError("ط§ظ„ظ…ط±ظٹط¶ ط؛ظٹط± ظ…ظˆط¬ظˆط¯");
      }
    } catch (err: any) {
      setError("ظپط´ظ„ طھط­ظ…ظٹظ„ ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط±ظٹط¶");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingCase(true);
    try {
      const res = await fetch("/api/patient-cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...caseForm,
          patientId: patient.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setShowNewCaseModal(false);
      fetchPatient();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmittingCase(false);
    }
  };

  const handleAddApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCaseId) return;
    setSubmittingAction(true);
    try {
      const res = await fetch(`/api/patient-cases/${activeCaseId}/approvals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(approvalForm),
      });
      if (!res.ok) throw new Error("Failed to add approval");
      setShowApprovalModal(false);
      fetchPatient();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCaseId) return;
    setSubmittingAction(true);
    try {
      const res = await fetch(`/api/patient-cases/${activeCaseId}/expenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(expenseForm),
      });
      if (!res.ok) throw new Error("Failed to add expense");
      setShowExpenseModal(false);
      fetchPatient();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmittingAction(false);
    }
  };

  if (loading) return <ProtectedPage section="cases"><div className="py-20 text-center text-white">ط¬ط§ط±ظچ ط§ظ„طھط­ظ…ظٹظ„...</div></ProtectedPage>;
  if (error || !patient) return <ProtectedPage section="cases"><div className="py-20 text-center text-rose-500">{error}</div></ProtectedPage>;

  return (
    <ProtectedPage section="cases">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black text-white">{patient.fullName}</h1>
            <p className="mt-2 text-slate-400">ظ…ظ„ظپ ط§ظ„ظ…ط±ظٹط¶ ظˆط§ظ„طھط§ط±ظٹط® ط§ظ„ط¹ظ„ط§ط¬ظٹ</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowNewCaseModal(true)}
              className="rounded-xl bg-emerald-500 px-4 py-2 font-bold text-white transition hover:bg-emerald-600"
            >
              + ط¥ظ†ط´ط§ط، ط­ط§ظ„ط© ط¹ظ„ط§ط¬ظٹط©
            </button>
            <Link
              href="/patients"
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 font-medium text-slate-300 transition hover:bg-white/10"
            >
              ط§ظ„ط¹ظˆط¯ط© ظ„ظ„ظ…ط±ط¶ظ‰
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1">
            <div className="rounded-[2rem] border border-white/10 bg-white/5 p-6">
              <h2 className="text-xl font-bold text-white mb-6">ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط®طµظٹط©</h2>
              <div className="space-y-4 text-sm">
                <div>
                  <span className="block text-slate-500">ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ</span>
                  <span className="font-semibold text-slate-200">{patient.phone || "-"}</span>
                </div>
                <div>
                  <span className="block text-slate-500">ط§ظ„ط¹ظ…ط± / ط§ظ„ط¬ظ†ط³</span>
                  <span className="font-semibold text-slate-200">{patient.age ? `${patient.age} ط³ظ†ط©` : "-"} / {patient.gender || "-"}</span>
                </div>
                <div>
                  <span className="block text-slate-500">ط§ظ„ظ…ط¯ظٹظ†ط©</span>
                  <span className="font-semibold text-slate-200">{patient.city || "-"}</span>
                </div>
                {patient.companionName && (
                  <>
                    <hr className="border-white/5 my-4" />
                    <div>
                      <span className="block text-slate-500">ط§ظ„ظ…ط±ط§ظپظ‚</span>
                      <span className="font-semibold text-slate-200">{patient.companionName}</span>
                    </div>
                    <div>
                      <span className="block text-slate-500">ظ‡ط§طھظپ ط§ظ„ظ…ط±ط§ظپظ‚</span>
                      <span className="font-semibold text-slate-200">{patient.companionPhone || "-"}</span>
                    </div>
                  </>
                )}
                {patient.notes && (
                  <>
                    <hr className="border-white/5 my-4" />
                    <div>
                      <span className="block text-slate-500">ظ…ظ„ط§ط­ط¸ط§طھ</span>
                      <span className="font-semibold text-slate-200">{patient.notes}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <h2 className="text-xl font-bold text-white mb-6">ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط¹ظ„ط§ط¬ظٹط© ({patient.cases?.length || 0})</h2>

            {patient.cases?.length === 0 ? (
              <div className="rounded-[2rem] border border-white/10 bg-white/5 p-8 text-center text-slate-400">
                ظ„ط§ طھظˆط¬ط¯ ط­ط§ظ„ط§طھ ط¹ظ„ط§ط¬ظٹط© ظ…ط³ط¬ظ„ط© ظ„ظ‡ط°ط§ ط§ظ„ظ…ط±ظٹط¶.
              </div>
            ) : (
              <div className="space-y-6">
                {patient.cases?.map((c: any) => (
                  <div key={c.id} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <span className="inline-block rounded-lg bg-emerald-500/20 px-2 py-1 text-xs font-bold text-emerald-300 mb-2">
                          {c.status}
                        </span>
                        <h3 className="text-lg font-bold text-white">{c.caseType} - {c.hospital || "ط؛ظٹط± ظ…ط­ط¯ط¯"}</h3>
                      </div>
                      <div className="text-right flex flex-col items-end gap-2">
                        <div className="text-xs text-slate-500">ط§ظ„طھظƒظ„ظپط© ط§ظ„ظ…ظ‚ط¯ط±ط©</div>
                        <div className="font-bold text-emerald-400">{c.estimatedCost} ط±ظٹط§ظ„</div>
                        <div className="flex gap-2 mt-2">
                          <button onClick={() => { setActiveCaseId(c.id); setShowApprovalModal(true); }} className="text-xs bg-amber-500/20 text-amber-300 px-2 py-1 rounded hover:bg-amber-500/30">ط¥ط¶ط§ظپط© ط§ط¹طھظ…ط§ط¯</button>
                          <button onClick={() => { setActiveCaseId(c.id); setShowExpenseModal(true); }} className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-1 rounded hover:bg-emerald-500/30">ط¥ط¶ط§ظپط© ظ…طµط±ظˆظپ</button>
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm text-slate-300 mb-6 bg-slate-900/40 p-4 rounded-xl">
                      <div><span className="text-slate-500 block text-xs">ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط§ط¹طھظ…ط§ط¯ط§طھ</span> <span className="font-bold text-amber-400">{c.approvedAmount} ط±ظٹط§ظ„</span></div>
                      <div><span className="text-slate-500 block text-xs">ط§ظ„ظ…ظ†طµط±ظپ ط§ظ„ظپط¹ظ„ظٹ</span> <span className="font-bold text-emerald-400">{c.spentAmount} ط±ظٹط§ظ„</span></div>
                      <div><span className="text-slate-500 block text-xs">ط§ظ„ظ…طھط¨ظ‚ظٹ</span> <span className="font-bold text-white">{c.approvedAmount - c.spentAmount} ط±ظٹط§ظ„</span></div>
                      <div><span className="text-slate-500 block text-xs">ط§ظ„ط·ط¨ظٹط¨ / ط§ظ„ط¯ط§ط¹ظ…</span> <span>{c.doctor || "-"} / {c.sponsor || "-"}</span></div>
                    </div>

                    {c.approvals && c.approvals.length > 0 && (
                      <div className="mb-6">
                        <h4 className="text-sm font-bold text-amber-300 mb-2 border-b border-white/10 pb-1">ط§ظ„ط§ط¹طھظ…ط§ط¯ط§طھ ط§ظ„ظ…ط§ظ„ظٹط©</h4>
                        <div className="space-y-2">
                          {c.approvals.map((a: any) => (
                            <div key={a.id} className="flex justify-between text-sm bg-slate-900/50 p-2 rounded-lg border-l-2 border-amber-500">
                              <span className="text-slate-300">
                                {a.type} ({a.approvalNumber}) {a.hasLimit ? "" : "- ظ…ظپطھظˆط­"}
                              </span>
                              <span className="text-amber-400 font-semibold">{a.amount} ط±ظٹط§ظ„</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {c.expenses && c.expenses.length > 0 && (
                      <div className="mb-6">
                        <h4 className="text-sm font-bold text-emerald-400 mb-2 border-b border-white/10 pb-1">ط§ظ„ظ…طµط±ظˆظپط§طھ ط§ظ„طھظپطµظٹظ„ظٹط©</h4>
                        <div className="space-y-2">
                          {c.expenses.map((e: any) => (
                            <div key={e.id} className="flex justify-between text-sm bg-slate-900/50 p-2 rounded-lg border-l-2 border-emerald-500">
                              <span className="text-slate-300">
                                {e.category} - {e.description} {e.quantity > 1 ? `(ط§ظ„ظƒظ…ظٹط©: ${e.quantity})` : ""}
                              </span>
                              <span className="text-emerald-400 font-semibold">{e.total} ط±ظٹط§ظ„</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {c.services && c.services.length > 0 && (
                      <div className="mb-6">
                        <h4 className="text-sm font-bold text-slate-200 mb-2 border-b border-white/10 pb-1">ط§ظ„ط®ط¯ظ…ط§طھ ط§ظ„ط³ط±ظٹط±ظٹط©</h4>
                        <div className="space-y-2">
                          {c.services.map((s: any) => (
                            <div key={s.id} className="flex justify-between text-sm bg-slate-900/50 p-2 rounded-lg">
                              <span className="text-slate-300">
                                {s.customName || s.service?.name} (ط§ظ„ظƒظ…ظٹط©: {s.quantity})
                                <span className="text-xs text-slate-500 mr-2 border border-slate-700 px-1 rounded">{s.source}</span>
                              </span>
                              <span className="text-emerald-400 font-semibold">{s.total} ط±ظٹط§ظ„</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {c.prescriptions && c.prescriptions.length > 0 && (
                      <div className="mb-6">
                        <h4 className="text-sm font-bold text-sky-400 mb-2 border-b border-white/10 pb-1">ط§ظ„ظˆطµظپط§طھ ظˆط§ظ„ط¹ظ„ط§ط¬ط§طھ ط§ظ„ظ…طµط±ظˆظپط©</h4>
                        <div className="space-y-3">
                          {c.prescriptions.map((p: any) => (
                            <div key={p.id} className="bg-slate-900/50 p-3 rounded-lg border-l-2 border-sky-500">
                              <div className="flex justify-between text-sm mb-2">
                                <span className="font-bold text-sky-300">ظˆطµظپط© ط·ط¨ظٹط© ط±ظ‚ظ… {p.id} {p.doctorName ? `- ${p.doctorName}` : ""}</span>
                                <span className="text-slate-500 text-xs">ط§ظ„طµظٹط¯ظ„ظٹ: {p.createdBy?.name || "-"} | {new Date(p.createdAt).toLocaleDateString("ar-YE")}</span>
                              </div>
                              <div className="space-y-1">
                                {p.items?.map((item: any) => (
                                  <div key={item.id} className="flex justify-between text-sm pl-4 border-r border-sky-500/20 mr-2 pr-2">
                                    <span className="text-slate-300">
                                      {item.medicineName} <span className="text-xs text-slate-500">({item.quantity} {item.dosage ? ` - ط§ظ„ط¬ط±ط¹ط©: ${item.dosage}` : ""})</span>
                                    </span>
                                    <span className="text-sky-400 font-semibold">{item.total} ط±ظٹط§ظ„</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {c.timelines && c.timelines.length > 0 && (
                      <div>
                        <h4 className="text-sm font-bold text-slate-200 mb-2 border-b border-white/10 pb-1">ط§ظ„ط³ط¬ظ„ ط§ظ„ط²ظ…ظ†ظٹ ظ„ظ„ط­ط§ظ„ط©</h4>
                        <div className="space-y-3">
                          {c.timelines.map((t: any) => (
                            <div key={t.id} className="flex gap-3 text-sm">
                              <div className="flex flex-col items-center">
                                <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5"></div>
                                <div className="w-px h-full bg-white/10"></div>
                              </div>
                              <div className="pb-3">
                                <p className="font-bold text-slate-300">{t.action}</p>
                                <p className="text-slate-500 text-xs mt-0.5">{t.description}</p>
                                <p className="text-slate-600 text-xs mt-0.5">{new Date(t.createdAt).toLocaleString("ar-YE")}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showNewCaseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-6">ط¥ظ†ط´ط§ط، ط­ط§ظ„ط© ط¹ظ„ط§ط¬ظٹط© ط¬ط¯ظٹط¯ط©</h2>
            <form onSubmit={handleCreateCase} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-300">ظ†ظˆط¹ ط§ظ„ط­ط§ظ„ط©</label>
                <select
                  value={caseForm.caseType}
                  onChange={(e) => setCaseForm({ ...caseForm, caseType: e.target.value })}
                  className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="ط¹ظ„ط§ط¬">ط¹ظ„ط§ط¬</option>
                  <option value="ط¹ظ…ظ„ظٹط©">ط¹ظ…ظ„ظٹط©</option>
                  <option value="ط·ط§ط±ط¦ط©">ط·ط§ط±ط¦ط©</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">ط§ظ„ظ…ط³طھط´ظپظ‰ / ط§ظ„ظ…ط±ظƒط²</label>
                <input
                  type="text"
                  value={caseForm.hospital}
                  onChange={(e) => setCaseForm({ ...caseForm, hospital: e.target.value })}
                  className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">ط§ظ„ط·ط¨ظٹط¨ ط§ظ„ظ…ط¹ط§ظ„ط¬</label>
                <input
                  type="text"
                  value={caseForm.doctor}
                  onChange={(e) => setCaseForm({ ...caseForm, doctor: e.target.value })}
                  className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm text-slate-300">ط§ظ„طھظƒظ„ظپط© ط§ظ„طھظ‚ط¯ظٹط±ظٹط©</label>
                  <input
                    type="number"
                    value={caseForm.estimatedCost}
                    onChange={(e) => setCaseForm({ ...caseForm, estimatedCost: e.target.value })}
                    className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-300">ط§ظ„ط¯ط§ط¹ظ… / ط§ظ„ط¬ظ‡ط© ط§ظ„ظ…طھظƒظپظ„ط©</label>
                  <input
                    type="text"
                    value={caseForm.sponsor}
                    onChange={(e) => setCaseForm({ ...caseForm, sponsor: e.target.value })}
                    className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowNewCaseModal(false)}
                  className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white"
                >
                  ط¥ظ„ط؛ط§ط،
                </button>
                <button
                  type="submit"
                  disabled={submittingCase}
                  className="rounded-xl bg-emerald-500 px-6 py-2 font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  {submittingCase ? "ط¬ط§ط±ظچ ط§ظ„ط­ظپط¸..." : "ط­ظپط¸ ط§ظ„ط­ط§ظ„ط©"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showApprovalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-amber-400 mb-6">ط¥ط¶ط§ظپط© ط§ط¹طھظ…ط§ط¯ ظ…ط§ظ„ظٹ ط¬ط¯ظٹط¯</h2>
            <form onSubmit={handleAddApproval} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-300">ظ†ظˆط¹ ط§ظ„ط§ط¹طھظ…ط§ط¯</label>
                <select value={approvalForm.type} onChange={(e) => setApprovalForm({ ...approvalForm, type: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-amber-500">
                  <option value="ط³ظ‚ظپ ظ…ط§ظ„ظٹ">ط³ظ‚ظپ ظ…ط§ظ„ظٹ</option>
                  <option value="ظ…ظپطھظˆط­">ظ…ظپطھظˆط­ (ط¨ط¯ظˆظ† ط³ظ‚ظپ)</option>
                  <option value="ط¬ط²ط¦ظٹ">ط¬ط²ط¦ظٹ (ظ„ظپط¦ط© ظ…ط¹ظٹظ†ط©)</option>
                </select>
              </div>
              {approvalForm.type !== "ظ…ظپطھظˆط­" && (
                <div>
                  <label className="mb-1 block text-sm text-slate-300">ط§ظ„ظ…ط¨ظ„ط؛ ط§ظ„ظ…ط¹طھظ…ط¯</label>
                  <input type="number" required value={approvalForm.amount} onChange={(e) => setApprovalForm({ ...approvalForm, amount: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-amber-500" />
                </div>
              )}
              <div>
                <label className="mb-1 block text-sm text-slate-300">ط³ط¨ط¨ ط§ظ„ط§ط¹طھظ…ط§ط¯</label>
                <input type="text" value={approvalForm.reason} onChange={(e) => setApprovalForm({ ...approvalForm, reason: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-amber-500" />
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setShowApprovalModal(false)} className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white">ط¥ظ„ط؛ط§ط،</button>
                <button type="submit" disabled={submittingAction} className="rounded-xl bg-amber-500 px-6 py-2 font-bold text-slate-900 hover:bg-amber-400 disabled:opacity-50">ط­ظپط¸ ط§ظ„ط§ط¹طھظ…ط§ط¯</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-emerald-400 mb-6">ط¥ط¶ط§ظپط© ظ…طµط±ظˆظپ ط¬ط¯ظٹط¯</h2>
            <form onSubmit={handleAddExpense} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-300">ظ†ظˆط¹ ط§ظ„ظ…طµط±ظˆظپ / ط§ظ„ظپط¦ط©</label>
                <select value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500">
                  <option value="ط¹ظ„ط§ط¬">ط¹ظ„ط§ط¬ / ط£ط¯ظˆظٹط©</option>
                  <option value="ظپط­ظˆطµط§طھ">ظپط­ظˆطµط§طھ / ط£ط´ط¹ط©</option>
                  <option value="ط¹ظ…ظ„ظٹط©">ط¹ظ…ظ„ظٹط© ط¬ط±ط§ط­ظٹط©</option>
                  <option value="ظ…ط±ط§ظپظ‚">ظ…طµط±ظˆظپ ظ…ط±ط§ظپظ‚</option>
                  <option value="ظ…ظˆط§طµظ„ط§طھ">ظ…ظˆط§طµظ„ط§طھ</option>
                  <option value="ط£ط®ط±ظ‰">ط£ط®ط±ظ‰</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">ط§ظ„ظˆطµظپ</label>
                <input type="text" required value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm text-slate-300">ط§ظ„ظ…ط¨ظ„ط؛ / ط³ط¹ط± ط§ظ„ظˆط­ط¯ط©</label>
                  <input type="number" required value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-300">ط§ظ„ظƒظ…ظٹط©</label>
                  <input type="number" required value={expenseForm.quantity} onChange={(e) => setExpenseForm({ ...expenseForm, quantity: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500" />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setShowExpenseModal(false)} className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white">ط¥ظ„ط؛ط§ط،</button>
                <button type="submit" disabled={submittingAction} className="rounded-xl bg-emerald-500 px-6 py-2 font-bold text-white hover:bg-emerald-600 disabled:opacity-50">ط­ظپط¸ ط§ظ„ظ…طµط±ظˆظپ</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ProtectedPage>
  );
}
