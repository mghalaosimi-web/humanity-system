"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import MgBrand from "@/components/branding/mg-brand";
import { useToast } from "@/components/feedback/toast-provider";
import { addAuditEntry } from "@/lib/audit";
import { clearStoredUser, getStoredUser, setStoredUser } from "@/lib/auth";
import { fetchCurrentSession, loginWithCredentials } from "@/lib/api-client";

export default function LoginPage() {
  const toast = useToast();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    void (async () => {
      const storedUser = getStoredUser();
      if (!storedUser) {
        return;
      }

      try {
        const session = await fetchCurrentSession();
        setStoredUser(session);
        const needsOnboarding =
          session.accountStatus !== "نشط" ||
          !session.phoneVerified ||
          !session.firstLoginCompleted ||
          session.mustChangePassword;

        router.replace(needsOnboarding ? "/onboarding" : "/");
      } catch {
        clearStoredUser();
      }
    })();
  }, [router]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const session = await loginWithCredentials(username, password);
      setStoredUser(session);
      addAuditEntry({
        action: "دخول",
        module: "تسجيل الدخول",
        actor: session,
        details: "تسجيل دخول ناجح باستخدام جلسة محلية آمنة.",
      });
      const needsOnboarding =
        session.accountStatus !== "نشط" ||
        !session.phoneVerified ||
        !session.firstLoginCompleted ||
        session.mustChangePassword;

      toast.success(
        "تم تسجيل الدخول",
        needsOnboarding
          ? `مرحبًا ${session.name}، أكمل التفعيل الأولي قبل الدخول الكامل للنظام.`
          : `مرحبًا ${session.name}، تم التحقق من الجلسة بنجاح.`,
      );
      router.push(needsOnboarding ? "/onboarding" : "/");
      setIsSubmitting(false);
      return;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "بيانات الدخول غير صحيحة. تحقق من اسم المستخدم وكلمة المرور.";
      addAuditEntry({
        action: "رفض وصول",
        module: "تسجيل الدخول",
        actor: null,
        entityName: username.trim(),
        details: "محاولة تسجيل دخول فاشلة.",
      });
      setErrorMessage(message);
      toast.error("فشل تسجيل الدخول", message);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-7xl items-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid w-full gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-[2rem] border border-emerald-500/10 bg-[linear-gradient(145deg,rgba(15,23,42,0.98),rgba(6,10,20,0.96))] p-8 shadow-2xl shadow-slate-950/40">
          <MgBrand subtitle="هوية تقنية فاخرة للنظام الإداري الإنساني" />
          <div className="inline-flex rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-300">
            بوابة النظام
          </div>
          <h1 className="mt-6 text-4xl font-black leading-tight text-white">
            نظام المؤسسة الإنسانية
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-8 text-slate-300">
            منصة داخلية لإدارة الحالات المرضية والإنسانية، متابعة السجناء الخارجين
            للعلاج، ضبط الاعتمادات المالية، وتوثيق الصيدلية والتقارير التشغيلية.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <InfoCard title="مالك النظام" value="عثمان العصيمي" />
            <InfoCard title="مدير النظام" value="محمد غالب العصيمي" />
            <InfoCard title="الواجهة" value="عربية RTL داكنة" />
          </div>

          <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="text-lg font-bold text-white">حسابات تشغيل محلية</h2>
            <div className="mt-4 space-y-3 text-sm text-slate-300">
              <p><span className="font-semibold text-white">مالك النظام:</span> `othman`</p>
              <p><span className="font-semibold text-white">مدير النظام:</span> `mohammed`</p>
              <p><span className="font-semibold text-white">نائب المدير:</span> `deputy`</p>
              <p><span className="font-semibold text-white">محاسب:</span> `accountant`</p>
              <p><span className="font-semibold text-white">صيدلي:</span> `pharmacy`</p>
              <p><span className="font-semibold text-white">إداري:</span> `admin`</p>
              <p className="text-amber-200">
                لا يتم عرض كلمات المرور داخل الواجهة. كلمات المرور مخزنة كـ hash محليًا.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-[2rem] border border-white/10 bg-slate-950/80 p-8 shadow-2xl shadow-slate-950/50">
          <h2 className="text-2xl font-bold text-white">تسجيل الدخول</h2>
          <p className="mt-2 text-sm leading-7 text-slate-400">
            أدخل بيانات المستخدم المحلية للوصول إلى الصفحات حسب الصلاحيات الممنوحة.
          </p>

          <form className="mt-8 space-y-5" onSubmit={handleLogin}>
            <FieldLabel htmlFor="username" label="اسم المستخدم" />
            <input
              id="username"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                if (errorMessage) {
                  setErrorMessage("");
                }
              }}
              placeholder="مثال: othman"
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400/50 focus:bg-white/8"
            />

            <FieldLabel htmlFor="password" label="كلمة المرور" />
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (errorMessage) {
                  setErrorMessage("");
                }
              }}
              placeholder="******"
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400/50 focus:bg-white/8"
            />

            {errorMessage ? (
              <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {errorMessage}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-2xl bg-emerald-400 px-5 py-3 font-bold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "جاري التحقق..." : "دخول إلى النظام"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

function InfoCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <p className="text-sm text-slate-400">{title}</p>
      <p className="mt-2 font-semibold text-white">{value}</p>
    </div>
  );
}

function FieldLabel({
  htmlFor,
  label,
}: {
  htmlFor: string;
  label: string;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-sm font-semibold text-slate-200">
      {label}
    </label>
  );
}
