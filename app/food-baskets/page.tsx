"use client";

import { useMemo, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import ImageUploadField from "@/components/shared/image-upload-field";
import {
  useAccountingCategoriesData,
  useFoodBasketBeneficiariesData,
  useFoodBasketDistributionsData,
  useFoodBasketsData,
  useUsersData,
} from "@/hooks/use-system-data";
import { formatCurrency } from "@/lib/cases";
import type {
  FoodBasketBeneficiaryFormValues,
  FoodBasketDistributionFormValues,
  FoodBasketFormValues,
} from "@/types/food-basket";

const emptyBeneficiary: FoodBasketBeneficiaryFormValues = {
  name: "",
  phone: "",
  governorate: "",
  area: "",
  socialStatus: "",
  familySize: "",
  notes: "",
  profileImageUrl: "",
};

const emptyBasket: FoodBasketFormValues = {
  name: "",
  contents: "",
  quantity: "1",
  unitPrice: "",
  totalPrice: "",
  transportCost: "0",
  storageCost: "0",
  purchaseCost: "0",
  supportCost: "0",
  distributionCost: "0",
  notes: "",
  status: "جاهزة للتوزيع",
  accountingCategoryId: "",
};

const emptyDistribution: FoodBasketDistributionFormValues = {
  beneficiaryId: "",
  basketId: "",
  responsibleEmployeeId: "",
  quantity: "1",
  totalCost: "",
  transportCost: "0",
  storageCost: "0",
  purchaseCost: "0",
  supportCost: "0",
  distributionDate: new Date().toISOString().slice(0, 10),
  distributionStatus: "تم التوزيع",
  notes: "",
};

export default function FoodBasketsPage() {
  const toast = useToast();
  const { records: categories } = useAccountingCategoriesData();
  const { records: users } = useUsersData();
  const { records: beneficiaries, createRecord: createBeneficiary, isReady: beneficiariesReady } = useFoodBasketBeneficiariesData();
  const { records: baskets, createRecord: createBasket, isReady: basketsReady } = useFoodBasketsData();
  const { records: distributions, createRecord: createDistribution, isReady: distributionsReady } = useFoodBasketDistributionsData();

  const [beneficiaryForm, setBeneficiaryForm] = useState(emptyBeneficiary);
  const [basketForm, setBasketForm] = useState(emptyBasket);
  const [distributionForm, setDistributionForm] = useState(emptyDistribution);
  const [search, setSearch] = useState("");

  const isReady = beneficiariesReady && basketsReady && distributionsReady;

  const filteredDistributions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return distributions;
    return distributions.filter((item) =>
      `${item.beneficiaryName ?? ""} ${item.basketName ?? ""} ${item.responsibleEmployeeName ?? ""}`
        .toLowerCase()
        .includes(query),
    );
  }, [distributions, search]);

  const totals = {
    baskets: baskets.length,
    beneficiaries: beneficiaries.length,
    distributed: distributions.reduce((sum, item) => sum + item.totalCost, 0),
  };

  const saveBeneficiary = async () => {
    if (!beneficiaryForm.name.trim() || !beneficiaryForm.governorate.trim()) {
      toast.error("بيانات المستفيد ناقصة", "أدخل الاسم والمحافظة على الأقل.");
      return;
    }
    try {
      await createBeneficiary({
        ...beneficiaryForm,
        familySize: Number(beneficiaryForm.familySize || 0),
        createdAt: new Date().toISOString(),
      });
      setBeneficiaryForm(emptyBeneficiary);
      toast.success("تمت إضافة المستفيد", "تم حفظ ملف المستفيد في السلات الغذائية.");
    } catch (error) {
      toast.error("تعذر حفظ المستفيد", error instanceof Error ? error.message : "حدث خطأ أثناء الحفظ.");
    }
  };

  const saveBasket = async () => {
    if (!basketForm.name.trim() || !basketForm.unitPrice) {
      toast.error("بيانات السلة ناقصة", "أدخل اسم السلة وسعرها الفردي قبل الحفظ.");
      return;
    }
    try {
      await createBasket({
        ...basketForm,
        quantity: Number(basketForm.quantity || 1),
        unitPrice: Number(basketForm.unitPrice || 0),
        totalPrice: Number(basketForm.totalPrice || 0),
        transportCost: Number(basketForm.transportCost || 0),
        storageCost: Number(basketForm.storageCost || 0),
        purchaseCost: Number(basketForm.purchaseCost || 0),
        supportCost: Number(basketForm.supportCost || 0),
        distributionCost: Number(basketForm.distributionCost || 0),
        accountingCategoryId: basketForm.accountingCategoryId ? Number(basketForm.accountingCategoryId) : null,
        createdAt: new Date().toISOString(),
      });
      setBasketForm(emptyBasket);
      toast.success("تمت إضافة السلة", "تم حفظ السلة الغذائية وربطها بالبند المحاسبي.");
    } catch (error) {
      toast.error("تعذر حفظ السلة", error instanceof Error ? error.message : "حدث خطأ أثناء الحفظ.");
    }
  };

  const saveDistribution = async () => {
    if (!distributionForm.beneficiaryId || !distributionForm.basketId) {
      toast.error("بيانات التوزيع ناقصة", "اختر المستفيد والسلة قبل الحفظ.");
      return;
    }
    try {
      await createDistribution({
        ...distributionForm,
        beneficiaryId: Number(distributionForm.beneficiaryId),
        basketId: Number(distributionForm.basketId),
        responsibleEmployeeId: distributionForm.responsibleEmployeeId
          ? Number(distributionForm.responsibleEmployeeId)
          : null,
        quantity: Number(distributionForm.quantity || 1),
        totalCost: Number(distributionForm.totalCost || 0),
        transportCost: Number(distributionForm.transportCost || 0),
        storageCost: Number(distributionForm.storageCost || 0),
        purchaseCost: Number(distributionForm.purchaseCost || 0),
        supportCost: Number(distributionForm.supportCost || 0),
        createdAt: new Date().toISOString(),
      });
      setDistributionForm(emptyDistribution);
      toast.success("تم التوزيع", "تم تسجيل عملية توزيع السلة بنجاح.");
    } catch (error) {
      toast.error("تعذر حفظ التوزيع", error instanceof Error ? error.message : "حدث خطأ أثناء الحفظ.");
    }
  };

  return (
    <ProtectedPage section="foodBaskets">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6">
          <p className="text-sm font-bold text-[var(--accent-strong)]">السلات الغذائية</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">إدارة المستفيدين والسلات والتوزيع مع ربط محاسبي واضح</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            سجّل المستفيد، أنشئ السلة الغذائية، ثم نفّذ التوزيع مع تكلفة واضحة لبند الغذاء والنقل والتخزين والشراء والدعم.
          </p>
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          <StatCard title="عدد المستفيدين" value={totals.beneficiaries.toString()} />
          <StatCard title="عدد السلات" value={totals.baskets.toString()} />
          <StatCard title="إجمالي التوزيع" value={formatCurrency(totals.distributed)} />
        </div>

        {!isReady ? <LoadingBlock label="جارٍ تحميل بيانات السلات الغذائية..." /> : null}

        <div className="grid gap-6 xl:grid-cols-3">
          <section className="glass-panel p-6">
            <h2 className="text-xl font-black">إضافة مستفيد</h2>
            <div className="mt-4 space-y-4">
              <ImageUploadField
                label="صورة أو مرفق"
                value={beneficiaryForm.profileImageUrl}
                onChange={(value) => setBeneficiaryForm((c) => ({ ...c, profileImageUrl: value }))}
              />
              <input value={beneficiaryForm.name} onChange={(e) => setBeneficiaryForm((c) => ({ ...c, name: e.target.value }))} className={fieldClass} placeholder="اسم المستفيد" />
              <input value={beneficiaryForm.phone} onChange={(e) => setBeneficiaryForm((c) => ({ ...c, phone: e.target.value }))} className={fieldClass} placeholder="رقم الجوال" />
              <input value={beneficiaryForm.governorate} onChange={(e) => setBeneficiaryForm((c) => ({ ...c, governorate: e.target.value }))} className={fieldClass} placeholder="المحافظة" />
              <input value={beneficiaryForm.area} onChange={(e) => setBeneficiaryForm((c) => ({ ...c, area: e.target.value }))} className={fieldClass} placeholder="المنطقة" />
              <input value={beneficiaryForm.socialStatus} onChange={(e) => setBeneficiaryForm((c) => ({ ...c, socialStatus: e.target.value }))} className={fieldClass} placeholder="الحالة الاجتماعية" />
              <input type="number" value={beneficiaryForm.familySize} onChange={(e) => setBeneficiaryForm((c) => ({ ...c, familySize: e.target.value }))} className={fieldClass} placeholder="عدد أفراد الأسرة" />
              <textarea value={beneficiaryForm.notes} onChange={(e) => setBeneficiaryForm((c) => ({ ...c, notes: e.target.value }))} className={`${fieldClass} min-h-24`} placeholder="ملاحظات" />
              <button type="button" onClick={saveBeneficiary} className="accent-button w-full rounded-2xl px-5 py-3 font-black">حفظ المستفيد</button>
            </div>
          </section>

          <section className="glass-panel p-6">
            <h2 className="text-xl font-black">إضافة سلة غذائية</h2>
            <div className="mt-4 space-y-4">
              <input value={basketForm.name} onChange={(e) => setBasketForm((c) => ({ ...c, name: e.target.value }))} className={fieldClass} placeholder="اسم السلة" />
              <textarea value={basketForm.contents} onChange={(e) => setBasketForm((c) => ({ ...c, contents: e.target.value }))} className={`${fieldClass} min-h-24`} placeholder="محتويات السلة" />
              <input type="number" value={basketForm.quantity} onChange={(e) => setBasketForm((c) => ({ ...c, quantity: e.target.value }))} className={fieldClass} placeholder="الكمية" />
              <input type="number" value={basketForm.unitPrice} onChange={(e) => setBasketForm((c) => ({ ...c, unitPrice: e.target.value, totalPrice: String(Number(e.target.value || 0) * Number(c.quantity || 1)) }))} className={fieldClass} placeholder="السعر الفردي" />
              <input type="number" value={basketForm.totalPrice} onChange={(e) => setBasketForm((c) => ({ ...c, totalPrice: e.target.value }))} className={fieldClass} placeholder="الإجمالي" />
              <input type="number" value={basketForm.transportCost} onChange={(e) => setBasketForm((c) => ({ ...c, transportCost: e.target.value }))} className={fieldClass} placeholder="بند نقل" />
              <input type="number" value={basketForm.storageCost} onChange={(e) => setBasketForm((c) => ({ ...c, storageCost: e.target.value }))} className={fieldClass} placeholder="بند تخزين" />
              <input type="number" value={basketForm.purchaseCost} onChange={(e) => setBasketForm((c) => ({ ...c, purchaseCost: e.target.value }))} className={fieldClass} placeholder="بند شراء" />
              <input type="number" value={basketForm.supportCost} onChange={(e) => setBasketForm((c) => ({ ...c, supportCost: e.target.value }))} className={fieldClass} placeholder="بند دعم" />
              <input type="number" value={basketForm.distributionCost} onChange={(e) => setBasketForm((c) => ({ ...c, distributionCost: e.target.value }))} className={fieldClass} placeholder="بند توزيع" />
              <select value={basketForm.accountingCategoryId} onChange={(e) => setBasketForm((c) => ({ ...c, accountingCategoryId: e.target.value }))} className={fieldClass}>
                <option value="">اختر البند المحاسبي</option>
                {categories.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
              <button type="button" onClick={saveBasket} className="accent-button w-full rounded-2xl px-5 py-3 font-black">حفظ السلة</button>
            </div>
          </section>

          <section className="glass-panel p-6">
            <h2 className="text-xl font-black">تسجيل توزيع</h2>
            <div className="mt-4 space-y-4">
              <select value={distributionForm.beneficiaryId} onChange={(e) => setDistributionForm((c) => ({ ...c, beneficiaryId: e.target.value }))} className={fieldClass}>
                <option value="">اختر المستفيد</option>
                {beneficiaries.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
              <select value={distributionForm.basketId} onChange={(e) => setDistributionForm((c) => ({ ...c, basketId: e.target.value }))} className={fieldClass}>
                <option value="">اختر السلة</option>
                {baskets.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
              <select value={distributionForm.responsibleEmployeeId} onChange={(e) => setDistributionForm((c) => ({ ...c, responsibleEmployeeId: e.target.value }))} className={fieldClass}>
                <option value="">الموظف المسؤول</option>
                {users.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
              <input type="number" value={distributionForm.quantity} onChange={(e) => setDistributionForm((c) => ({ ...c, quantity: e.target.value }))} className={fieldClass} placeholder="الكمية الموزعة" />
              <input type="number" value={distributionForm.totalCost} onChange={(e) => setDistributionForm((c) => ({ ...c, totalCost: e.target.value }))} className={fieldClass} placeholder="إجمالي التكلفة" />
              <input type="date" value={distributionForm.distributionDate} onChange={(e) => setDistributionForm((c) => ({ ...c, distributionDate: e.target.value }))} className={fieldClass} />
              <input value={distributionForm.distributionStatus} onChange={(e) => setDistributionForm((c) => ({ ...c, distributionStatus: e.target.value }))} className={fieldClass} placeholder="حالة التوزيع" />
              <textarea value={distributionForm.notes} onChange={(e) => setDistributionForm((c) => ({ ...c, notes: e.target.value }))} className={`${fieldClass} min-h-24`} placeholder="ملاحظات" />
              <button type="button" onClick={saveDistribution} className="accent-button w-full rounded-2xl px-5 py-3 font-black">حفظ التوزيع</button>
            </div>
          </section>
        </div>

        <section className="glass-panel p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-2xl font-black">جدول التوزيع</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">يعرض التوزيع حسب المستفيد والسلة والموظف المسؤول مع التكلفة الإجمالية.</p>
            </div>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث بالمستفيد أو السلة أو الموظف" className={`${fieldClass} lg:max-w-sm`} />
          </div>

          {filteredDistributions.length === 0 ? (
            <div className="mt-6">
              <EmptyState title="لا توجد توزيعات" description="ابدأ بإضافة عملية توزيع جديدة أو غيّر البحث." />
            </div>
          ) : (
            <div className="table-shell mt-6">
              <table className="w-full min-w-[1180px] text-right">
                <thead>
                  <tr>
                    {["المستفيد", "السلة", "الموظف المسؤول", "الكمية", "التكلفة", "التاريخ", "الحالة"].map((head) => (
                      <th key={head} className="border-b border-[var(--border-color)] px-4 py-4 text-sm font-bold text-[var(--muted)]">{head}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredDistributions.map((item) => (
                    <tr key={item.id}>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 font-bold">{item.beneficiaryName}</td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">{item.basketName}</td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">{item.responsibleEmployeeName || "غير محدد"}</td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">{item.quantity}</td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(item.totalCost)}</td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">{new Date(item.distributionDate).toLocaleDateString("ar-YE")}</td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">{item.distributionStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </ProtectedPage>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="glass-panel p-5">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2 className="mt-3 text-3xl font-black">{value}</h2>
    </div>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
