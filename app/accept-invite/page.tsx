"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useToast } from "@/components/feedback/toast-provider";
import { acceptInvite, fetchInviteByToken } from "@/lib/api-client";

type InvitePayload = {
  userId: number;
  name: string;
  username: string;
  role: string;
  type: string;
  expiresAt: string;
};

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<AcceptInviteFallback />}>
      <AcceptInviteContent />
    </Suspense>
  );
}

function AcceptInviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const token = searchParams.get("token") || "";
  const [invite, setInvite] = useState<InvitePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setError("رابط الدعوة غير صالح.");
      return;
    }

    let active = true;
    void fetchInviteByToken<InvitePayload>(token)
      .then((payload) => {
        if (!active) return;
        setInvite(payload);
      })
      .catch((fetchError) => {
        if (!active) return;
        setError(fetchError instanceof Error ? fetchError.message : "تعذر التحقق من الدعوة.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await acceptInvite({
        token,
        password,
        confirmPassword,
      });
      toast.success("تم تفعيل الحساب", "يمكنك الآن تسجيل الدخول.");
      router.replace("/login");
    } catch (submitError) {
      toast.error(
        "تعذر قبول الدعوة",
        submitError instanceof Error ? submitError.message : "حدث خطأ أثناء قبول الدعوة.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page-shell py-10">
      <div className="mx-auto max-w-2xl rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface)] p-8">
        {loading ? <p className="text-[var(--muted)]">جار التحقق من الدعوة...</p> : null}
        {!loading && error ? <p className="text-rose-300">{error}</p> : null}
        {!loading && !error && invite ? (
          <>
            <p className="text-sm font-bold text-[var(--accent-strong)]">دعوة مستخدم</p>
            <h1 className="mt-3 text-3xl font-black text-white">{invite.name}</h1>
            <p className="mt-2 text-sm text-[var(--muted)]">{invite.username} - {invite.role}</p>
            <p className="mt-4 leading-8 text-[var(--muted)]">
              عيّن كلمة المرور الجديدة لتفعيل الحساب والمتابعة إلى صفحة تسجيل الدخول.
            </p>
            <div className="mt-6 grid gap-4">
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="كلمة المرور الجديدة"
                className={fieldClassName}
              />
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="تأكيد كلمة المرور"
                className={fieldClassName}
              />
            </div>
            <div className="mt-6">
              <button type="button" onClick={() => void handleSubmit()} disabled={isSubmitting} className={primaryButtonClassName}>
                {isSubmitting ? "جار الحفظ..." : "تفعيل الحساب"}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function AcceptInviteFallback() {
  return (
    <div className="page-shell py-10">
      <div className="mx-auto max-w-2xl rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface)] p-8">
        <p className="text-[var(--muted)]">جارٍ تجهيز صفحة الدعوة...</p>
      </div>
    </div>
  );
}

const fieldClassName =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold text-[var(--text-primary)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)]/50";

const primaryButtonClassName =
  "inline-flex items-center justify-center rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60";
