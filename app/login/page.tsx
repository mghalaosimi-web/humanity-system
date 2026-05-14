"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import MgBrand from "@/components/branding/mg-brand";
import { useToast } from "@/components/feedback/toast-provider";
import { addAuditEntry } from "@/lib/audit";
import { clearStoredUser, getStoredUser, setStoredUser } from "@/lib/auth";
import { fetchCurrentSession, loginWithCredentials } from "@/lib/api-client";

const TEXT = {
  active: "\u0646\u0634\u0637",
  humanTitle: "\u0627\u0644\u0625\u0646\u0633\u0627\u0646\u064a\u0629\u0020\u062a\u062c\u0645\u0639\u0646\u0627",
  subtitle: "\u0646\u0638\u0627\u0645\u0020\u0625\u062f\u0627\u0631\u0629\u0020\u0625\u0646\u0633\u0627\u0646\u064a\u0020\u0648\u0637\u0628\u064a\u0020\u0645\u062a\u0643\u0627\u0645\u0644",
  loginHeading: "\u062a\u0633\u062c\u064a\u0644\u0020\u0627\u0644\u062f\u062e\u0648\u0644",
  usernamePlaceholder: "\u0627\u0644\u0628\u0631\u064a\u062f\u0020\u0623\u0648\u0020\u0631\u0642\u0645\u0020\u0627\u0644\u0647\u0627\u062a\u0641",
  passwordPlaceholder: "\u0643\u0644\u0645\u0629\u0020\u0627\u0644\u0645\u0631\u0648\u0631",
  checking: "\u062c\u0627\u0631\u064a\u0020\u0627\u0644\u062a\u062d\u0642\u0642\u002e\u002e\u002e",
  directLogin: "\u062f\u062e\u0648\u0644\u0020\u0645\u0628\u0627\u0634\u0631",
  invalidLogin: "\u0628\u064a\u0627\u0646\u0627\u062a\u0020\u0627\u0644\u062f\u062e\u0648\u0644\u0020\u063a\u064a\u0631\u0020\u0635\u062d\u064a\u062d\u0629\u002e",
  loginDone: "\u062a\u0645\u0020\u062a\u0633\u062c\u064a\u0644\u0020\u0627\u0644\u062f\u062e\u0648\u0644",
  loginFailed: "\u0641\u0634\u0644\u0020\u062a\u0633\u062c\u064a\u0644\u0020\u0627\u0644\u062f\u062e\u0648\u0644",
  welcomeBack: "\u0645\u0631\u062d\u0628\u064b\u0627",
  verifySession: "\u062a\u0645\u0020\u0627\u0644\u062a\u062d\u0642\u0642\u0020\u0645\u0646\u0020\u0627\u0644\u062c\u0644\u0633\u0629\u0020\u0628\u0646\u062c\u0627\u062d\u002e",
  continueSetup: "\u0623\u0643\u0645\u0644\u0020\u0627\u0644\u062a\u0641\u0639\u064a\u0644\u002e",
  loginAction: "\u062f\u062e\u0648\u0644",
  loginModule: "\u062a\u0633\u062c\u064a\u0644\u0020\u0627\u0644\u062f\u062e\u0648\u0644",
  loginDetails: "\u062a\u0633\u062c\u064a\u0644\u0020\u062f\u062e\u0648\u0644\u0020\u0646\u0627\u062c\u062d\u0020\u0628\u0627\u0633\u062a\u062e\u062f\u0627\u0645\u0020\u062c\u0644\u0633\u0629\u0020\u0645\u062d\u0644\u064a\u0629\u0020\u0622\u0645\u0646\u0629\u002e",
  deniedAction: "\u0631\u0641\u0636\u0020\u0648\u0635\u0648\u0644",
  deniedDetails: "\u0645\u062d\u0627\u0648\u0644\u0629\u0020\u062a\u0633\u062c\u064a\u0644\u0020\u062f\u062e\u0648\u0644\u0020\u0641\u0627\u0634\u0644\u0629\u002e",
  footer: "\u062a\u0637\u0628\u064a\u0642\u0020\u0627\u0644\u0647\u0627\u062a\u0641\u0020\u0627\u0644\u062f\u0627\u062e\u0644\u064a",
} as const;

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
        action: TEXT.loginAction,
        module: TEXT.loginModule,
        actor: session,
        details: TEXT.loginDetails,
      });

      const nextRoute = resolveNextRoute(session);
      toast.success(
        TEXT.loginDone,
        `${TEXT.welcomeBack} ${session.name}، ${nextRoute === "/" ? TEXT.verifySession : TEXT.continueSetup}`,
      );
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

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-[#050D18] px-4 py-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.12),transparent_24%),radial-gradient(circle_at_bottom_left,rgba(14,165,233,0.12),transparent_28%),linear-gradient(180deg,#050D18_0%,#06111F_45%,#081829_100%)]" />
      <div className="pointer-events-none absolute left-1/2 top-[18%] h-56 w-56 -translate-x-1/2 rounded-full bg-sky-500/10 blur-[90px]" />

      <div className="relative z-10 w-full max-w-[22rem]">
        <div className="mb-7 text-center">
          <MgBrand subtitle={TEXT.humanTitle} />
          <h1 className="mt-4 text-[1.35rem] font-black text-[var(--text-primary)]">{TEXT.humanTitle}</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">{TEXT.subtitle}</p>
        </div>

        <div className="rounded-[1.8rem] border border-[rgba(64,110,170,0.2)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.45)] backdrop-blur-2xl">
          <div className="mb-5 text-center">
            <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[var(--accent)]">M.GH.AL ERP</p>
            <h2 className="mt-2 text-lg font-black text-[var(--text-primary)]">{TEXT.loginHeading}</h2>
          </div>

          <form className="space-y-3.5" onSubmit={handleLogin}>
            <input
              id="username"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                if (errorMessage) setErrorMessage("");
              }}
              placeholder={TEXT.usernamePlaceholder}
              className="field-control h-11 rounded-[1rem] bg-[rgba(7,19,33,0.94)] px-4 text-sm font-bold shadow-inner"
              dir="rtl"
              autoComplete="username"
            />

            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (errorMessage) setErrorMessage("");
              }}
              placeholder={TEXT.passwordPlaceholder}
              className="field-control h-11 rounded-[1rem] bg-[rgba(7,19,33,0.94)] px-4 text-sm font-bold shadow-inner"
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
              className="mt-1 w-full rounded-[1rem] bg-gradient-to-l from-[#38BDF8] to-[#0EA5E9] px-4 py-3 text-sm font-black text-[#03111E] shadow-[0_10px_24px_rgba(14,165,233,0.22)] transition hover:brightness-110 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? TEXT.checking : TEXT.directLogin}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-[10px] text-[var(--text-muted)]/80">
          {TEXT.footer} {new Date().getFullYear()} M.GH.AL
        </p>
      </div>
    </div>
  );
}
