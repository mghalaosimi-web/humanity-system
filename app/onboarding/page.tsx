"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/feedback/toast-provider";
import { getStoredUser, setStoredUser } from "@/lib/auth";
import {
  sendVerificationCode,
  updateUser,
  verifyVerificationCode,
} from "@/lib/api-client";
import { useCurrentUser } from "@/providers/current-user-provider";

export default function OnboardingPage() {
  const router = useRouter();
  const toast = useToast();
  const { user, hasResolved, isLoading } = useCurrentUser();
  const [phone, setPhone] = useState<string | null>(null);
  const [branch, setBranch] = useState<string | null>(null);
  const [department, setDepartment] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (hasResolved && !getStoredUser()) {
      router.replace("/login");
    }
  }, [hasResolved, router]);

  useEffect(() => {
    if (
      user &&
      (user.accountStatus === "بانتظار موافقة مدير النظام" ||
        user.accountStatus === "مرفوض" ||
        user.accountStatus === "موقوف")
    ) {
      router.replace("/account-status");
    }
  }, [router, user]);

  useEffect(() => {
    if (
      user &&
      user.accountStatus === "نشط" &&
      user.phoneVerified &&
      user.firstLoginCompleted &&
      !user.mustChangePassword
    ) {
      router.replace("/");
    }
  }, [router, user]);

  if (isLoading || !hasResolved || !user) {
    return null;
  }

  const completeProfile = async () => {
    setIsSubmitting(true);
    try {
      await updateUser(user.id, {
        name: user.name,
        phone: phone ?? user.phone ?? "",
        branch: branch ?? user.branch ?? "",
        department: department ?? user.department ?? "",
        role: user.role,
        accountStatus: user.phoneVerified
          ? "بانتظار موافقة مدير النظام"
          : "بانتظار التحقق",
        firstLoginCompleted: true,
        mustChangePassword: false,
        phoneVerified: user.phoneVerified,
        password: password || undefined,
      });

      setStoredUser({
        ...user,
        phone: phone ?? user.phone ?? "",
        branch: branch ?? user.branch ?? "",
        department: department ?? user.department ?? "",
        accountStatus: user.phoneVerified
          ? "بانتظار موافقة مدير النظام"
          : "بانتظار التحقق",
        firstLoginCompleted: true,
        mustChangePassword: false,
      });

      toast.success(
        "تم استكمال البيانات",
        "أكمل الآن التحقق من الجوال إن لم يكن مفعلًا.",
      );
    } catch (error) {
      toast.error(
        "تعذر استكمال البيانات",
        error instanceof Error ? error.message : "حدث خطأ أثناء حفظ البيانات.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestCode = async () => {
    try {
      const response = await sendVerificationCode(user.id);
      setDevCode(response.devCode ?? "");
      toast.success(
        "تم إرسال رمز التحقق",
        response.devCode ? `رمز التجربة: ${response.devCode}` : "تحقق من جوالك.",
      );
    } catch (error) {
      toast.error(
        "تعذر إرسال الرمز",
        error instanceof Error ? error.message : "حدث خطأ أثناء إرسال الرمز.",
      );
    }
  };

  const verifyCode = async () => {
    try {
      const session = await verifyVerificationCode(user.id, code);
      setStoredUser(session);
      toast.success(
        "تم التحقق من الجوال",
        "الحساب الآن بانتظار اعتماد مدير النظام.",
      );
    } catch (error) {
      toast.error(
        "رمز غير صحيح",
        error instanceof Error ? error.message : "تعذر التحقق من الرمز.",
      );
    }
  };

  return (
    <div className="page-shell space-y-8">
      <section className="hero-panel rounded-[2rem] p-6">
        <p className="text-sm font-bold text-[var(--accent)]">التفعيل الأولي</p>
        <h1 className="mt-2 text-3xl font-black">تهيئة حساب الموظف واعتماده</h1>
        <p className="mt-3 max-w-4xl leading-8 text-[var(--text-muted)]">
          قبل الدخول الكامل إلى النظام، يجب استكمال بيانات الموظف والتحقق من الجوال ثم
          انتظار اعتماد مدير النظام إذا لزم.
        </p>
      </section>

      <section className="glass-panel rounded-[2rem] p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="الاسم الكامل">
            <input value={user.name} disabled className="field-control opacity-80" />
          </Field>
          <Field label="الرقم الوظيفي">
            <input value={user.employeeNumber} disabled className="field-control opacity-80" />
          </Field>
          <Field label="رقم الجوال">
            <input
              value={phone ?? user.phone ?? ""}
              onChange={(event) => setPhone(event.target.value)}
              className="field-control"
            />
          </Field>
          <Field label="الفرع / المحافظة">
            <input
              value={branch ?? user.branch ?? ""}
              onChange={(event) => setBranch(event.target.value)}
              className="field-control"
            />
          </Field>
          <Field label="القسم">
            <input
              value={department ?? user.department ?? ""}
              onChange={(event) => setDepartment(event.target.value)}
              className="field-control"
            />
          </Field>
          <Field label="تغيير كلمة المرور">
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="مطلوبة عند أول دخول"
              className="field-control"
            />
          </Field>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void completeProfile()}
            disabled={isSubmitting}
            className="accent-button rounded-2xl px-5 py-3 font-black disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "جار الحفظ..." : "استكمال البيانات"}
          </button>
          <button
            type="button"
            onClick={() => void requestCode()}
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 font-black"
          >
            إعادة إرسال رمز التحقق
          </button>
        </div>
        {devCode ? (
          <p className="mt-3 text-sm font-bold text-amber-300">رمز التجربة الحالي: {devCode}</p>
        ) : null}
      </section>

      <section className="glass-panel rounded-[2rem] p-6">
        <h2 className="text-2xl font-black">التحقق من الجوال والموافقة</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-[1fr_auto]">
          <Field label="رمز التحقق">
            <input value={code} onChange={(event) => setCode(event.target.value)} className="field-control" />
          </Field>
          <button
            type="button"
            onClick={() => void verifyCode()}
            className="accent-button self-end rounded-2xl px-5 py-3 font-black"
          >
            تحقق من الرمز
          </button>
        </div>

        <div className="mt-6 rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-sm leading-7">
          <p>
            حالة الحساب الحالية: <span className="font-black">{user.accountStatus}</span>
          </p>
          <p>
            توثيق الجوال:{" "}
            <span className="font-black">{user.phoneVerified ? "موثق" : "غير موثق"}</span>
          </p>
          <p>
            استكمال البيانات:{" "}
            <span className="font-black">
              {user.firstLoginCompleted ? "مكتمل" : "غير مكتمل"}
            </span>
          </p>
          <p>
            بعد اكتمال التحقق سيحتاج الحساب لاعتماد مدير النظام إذا لم يكن نشطًا بعد.
          </p>
        </div>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-bold">{label}</label>
      {children}
    </div>
  );
}
