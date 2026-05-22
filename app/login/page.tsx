"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import MgBrand from "@/components/branding/mg-brand";
import { useToast } from "@/components/feedback/toast-provider";
import { addAuditEntry } from "@/lib/audit";
import { clearStoredUser, getStoredUser, setStoredUser } from "@/lib/auth";
import { fetchCurrentSession, loginWithCredentials } from "@/lib/api-client";

const TEXT = {
  active: "نشط",
  humanTitle: "الإنسانية تجمعنا",
  subtitle: "منصة تشغيل إنسانية وطبية بهوية داكنة مضغوطة وتجربة أقرب للتطبيقات الأصلية.",
  loginHeading: "تسجيل الدخول",
  usernamePlaceholder: "البريد أو رقم الهاتف",
  passwordPlaceholder: "كلمة المرور",
  checking: "جاري التحقق...",
  directLogin: "دخول مباشر",
  biometric: "بصمة سريعة",
  invalidLogin: "بيانات الدخول غير صحيحة.",
  loginDone: "تم تسجيل الدخول",
  loginFailed: "فشل تسجيل الدخول",
  welcomeBack: "مرحبًا",
  verifySession: "تم التحقق من الجلسة بنجاح.",
  continueSetup: "أكمل التهيئة أولًا.",
  loginAction: "دخول",
  loginModule: "تسجيل الدخول",
  loginDetails: "تسجيل دخول ناجح باستخدام جلسة محلية آمنة.",
  deniedAction: "رفض وصول",
  deniedDetails: "محاولة تسجيل دخول فاشلة.",
  footer: "M.GH.AL ERP",
} as const;

const SAVED_USERNAME_KEY = "mghal_saved_username";

function resolveNextRoute(session: {
  accountStatus: string;
  phoneVerified: boolean;
  firstLoginCompleted: boolean;
  mustChangePassword: boolean;
}) {
  if (session.mustChangePassword) return "/change-password";
  if (session.accountStatus !== TEXT.active || !session.phoneVerified || !session.firstLoginCompleted) return "/onboarding";
  return "/";
}

export default function LoginPage() {
  const toast = useToast();
  const router = useRouter();
  const usernameInputRef = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasSavedUsername, setHasSavedUsername] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedUsername = window.localStorage.getItem(SAVED_USERNAME_KEY)?.trim() || "";
      if (savedUsername) {
        setUsername(savedUsername);
        setHasSavedUsername(true);
      }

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
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [router]);

  const clearSavedIdentity = () => {
    window.localStorage.removeItem(SAVED_USERNAME_KEY);
    setHasSavedUsername(false);
    setUsername("");
    setPassword("");
    setErrorMessage("");
    usernameInputRef.current?.focus();
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const session = await loginWithCredentials(username, password);
      window.localStorage.setItem(SAVED_USERNAME_KEY, username.trim());
      setHasSavedUsername(true);
      setStoredUser(session);
      addAuditEntry({
        action: TEXT.loginAction,
        module: TEXT.loginModule,
        actor: session,
        details: TEXT.loginDetails,
      });

      const nextRoute = resolveNextRoute(session);
      toast.success(TEXT.loginDone, `${TEXT.welcomeBack} ${session.name}، ${nextRoute === "/" ? TEXT.verifySession : TEXT.continueSetup}`);
      router.push(nextRoute);
      setIsSubmitting(false);
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : TEXT.invalidLogin;
      addAuditEntry({
        action: TEXT.deniedAction,
        module: TEXT.loginModule,
        actor: null,
        entityName: username.trim(),
        details: TEXT.deniedDetails,
      });
      setErrorMessage(message);
      toast.error(TEXT.loginFailed, message);
      setIsSubmitting(false);
    }
  };

  const handlePasskeyLogin = async () => {
    if (isSubmitting) return;

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      const message = "يرجى إدخال اسم المستخدم أولاً.";
      setErrorMessage(message);
      toast.error(TEXT.loginFailed, message);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      if (!window.PublicKeyCredential) {
        throw new Error("المتصفح الحالي لا يدعم تسجيل الدخول بالبصمة / Passkeys.");
      }

      const beginResp = await fetch("/api/webauthn/login/begin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: trimmedUsername }),
      });

      if (!beginResp.ok) {
        const payload = await beginResp.json().catch(() => ({}));
        throw new Error(payload.error || "فشل بدء التحقق بالبصمة.");
      }

      const options = await beginResp.json();

      const { startAuthentication } = await import("@simplewebauthn/browser");
      const assertion = await startAuthentication(options);

      const finishResp = await fetch("/api/webauthn/login/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: trimmedUsername, assertion }),
      });

      if (!finishResp.ok) {
        const payload = await finishResp.json().catch(() => ({}));
        throw new Error(payload.error || "فشل إكمال التحقق بالبصمة.");
      }

      const session = await finishResp.json();
      window.localStorage.setItem(SAVED_USERNAME_KEY, trimmedUsername);
      setHasSavedUsername(true);
      setStoredUser(session);

      addAuditEntry({
        action: TEXT.loginAction,
        module: TEXT.loginModule,
        actor: session,
        details: "تسجيل دخول ناجح بالبصمة / مفتاح المرور.",
      });

      const nextRoute = resolveNextRoute(session);
      toast.success(TEXT.loginDone, `${TEXT.welcomeBack} ${session.name}، ${nextRoute === "/" ? TEXT.verifySession : TEXT.continueSetup}`);
      router.push(nextRoute);
    } catch (error) {
      const message = error instanceof Error ? error.message : "فشل تسجيل الدخول بالبصمة.";
      addAuditEntry({
        action: TEXT.deniedAction,
        module: TEXT.loginModule,
        actor: null,
        entityName: trimmedUsername,
        details: `محاولة دخول فاشلة بالبصمة: ${message}`,
      });
      setErrorMessage(message);
      toast.error(TEXT.loginFailed, message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#06111F] px-4 py-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(79,216,255,0.18),transparent_22%),radial-gradient(circle_at_bottom_left,rgba(244,201,108,0.08),transparent_26%),linear-gradient(180deg,#06111F_0%,#081320_48%,#09192B_100%)]" />
      <div className="pointer-events-none absolute left-1/2 top-[18%] h-56 w-56 -translate-x-1/2 rounded-full bg-cyan-400/10 blur-[100px]" />

      <div className="relative z-10 w-full max-w-[23rem]">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 inline-flex rounded-[1.6rem] border border-white/10 bg-white/[0.03] p-3 shadow-[0_20px_50px_rgba(0,0,0,0.24)] backdrop-blur-2xl">
            <MgBrand subtitle={TEXT.humanTitle} />
          </div>
          <h1 className="text-[1.45rem] font-black text-[var(--text-primary)]">{TEXT.humanTitle}</h1>
          <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">{TEXT.subtitle}</p>
        </div>

        <div className="rounded-[1.9rem] border border-white/10 bg-[linear-gradient(180deg,rgba(10,21,37,0.95),rgba(7,16,28,0.98))] p-5 shadow-[0_26px_70px_rgba(0,0,0,0.42)] backdrop-blur-3xl">
          <div className="mb-5 text-center">
            <p className="text-[10px] font-black uppercase tracking-[0.26em] text-[#F6D58A]">M.GH.AL ERP</p>
            <h2 className="mt-2 text-lg font-black text-[var(--text-primary)]">{TEXT.loginHeading}</h2>
          </div>

          <form className="space-y-3.5" onSubmit={handleLogin}>
            <div className="space-y-2">
              <input
                id="username"
                ref={usernameInputRef}
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  if (errorMessage) setErrorMessage("");
                }}
                placeholder={TEXT.usernamePlaceholder}
                className="field-control h-12 rounded-[1rem] bg-white/[0.02] px-4 text-sm font-bold shadow-inner"
                dir="rtl"
                autoComplete="username"
              />

              {hasSavedUsername ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">
                    سيتم استخدام الحساب المحفوظ لهذا الجهاز.
                  </span>
                  <button
                    type="button"
                    onClick={clearSavedIdentity}
                    className="text-[11px] font-black text-[#F6D58A] transition hover:text-white"
                  >
                    الدخول بحساب آخر
                  </button>
                </div>
              ) : null}
            </div>

            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (errorMessage) setErrorMessage("");
              }}
              placeholder={TEXT.passwordPlaceholder}
              className="field-control h-12 rounded-[1rem] bg-white/[0.02] px-4 text-sm font-bold shadow-inner"
              dir="rtl"
              autoComplete="current-password"
            />

            {errorMessage ? (
              <div className="rounded-[1rem] border border-rose-500/20 bg-rose-500/10 px-3 py-2.5 text-right text-xs font-bold text-rose-300">
                {errorMessage}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-[1rem] bg-[linear-gradient(135deg,var(--brand-gold),var(--accent))] px-4 py-3 text-sm font-black text-[#04101B] shadow-[0_12px_28px_rgba(79,216,255,0.18)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? TEXT.checking : TEXT.directLogin}
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handlePasskeyLogin}
              className="w-full rounded-[1rem] border border-white/10 bg-white/[0.03] px-4 py-3 text-sm font-bold text-[var(--text-soft)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? TEXT.checking : TEXT.biometric}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-[10px] text-[var(--text-muted)]/80">
          {new Date().getFullYear()} {TEXT.footer}
        </p>
      </div>
    </div>
  );
}
