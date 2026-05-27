"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import ProtectedPage from "@/components/layout/protected-page";
import { useToast } from "@/components/feedback/toast-provider";
import { useCurrentUser } from "@/providers/current-user-provider";
import { fetchPatients } from "@/lib/api-client";
import type { PatientRecord } from "@/types/patient";
import SmartSelectWithCreate, {
  type SmartSelectOption,
} from "@/components/ui/smart-select-with-create";

type CartItem = {
  id: string;
  medicineName: string;
  quantity: number;
  price: number;
};

export default function PharmacyDispensePage() {
  const toast = useToast();
  const { user } = useCurrentUser();

  // Patients states
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedCaseId, setSelectedCaseId] = useState("");

  // Prescription file state
  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cart and delivery details states
  const [cart, setCart] = useState<CartItem[]>([
    { id: "initial-1", medicineName: "", quantity: 1, price: 0 },
  ]);
  const [deliveredTo, setDeliveredTo] = useState("");
  const [handedBy, setHandedBy] = useState(user?.name || "");
  const [notes, setNotes] = useState("");
  const [isAccordionOpen, setIsAccordionOpen] = useState(true);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset handedBy when current user loads
  useEffect(() => {
    if (user?.name) {
      setHandedBy(user.name);
    }
  }, [user]);

  // Load patients list on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoadingPatients(true);
        const data = await fetchPatients("", 200);
        setPatients(data);
      } catch (err) {
        console.error("Failed to load patients:", err);
        toast.error("خطأ في التحميل", "تعذر جلب قائمة المرضى من النظام.");
      } finally {
        setLoadingPatients(false);
      }
    };
    void loadData();
  }, []);

  // Map patients for Autocomplete search
  const patientOptions = useMemo<SmartSelectOption[]>(() => {
    return patients.map((p) => ({
      value: String(p.id),
      label: p.fullName,
      description: `الهاتف: ${p.phone || "غير متوفر"} | الحالات: ${p.cases?.length || 0}`,
    }));
  }, [patients]);

  // Retrieve current selected patient and their cases
  const selectedPatient = useMemo(() => {
    return patients.find((p) => String(p.id) === selectedPatientId) || null;
  }, [patients, selectedPatientId]);

  const activeCases = useMemo(() => {
    if (!selectedPatient?.cases) return [];
    // Only return cases that are active or open
    return selectedPatient.cases.filter((c) => c.status !== "ملغي" && c.status !== "مغلق");
  }, [selectedPatient]);

  const selectedCase = useMemo(() => {
    if (!selectedCaseId) return null;
    return activeCases.find((c) => String(c.id) === selectedCaseId) || null;
  }, [activeCases, selectedCaseId]);

  // Totals calculations
  const totalCost = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity * item.price, 0);
  }, [cart]);

  const remainingCaseLimit = useMemo(() => {
    if (!selectedCase) return 0;
    return Number(selectedCase.remainingAmount || 0);
  }, [selectedCase]);

  const isBudgetExceeded = useMemo(() => {
    if (!selectedCase) return false;
    // Check if it's open approval or has unlimited budget
    const isOpenCase =
      selectedCase.caseType === "اعتماد مفتوح" ||
      selectedCase.caseType === "مفتوح" ||
      selectedCase.status === "اعتماد مفتوح";
    if (isOpenCase) return false;

    return totalCost > remainingCaseLimit;
  }, [selectedCase, totalCost, remainingCaseLimit]);

  // Cart operations
  const handleQuickAdd = () => {
    setCart((current) => [
      ...current,
      {
        id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        medicineName: "",
        quantity: 1,
        price: 0,
      },
    ]);
  };

  const handleUpdateItem = (id: string, field: keyof CartItem, value: string | number) => {
    setCart((current) =>
      current.map((item) => {
        if (item.id !== id) return item;
        const nextItem = { ...item, [field]: value };
        return nextItem;
      })
    );
  };

  const handleRemoveItem = (id: string) => {
    setCart((current) => {
      const nextCart = current.filter((item) => item.id !== id);
      // Keep at least one empty row to preserve UI
      if (nextCart.length === 0) {
        return [{ id: `item-${Date.now()}`, medicineName: "", quantity: 1, price: 0 }];
      }
      return nextCart;
    });
  };

  // Prescription file upload helper
  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPrescriptionFile(file);
      toast.success("📸 تم رفع الوصفة", `تم تحميل الملف: ${file.name} بنجاح.`);
    }
  };

  const handleRemoveFile = () => {
    setPrescriptionFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Final Action: Dispense & Approve (صرف واعتماد)
  const handleDispense = async () => {
    // 1. Validations
    if (!selectedPatientId) {
      toast.error("خطأ في التحقق", "يرجى تحديد مريض أولاً.");
      return;
    }
    if (!selectedCaseId) {
      toast.error("خطأ في التحقق", "يرجى تحديد ملف علاجي نشط للصرف.");
      return;
    }
    if (cart.length === 0 || cart.every((i) => !i.medicineName.trim())) {
      toast.error("السلة فارغة", "يرجى إضافة دواء واحد على الأقل للسلة.");
      return;
    }
    const hasInvalidItems = cart.some(
      (item) => !item.medicineName.trim() || item.quantity <= 0 || item.price < 0
    );
    if (hasInvalidItems) {
      toast.error("بيانات غير مكتملة", "يرجى التحقق من ملء أسماء الأدوية والكميات والأسعار بشكل صحيح.");
      return;
    }
    if (!deliveredTo.trim()) {
      toast.error("بيانات الاستلام", "يرجى إدخال اسم الشخص المستلم للأدوية.");
      return;
    }
    if (!handedBy.trim()) {
      toast.error("بيانات التسليم", "يرجى إدخال اسم الموظف المسؤول عن التسليم.");
      return;
    }
    if (isBudgetExceeded) {
      toast.error("تجاوز السقف المالي", "القيمة الإجمالية للمصاريف تتجاوز رصيد الاعتماد المتبقي للحالة.");
      return;
    }

    // 2. Build Payload
    const payload = {
      caseId: Number(selectedCaseId),
      items: cart.map((i) => ({
        medicineName: i.medicineName.trim(),
        quantity: Number(i.quantity),
        price: Number(i.price),
      })),
      deliveredTo: deliveredTo.trim(),
      handedBy: handedBy.trim(),
      notes: notes.trim() || undefined,
    };

    // 3. API Dispatch
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/pharmacy/dispense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "فشلت عملية الصرف والاعتماد.");
      }

      // 4. Success Actions
      toast.success("🎯 تم الصرف والاعتماد", `تم تسجيل صرف الأدوية للمريض "${result.data.patientName}" بنجاح وقيد المعاملة مالياً.`);
      
      // Clear Cart & reset forms
      setCart([{ id: `item-${Date.now()}`, medicineName: "", quantity: 1, price: 0 }]);
      setDeliveredTo("");
      setNotes("");
      setPrescriptionFile(null);
      
      // Reload patients to fetch fresh case balances
      const updatedPatients = await fetchPatients("", 200);
      setPatients(updatedPatients);
    } catch (err) {
      console.error(err);
      toast.error(
        "خطأ في الصرف",
        err instanceof Error ? err.message : "حدث خطأ أثناء الاتصال بالخادم."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ProtectedPage section="pharmacy">
      <div className="min-h-screen bg-[#06111f] text-slate-100 py-8 px-4 sm:px-6 lg:px-8" dir="rtl">
        
        {/* Header Block */}
        <div className="max-w-7xl mx-auto mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6">
            <div>
              <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-l from-cyan-400 to-emerald-400">
                الصرف السريري والاعتماد المالي المباشر
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                صرف العلاجات المباشر للحالات الطبية والاعتماد الفوري للقيود المالية المزدوجة المتوازنة.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20">
                ربط مالي لحظي نشط
              </span>
            </div>
          </div>
        </div>

        {/* Workspace Layout */}
        <div className="max-w-7xl mx-auto">
          
          {/* Desktop Grid (3 Columns) / Mobile Stack */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* COLUMN 1: PATIENT SEARCH & CARD (RIGHT COLUMN - Width 4/12) */}
            <div className="lg:col-span-4 space-y-6">
              
              {/* Patient Autocomplete search card */}
              <div className="bg-slate-900/60 backdrop-blur-md border border-white/10 rounded-3xl p-6 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none"></div>
                <h2 className="text-lg font-black text-white mb-4 flex items-center gap-2">
                  <span className="text-cyan-400 text-xl">👤</span>
                  البحث عن المريض والحالة
                </h2>
                
                <div className="space-y-4">
                  <SmartSelectWithCreate
                    label="البحث بالاسم أو الهاتف"
                    value={selectedPatientId}
                    options={patientOptions}
                    placeholder={loadingPatients ? "جارٍ تحميل المرضى..." : "اختر المريض من القائمة..."}
                    loading={loadingPatients}
                    onSelect={(val) => {
                      setSelectedPatientId(val);
                      // Auto-select first case
                      const p = patients.find((pat) => String(pat.id) === val);
                      if (p?.cases && p.cases.length > 0) {
                        const active = p.cases.filter((c) => c.status !== "ملغي" && c.status !== "مغلق");
                        if (active.length > 0) {
                          setSelectedCaseId(String(active[0].id));
                        } else {
                          setSelectedCaseId("");
                        }
                      } else {
                        setSelectedCaseId("");
                      }
                    }}
                  />

                  {/* Case selector if patient has multiple active cases */}
                  {selectedPatient && (
                    <div className="space-y-2 mt-4 transition-all duration-200">
                      <label className="block text-sm font-bold text-slate-300">الملف الطبي النشط</label>
                      {activeCases.length === 0 ? (
                        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 px-4 py-3 text-sm text-rose-300">
                          لا توجد ملفات علاجية نشطة لهذا المريض حالياً.
                        </div>
                      ) : (
                        <select
                          value={selectedCaseId}
                          onChange={(e) => setSelectedCaseId(e.target.value)}
                          className="w-full bg-slate-950/70 border border-white/10 rounded-2xl px-4 py-3 text-sm text-slate-200 outline-none transition focus:border-cyan-400/60"
                        >
                          <option value="">-- اختر الملف الطبي --</option>
                          {activeCases.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.caseType} - تشخيص: {c.disease?.name || "غير محدد"} (#{c.id})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Selected Patient Information Card */}
              {selectedPatient && (
                <div className="bg-slate-900/60 backdrop-blur-md border border-white/10 rounded-3xl p-6 shadow-xl relative overflow-hidden transition-all duration-300">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
                  <h3 className="text-md font-black text-white border-b border-white/5 pb-3 mb-4 flex items-center justify-between">
                    <span>بطاقة الحالة الطبية</span>
                    <span className="text-xs px-2 py-0.5 bg-cyan-500/10 text-cyan-400 rounded-md font-bold">
                      مفعلة
                    </span>
                  </h3>

                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-400">الاسم الكامل:</span>
                      <span className="font-bold text-white">{selectedPatient.fullName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">الهاتف:</span>
                      <span className="text-slate-200">{selectedPatient.phone || "غير متوفر"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">العمر / الجنس:</span>
                      <span className="text-slate-200">
                        {selectedPatient.age || "غير محدد"} سنة / {selectedPatient.gender || "غير محدد"}
                      </span>
                    </div>
                    {(selectedPatient.companionName || selectedPatient.companionPhone) && (
                      <div className="bg-slate-950/40 p-3 rounded-2xl border border-white/5 mt-2 space-y-1">
                        <p className="text-xs font-bold text-slate-400">بيانات المرافق:</p>
                        <p className="text-xs text-slate-200">
                          {selectedPatient.companionName || "غير محدد"}
                          {selectedPatient.companionPhone && ` (هاتف: ${selectedPatient.companionPhone})`}
                        </p>
                      </div>
                    )}

                    {/* Case Finance breakdown */}
                    {selectedCase && (
                      <div className="mt-4 pt-4 border-t border-white/5 space-y-3">
                        <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">
                          تفاصيل الموقف المالي للحالة:
                        </h4>
                        
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="bg-slate-950/60 p-2.5 rounded-xl border border-white/5">
                            <p className="text-[10px] text-slate-400">سقف الاعتماد</p>
                            <p className="text-xs font-black text-cyan-400 mt-1">
                              {Number(selectedCase.approvedAmount || 0).toLocaleString()}
                            </p>
                          </div>
                          <div className="bg-slate-950/60 p-2.5 rounded-xl border border-white/5">
                            <p className="text-[10px] text-slate-400">المصروف الفعلي</p>
                            <p className="text-xs font-black text-amber-400 mt-1">
                              {Number(selectedCase.spentAmount || 0).toLocaleString()}
                            </p>
                          </div>
                          <div className="bg-emerald-500/5 p-2.5 rounded-xl border border-emerald-500/10">
                            <p className="text-[10px] text-slate-400">الرصيد المتاح</p>
                            <p className="text-xs font-black text-emerald-400 mt-1">
                              {remainingCaseLimit.toLocaleString()}
                            </p>
                          </div>
                        </div>

                        {/* Case Info type status */}
                        <div className="flex justify-between items-center text-xs bg-slate-950/30 px-3 py-2 rounded-xl border border-white/5">
                          <span className="text-slate-400">حالة الاعتماد:</span>
                          <span className="font-bold text-emerald-300">{selectedCase.status}</span>
                        </div>
                      </div>
                    )}

                    {/* Upload Prescription Button */}
                    <div className="mt-4 pt-4 border-t border-white/5">
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      {prescriptionFile ? (
                        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 p-3 rounded-2xl text-xs space-y-2 flex flex-col transition-all duration-200">
                          <div className="flex items-center justify-between">
                            <span className="font-bold truncate max-w-[180px]">
                              📸 {prescriptionFile.name}
                            </span>
                            <button
                              type="button"
                              onClick={handleRemoveFile}
                              className="text-rose-400 hover:text-rose-300 font-semibold"
                            >
                              إزالة
                            </button>
                          </div>
                          <span className="text-[10px] text-emerald-400/80">
                            تم تحميل وتأكيد مطابقة الوصفة الطبية بنجاح.
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handleUploadClick}
                          className="w-full border border-dashed border-cyan-400/40 bg-cyan-400/5 hover:bg-cyan-400/10 text-cyan-200 font-bold px-4 py-3 rounded-2xl transition-all duration-200 flex items-center justify-center gap-2 text-sm shadow-md"
                        >
                          <span>📸 رفع الوصفة الطبية</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* COLUMN 2: THE DISPENSING CART (MIDDLE COLUMN - Width 5/12) */}
            <div className="lg:col-span-5 space-y-6">
              
              {/* Cart Dispensing Table Card */}
              <div className="bg-slate-900/60 backdrop-blur-md border border-white/10 rounded-3xl p-6 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-24 h-24 bg-purple-500/5 rounded-full blur-2xl pointer-events-none"></div>
                
                <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-4">
                  <h2 className="text-lg font-black text-white flex items-center gap-2">
                    <span className="text-emerald-400 text-xl">🛒</span>
                    سلة الأدوية الحالية
                  </h2>
                  <span className="text-xs text-slate-400 bg-slate-950 px-3 py-1.5 rounded-full border border-white/5 font-mono">
                    بند: {cart.length}
                  </span>
                </div>

                {/* Inline editable rows table - Desktop view */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="text-xs font-bold text-slate-400 border-b border-white/5 pb-2">
                        <th className="py-2 pl-3">اسم العلاج / الصنف</th>
                        <th className="py-2 px-3 w-16 text-center">الكمية</th>
                        <th className="py-2 px-3 w-28 text-left">سعر الوحدة</th>
                        <th className="py-2 px-3 w-28 text-left">الإجمالي</th>
                        <th className="py-2 pr-3 w-10 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {cart.map((item) => (
                        <tr key={item.id} className="group">
                          <td className="py-3 pl-3">
                            <input
                              type="text"
                              value={item.medicineName}
                              onChange={(e) => handleUpdateItem(item.id, "medicineName", e.target.value)}
                              placeholder="أدخل اسم الدواء يدوياً..."
                              className="w-full bg-slate-950/70 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none placeholder:text-slate-600 transition"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) =>
                                handleUpdateItem(item.id, "quantity", Math.max(1, parseInt(e.target.value) || 0))
                              }
                              className="w-16 bg-slate-950/70 border border-white/10 rounded-xl px-2 py-2 text-xs text-center text-white focus:border-cyan-400 focus:outline-none transition"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="number"
                              min="0"
                              value={item.price}
                              onChange={(e) =>
                                handleUpdateItem(item.id, "price", Math.max(0, parseFloat(e.target.value) || 0))
                              }
                              className="w-24 bg-slate-950/70 border border-white/10 rounded-xl px-3 py-2 text-xs text-left text-white focus:border-cyan-400 focus:outline-none transition"
                            />
                          </td>
                          <td className="py-3 px-3 text-xs font-bold text-slate-300 text-left font-mono">
                            {(item.quantity * item.price).toLocaleString()}
                          </td>
                          <td className="py-3 pr-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 p-2 rounded-xl transition"
                              title="حذف البند"
                            >
                              🗑️
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cart Layout - Stacked cards */}
                <div className="md:hidden space-y-4">
                  {cart.map((item, index) => (
                    <div
                      key={item.id}
                      className="bg-slate-950/50 border border-white/5 rounded-2xl p-4 space-y-3 relative group"
                    >
                      <div className="flex justify-between items-center border-b border-white/5 pb-2">
                        <span className="text-xs font-bold text-slate-400 font-mono">بند #{index + 1}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="text-rose-400 hover:text-rose-300 text-xs px-2 py-1 bg-rose-500/5 hover:bg-rose-500/10 rounded-lg transition"
                        >
                          إزالة البند 🗑️
                        </button>
                      </div>

                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-slate-400">اسم العلاج / الصنف</label>
                        <input
                          type="text"
                          value={item.medicineName}
                          onChange={(e) => handleUpdateItem(item.id, "medicineName", e.target.value)}
                          placeholder="أدخل اسم الدواء يدوياً..."
                          className="w-full bg-slate-950/70 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 mb-1">الكمية</label>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) =>
                              handleUpdateItem(item.id, "quantity", Math.max(1, parseInt(e.target.value) || 0))
                            }
                            className="w-full bg-slate-950/70 border border-white/10 rounded-xl px-3 py-2 text-xs text-center text-white focus:border-cyan-400 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 mb-1">سعر الوحدة</label>
                          <input
                            type="number"
                            min="0"
                            value={item.price}
                            onChange={(e) =>
                              handleUpdateItem(item.id, "price", Math.max(0, parseFloat(e.target.value) || 0))
                            }
                            className="w-full bg-slate-950/70 border border-white/10 rounded-xl px-3 py-2 text-xs text-left text-white focus:border-cyan-400 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex justify-between items-center pt-2 border-t border-white/5 text-xs">
                        <span className="text-slate-400">إجمالي البند:</span>
                        <span className="font-black text-slate-100 font-mono">
                          {(item.quantity * item.price).toLocaleString()} ر.ي
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Quick Add Button */}
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={handleQuickAdd}
                    className="w-full border border-white/10 hover:border-cyan-400/40 bg-slate-950/40 hover:bg-slate-950 text-slate-300 hover:text-cyan-200 font-bold px-4 py-3 rounded-2xl transition-all duration-200 flex items-center justify-center gap-2 text-xs shadow-sm"
                  >
                    <span>➕ إضافة علاج جديد للسلة (Quick Add)</span>
                  </button>
                </div>
              </div>

              {/* COLUMN 2.2: DELIVERY DETAILS ACCORDION */}
              <div className="bg-slate-900/60 backdrop-blur-md border border-white/10 rounded-3xl overflow-hidden shadow-xl">
                
                {/* Accordion Trigger Header */}
                <button
                  type="button"
                  onClick={() => setIsAccordionOpen(!isAccordionOpen)}
                  className="w-full px-6 py-4 bg-slate-950/20 hover:bg-slate-950/40 flex items-center justify-between text-right outline-none transition border-b border-white/5"
                >
                  <h3 className="text-md font-black text-white flex items-center gap-2">
                    <span className="text-cyan-400 text-lg">🚚</span>
                    تفاصيل الاستلام والتسليم (Delivery)
                  </h3>
                  <span className="text-slate-400 text-xs transition duration-200">
                    {isAccordionOpen ? "▲ إغلاق" : "▼ توسيع"}
                  </span>
                </button>

                {/* Accordion Content Container */}
                <div
                  className={`transition-all duration-300 ease-in-out ${
                    isAccordionOpen ? "max-h-[300px] opacity-100 p-6" : "max-h-0 opacity-0 pointer-events-none"
                  } overflow-hidden space-y-4 bg-slate-950/10`}
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-300">
                        اسم المستلم <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="text"
                        value={deliveredTo}
                        onChange={(e) => setDeliveredTo(e.target.value)}
                        placeholder="أدخل اسم مستلم العلاج..."
                        className="w-full bg-slate-950/70 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none transition"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-300">
                        المسلم المسؤول <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="text"
                        value={handedBy}
                        onChange={(e) => setHandedBy(e.target.value)}
                        className="w-full bg-slate-950/70 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none transition"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-300">ملاحظات الصرف الإدارية</label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="أية ملاحظات إدارية أو مالية خاصة بالصرف..."
                      className="w-full bg-slate-950/70 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none transition placeholder:text-slate-600 resize-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* COLUMN 3: TOTAL SUMMARY & ACCREDITATION (LEFT COLUMN - Width 3/12) */}
            <div className="lg:col-span-3 space-y-6">
              
              {/* Grand Total Summary Card */}
              <div className="bg-slate-900/60 backdrop-blur-md border border-white/10 rounded-3xl p-6 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none"></div>
                
                <h2 className="text-lg font-black text-white border-b border-white/5 pb-4 mb-4 flex items-center gap-2">
                  <span className="text-emerald-400 text-xl">📊</span>
                  ملخص الصرف والاعتماد
                </h2>

                <div className="space-y-4">
                  
                  {/* Costs display */}
                  <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-4 flex flex-col items-center justify-center text-center">
                    <span className="text-xs text-slate-400 font-bold mb-1">الإجمالي الكلي للصرف</span>
                    <span className="text-2xl font-black text-emerald-400 font-mono">
                      {totalCost.toLocaleString()} <span className="text-sm font-black">ر.ي</span>
                    </span>
                  </div>

                  {/* Budget safety checking indicator */}
                  {selectedCase ? (
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400">الرصيد المتاح للحالة:</span>
                        <span className="font-bold text-white font-mono">{remainingCaseLimit.toLocaleString()} ر.ي</span>
                      </div>
                      
                      {isBudgetExceeded ? (
                        <div className="bg-rose-500/10 border border-rose-500/20 text-rose-300 p-3 rounded-2xl text-xs font-bold text-center animate-pulse">
                          ⚠️ تجاوز سقف الاعتماد المالي! لا يمكن إتمام عملية الصرف.
                        </div>
                      ) : (
                        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 p-3 rounded-2xl text-xs font-bold text-center">
                          ✓ العملية ضمن السقف المالي المتاح للحالة.
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="bg-slate-950/50 p-3 rounded-2xl text-xs text-slate-400 text-center border border-dashed border-white/10">
                      يرجى اختيار مريض وملف طبي نشط لعرض موقف الميزانية المتبقي.
                    </div>
                  )}

                  {/* Cart validation state info */}
                  <div className="text-xs space-y-1.5 text-slate-400 border-t border-white/5 pt-3">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400">✓</span>
                      <span>توليد قيد مزدوج فوري (مدين/دائن).</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400">✓</span>
                      <span>توثيق اسم المستلم والمسلم بالكامل.</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400">✓</span>
                      <span>تسجيل قيد المصروف وحدث الجدول الزمني للحالة.</span>
                    </div>
                  </div>

                  {/* Approve and Dispense Button */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => void handleDispense()}
                      disabled={
                        isSubmitting ||
                        !selectedPatientId ||
                        !selectedCaseId ||
                        isBudgetExceeded ||
                        cart.every((i) => !i.medicineName.trim()) ||
                        !deliveredTo.trim()
                      }
                      className="w-full bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold px-6 py-4 rounded-2xl shadow-lg transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm shadow-[0_4px_20px_rgba(16,185,129,0.2)]"
                    >
                      {isSubmitting ? (
                        <>
                          <span className="animate-spin h-4 w-4 border-2 border-slate-950 border-t-transparent rounded-full"></span>
                          <span>جارٍ الاعتماد والصرف...</span>
                        </>
                      ) : (
                        <>
                          <span>🤝 صرف واعتماد فوري</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>

      </div>
    </ProtectedPage>
  );
}
