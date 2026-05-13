"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import MgBrand from "@/components/branding/mg-brand";
import { useToast } from "@/components/feedback/toast-provider";
import { addAuditEntry } from "@/lib/audit";
import { clearStoredUser, getStoredUser, setStoredUser } from "@/lib/auth";
import { fetchCurrentSession, loginWithCredentials } from "@/lib/api-client";

function resolveNextRoute(session: {
  accountStatus: string;
  phoneVerified: boolean;
  firstLoginCompleted: boolean;
  mustChangePassword: boolean;
}) {
  if (session.mustChangePassword) return "/change-password";
  if (session.accountStatus !== "نشط" || !session.phoneVerified || !session.firstLoginCompleted) return "/onboarding";
  return "/";
}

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
      if (!storedUser) return;

      try {
        const session = await fetchCurrentSession();
        setStoredUser(session);
        router.replace(resolveNextRoute(session));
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

      const nextRoute = resolveNextRoute(session);
      toast.success(
        "تم تسجيل الدخول",
        nextRoute === "/" ? `مرحبًا ${session.name}، تم التحقق من الجلسة بنجاح.` : `مرحبًا ${session.name}، أكمل التفعيل.`,
      );
      router.push(nextRoute);
      setIsSubmitting(false);
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : "بيانات الدخول غير صحيحة.";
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
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center bg-[#020617] p-4 pb-safe overflow-hidden">
      {/* Background Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[30vh] w-[30vh] rounded-full bg-[var(--accent)] opacity-20 blur-[80px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-full h-[50vh] bg-gradient-to-t from-[var(--surface-1)] to-transparent pointer-events-none" />

      <div className="relative z-10 w-full max-w-[340px] md:max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <MgBrand subtitle="الإنسانية تجمعنا" />
          <p className="mt-3 text-[11px] font-black uppercase tracking-[0.2em] text-[var(--text-muted)]">
            M.GH.AL ERP System
          </p>
        </div>

        <div className="rounded-[1.75rem] border border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-2)_96%,transparent)] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.5)] backdrop-blur-3xl">
          <h2 className="mb-6 text-center text-xl font-black text-[var(--text-primary)]">
            تسجيل الدخول
          </h2>

          <form className="space-y-4" onSubmit={handleLogin}>
            <div>
              <input
                id="username"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  if (errorMessage) setErrorMessage("");
                }}
                placeholder="اسم المستخدم"
                className="field-control h-12 w-full rounded-xl bg-[var(--surface-1)] px-4 text-center text-sm font-bold shadow-inner"
                dir="ltr"
              />
            </div>

            <div>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (errorMessage) setErrorMessage("");
                }}
                placeholder="كلمة المرور"
                className="field-control h-12 w-full rounded-xl bg-[var(--surface-1)] px-4 text-center text-sm font-bold shadow-inner tracking-widest"
                dir="ltr"
              />
            </div>

            {errorMessage ? (
              <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-center text-xs font-bold text-rose-300">
                {errorMessage}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 w-full rounded-xl bg-gradient-to-l from-[var(--accent)] to-[var(--accent-strong)] px-4 py-3 text-sm font-black text-[#020617] shadow-[0_8px_20px_var(--accent-ring)] transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "جاري التحقق..." : "دخول مباشر"}
            </button>
          </form>
        </div>
        
        <p className="mt-8 text-center text-[10px] text-[var(--text-muted)] opacity-70">
          تطبيق الهاتف الداخلي © {new Date().getFullYear()} M.GH.AL
        </p>
      </div>
    </div>
  );
}
