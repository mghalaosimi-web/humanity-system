"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ProtectedPage from "@/components/layout/protected-page";

export default function PatientDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [patient, setPatient] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showNewCaseModal, setShowNewCaseModal] = useState(false);
  const [caseForm, setCaseForm] = useState({
    hospital: "",
    doctor: "",
    caseType: "علاج",
    estimatedCost: "",
    sponsor: "",
  });
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [activeCaseId, setActiveCaseId] = useState<number | null>(null);

  const [approvalForm, setApprovalForm] = useState({ type: "سقف مالي", amount: "", hasLimit: true, dayLimit: "", reason: "" });
  const [expenseForm, setExpenseForm] = useState({ category: "علاج", description: "", amount: "", quantity: "1", source: "internal" });
  const [submittingAction, setSubmittingAction] = useState(false);

  useEffect(() => {
    fetchPatient();
  }, [resolvedParams.id]);

  const fetchPatient = async () => {
    try {
      const patientRes = await fetch(\`/api/patients/\${resolvedParams.id}\`);
      const patientData = await patientRes.json();
      
      if (patientData.data) {
        setPatient(patientData.data);
      } else {
        setError("المريض غير موجود");
      }
    } catch (err: any) {
      setError("فشل تحميل بيانات المريض");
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
      fetchPatient(); // reload cases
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
      const res = await fetch(\`/api/patient-cases/\${activeCaseId}/approvals\`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(approvalForm)
      });
      if (!res.ok) throw new Error("Failed to add approval");
      setShowApprovalModal(false);
      fetchPatient();
    } catch (err: any) { alert(err.message); } finally { setSubmittingAction(false); }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCaseId) return;
    setSubmittingAction(true);
    try {
      const res = await fetch(\`/api/patient-cases/\${activeCaseId}/expenses\`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(expenseForm)
      });
      if (!res.ok) throw new Error("Failed to add expense");
      setShowExpenseModal(false);
      fetchPatient();
    } catch (err: any) { alert(err.message); } finally { setSubmittingAction(false); }
  };

  if (loading) return <ProtectedPage section="cases"><div className="py-20 text-center text-white">جارٍ التحميل...</div></ProtectedPage>;
  if (error || !patient) return <ProtectedPage section="cases"><div className="py-20 text-center text-rose-500">{error}</div></ProtectedPage>;

  return (
    <ProtectedPage section="cases">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black text-white">{patient.fullName}</h1>
            <p className="mt-2 text-slate-400">ملف المريض والتاريخ العلاجي</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowNewCaseModal(true)}
              className="rounded-xl bg-emerald-500 px-4 py-2 font-bold text-white transition hover:bg-emerald-600"
            >
              + إنشاء حالة علاجية
            </button>
            <Link
              href="/patients"
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 font-medium text-slate-300 transition hover:bg-white/10"
            >
              العودة للمرضى
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1">
            <div className="rounded-[2rem] border border-white/10 bg-white/5 p-6">
              <h2 className="text-xl font-bold text-white mb-6">البيانات الشخصية</h2>
              <div className="space-y-4 text-sm">
                <div>
                  <span className="block text-slate-500">رقم الهاتف</span>
                  <span className="font-semibold text-slate-200">{patient.phone || "-"}</span>
                </div>
                <div>
                  <span className="block text-slate-500">العمر / الجنس</span>
                  <span className="font-semibold text-slate-200">{patient.age ? \`\${patient.age} سنة\` : "-"} / {patient.gender || "-"}</span>
                </div>
                <div>
                  <span className="block text-slate-500">المدينة</span>
                  <span className="font-semibold text-slate-200">{patient.city || "-"}</span>
                </div>
                {patient.companionName && (
                  <>
                    <hr className="border-white/5 my-4" />
                    <div>
                      <span className="block text-slate-500">المرافق</span>
                      <span className="font-semibold text-slate-200">{patient.companionName}</span>
                    </div>
                    <div>
                      <span className="block text-slate-500">هاتف المرافق</span>
                      <span className="font-semibold text-slate-200">{patient.companionPhone || "-"}</span>
                    </div>
                  </>
                )}
                {patient.notes && (
                  <>
                    <hr className="border-white/5 my-4" />
                    <div>
                      <span className="block text-slate-500">ملاحظات</span>
                      <span className="font-semibold text-slate-200">{patient.notes}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <h2 className="text-xl font-bold text-white mb-6">الحالات العلاجية ({patient.cases?.length || 0})</h2>
            
            {patient.cases?.length === 0 ? (
              <div className="rounded-[2rem] border border-white/10 bg-white/5 p-8 text-center text-slate-400">
                لا توجد حالات علاجية مسجلة لهذا المريض.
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
                        <h3 className="text-lg font-bold text-white">{c.caseType} - {c.hospital || "غير محدد"}</h3>
                      </div>
                      <div className="text-right flex flex-col items-end gap-2">
                        <div className="text-xs text-slate-500">التكلفة المقدرة</div>
                        <div className="font-bold text-emerald-400">{c.estimatedCost} ريال</div>
                        <div className="flex gap-2 mt-2">
                           <button onClick={() => { setActiveCaseId(c.id); setShowApprovalModal(true); }} className="text-xs bg-amber-500/20 text-amber-300 px-2 py-1 rounded hover:bg-amber-500/30">إضافة اعتماد</button>
                           <button onClick={() => { setActiveCaseId(c.id); setShowExpenseModal(true); }} className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-1 rounded hover:bg-emerald-500/30">إضافة مصروف</button>
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm text-slate-300 mb-6 bg-slate-900/40 p-4 rounded-xl">
                      <div><span className="text-slate-500 block text-xs">إجمالي الاعتمادات</span> <span className="font-bold text-amber-400">{c.approvedAmount} ريال</span></div>
                      <div><span className="text-slate-500 block text-xs">المنصرف الفعلي</span> <span className="font-bold text-emerald-400">{c.spentAmount} ريال</span></div>
                      <div><span className="text-slate-500 block text-xs">المتبقي</span> <span className="font-bold text-white">{c.approvedAmount - c.spentAmount} ريال</span></div>
                      <div><span className="text-slate-500 block text-xs">الطبيب / الداعم</span> <span>{c.doctor || "-"} / {c.sponsor || "-"}</span></div>
                    </div>

                    {/* Approvals */}
                    {c.approvals && c.approvals.length > 0 && (
                      <div className="mb-6">
                        <h4 className="text-sm font-bold text-amber-300 mb-2 border-b border-white/10 pb-1">الاعتمادات المالية</h4>
                        <div className="space-y-2">
                          {c.approvals.map((a: any) => (
                            <div key={a.id} className="flex justify-between text-sm bg-slate-900/50 p-2 rounded-lg border-l-2 border-amber-500">
                              <span className="text-slate-300">
                                {a.type} ({a.approvalNumber}) {a.hasLimit ? '' : '- مفتوح'}
                              </span>
                              <span className="text-amber-400 font-semibold">{a.amount} ريال</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Expenses */}
                    {c.expenses && c.expenses.length > 0 && (
                      <div className="mb-6">
                        <h4 className="text-sm font-bold text-emerald-400 mb-2 border-b border-white/10 pb-1">المصروفات التفصيلية</h4>
                        <div className="space-y-2">
                          {c.expenses.map((e: any) => (
                            <div key={e.id} className="flex justify-between text-sm bg-slate-900/50 p-2 rounded-lg border-l-2 border-emerald-500">
                              <span className="text-slate-300">
                                {e.category} - {e.description} {e.quantity > 1 ? `(الكمية: ${e.quantity})` : ''}
                              </span>
                              <span className="text-emerald-400 font-semibold">{e.total} ريال</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Services */}
                    {c.services && c.services.length > 0 && (
                      <div className="mb-6">
                        <h4 className="text-sm font-bold text-slate-200 mb-2 border-b border-white/10 pb-1">الخدمات السريرية</h4>
                        <div className="space-y-2">
                          {c.services.map((s: any) => (
                            <div key={s.id} className="flex justify-between text-sm bg-slate-900/50 p-2 rounded-lg">
                              <span className="text-slate-300">
                                {s.customName || s.service?.name} (الكمية: {s.quantity})
                                <span className="text-xs text-slate-500 mr-2 border border-slate-700 px-1 rounded">{s.source}</span>
                              </span>
                              <span className="text-emerald-400 font-semibold">{s.total} ريال</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Prescriptions */}
                    {c.prescriptions && c.prescriptions.length > 0 && (
                      <div className="mb-6">
                        <h4 className="text-sm font-bold text-sky-400 mb-2 border-b border-white/10 pb-1">الوصفات والعلاجات المصروفة</h4>
                        <div className="space-y-3">
                          {c.prescriptions.map((p: any) => (
                            <div key={p.id} className="bg-slate-900/50 p-3 rounded-lg border-l-2 border-sky-500">
                              <div className="flex justify-between text-sm mb-2">
                                <span className="font-bold text-sky-300">وصفة طبية رقم {p.id} {p.doctorName ? `- ${p.doctorName}` : ''}</span>
                                <span className="text-slate-500 text-xs">الصيدلي: {p.createdBy?.name || '-'} | {new Date(p.createdAt).toLocaleDateString("ar-YE")}</span>
                              </div>
                              <div className="space-y-1">
                                {p.items?.map((item: any) => (
                                  <div key={item.id} className="flex justify-between text-sm pl-4 border-r border-sky-500/20 mr-2 pr-2">
                                    <span className="text-slate-300">
                                      {item.medicineName} <span className="text-xs text-slate-500">({item.quantity} {item.dosage ? ` - الجرعة: ${item.dosage}` : ''})</span>
                                    </span>
                                    <span className="text-sky-400 font-semibold">{item.total} ريال</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Timeline */}
                    {c.timelines && c.timelines.length > 0 && (
                      <div>
                        <h4 className="text-sm font-bold text-slate-200 mb-2 border-b border-white/10 pb-1">السجل الزمني للحالة</h4>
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
            <h2 className="text-xl font-bold text-white mb-6">إنشاء حالة علاجية جديدة</h2>
            <form onSubmit={handleCreateCase} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-300">نوع الحالة</label>
                <select
                  value={caseForm.caseType}
                  onChange={(e) => setCaseForm({ ...caseForm, caseType: e.target.value })}
                  className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="علاج">علاج</option>
                  <option value="عملية">عملية</option>
                  <option value="طارئة">طارئة</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">المستشفى / المركز</label>
                <input
                  type="text"
                  value={caseForm.hospital}
                  onChange={(e) => setCaseForm({ ...caseForm, hospital: e.target.value })}
                  className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">الطبيب المعالج</label>
                <input
                  type="text"
                  value={caseForm.doctor}
                  onChange={(e) => setCaseForm({ ...caseForm, doctor: e.target.value })}
                  className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm text-slate-300">التكلفة التقديرية</label>
                  <input
                    type="number"
                    value={caseForm.estimatedCost}
                    onChange={(e) => setCaseForm({ ...caseForm, estimatedCost: e.target.value })}
                    className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-300">الداعم / الجهة المتكفلة</label>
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
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submittingCase}
                  className="rounded-xl bg-emerald-500 px-6 py-2 font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  {submittingCase ? "جارٍ الحفظ..." : "حفظ الحالة"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showApprovalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-amber-400 mb-6">إضافة اعتماد مالي جديد</h2>
            <form onSubmit={handleAddApproval} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-300">نوع الاعتماد</label>
                <select value={approvalForm.type} onChange={(e) => setApprovalForm({ ...approvalForm, type: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-amber-500">
                  <option value="سقف مالي">سقف مالي</option>
                  <option value="مفتوح">مفتوح (بدون سقف)</option>
                  <option value="جزئي">جزئي (لفئة معينة)</option>
                </select>
              </div>
              {approvalForm.type !== "مفتوح" && (
                <div>
                  <label className="mb-1 block text-sm text-slate-300">المبلغ المعتمد</label>
                  <input type="number" required value={approvalForm.amount} onChange={(e) => setApprovalForm({ ...approvalForm, amount: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-amber-500" />
                </div>
              )}
              <div>
                <label className="mb-1 block text-sm text-slate-300">سبب الاعتماد</label>
                <input type="text" value={approvalForm.reason} onChange={(e) => setApprovalForm({ ...approvalForm, reason: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-amber-500" />
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setShowApprovalModal(false)} className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white">إلغاء</button>
                <button type="submit" disabled={submittingAction} className="rounded-xl bg-amber-500 px-6 py-2 font-bold text-slate-900 hover:bg-amber-400 disabled:opacity-50">حفظ الاعتماد</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-emerald-400 mb-6">إضافة مصروف جديد</h2>
            <form onSubmit={handleAddExpense} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-300">نوع المصروف / الفئة</label>
                <select value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500">
                  <option value="علاج">علاج / أدوية</option>
                  <option value="فحوصات">فحوصات / أشعة</option>
                  <option value="عملية">عملية جراحية</option>
                  <option value="مرافق">مصروف مرافق</option>
                  <option value="مواصلات">مواصلات</option>
                  <option value="أخرى">أخرى</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">الوصف</label>
                <input type="text" required value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm text-slate-300">المبلغ / سعر الوحدة</label>
                  <input type="number" required value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-slate-300">الكمية</label>
                  <input type="number" required value={expenseForm.quantity} onChange={(e) => setExpenseForm({ ...expenseForm, quantity: e.target.value })} className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500" />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setShowExpenseModal(false)} className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white">إلغاء</button>
                <button type="submit" disabled={submittingAction} className="rounded-xl bg-emerald-500 px-6 py-2 font-bold text-white hover:bg-emerald-600 disabled:opacity-50">حفظ المصروف</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ProtectedPage>
  );
}
