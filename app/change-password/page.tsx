"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/feedback/toast-provider";
import { changePassword } from "@/lib/api-client";
import { setStoredUser } from "@/lib/auth";

export default function ChangePasswordPage() {
  const router = useRouter();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const session = await changePassword<Record<string, unknown>>({
        password,
        confirmPassword,
      });
      setStoredUser(session as never);
      toast.success("تم تحديث كلمة المرور", "يمكنك الآن الدخول إلى النظام بشكل كامل.");
      router.replace("/");
    } catch (error) {
      toast.error(
        "تعذر تحديث كلمة المرور",
        error instanceof Error ? error.message : "حدث خطأ أثناء تحديث كلمة المرور.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page-shell py-10">
      <div className="mx-auto max-w-2xl rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface)] p-8">
        <p className="text-sm font-bold text-[var(--accent-strong)]">تحديث إلزامي</p>
        <h1 className="mt-3 text-3xl font-black text-white">تغيير كلمة المرور</h1>
        <p className="mt-4 leading-8 text-[var(--muted)]">
          يجب تعيين كلمة مرور جديدة قبل متابعة استخدام النظام.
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
            {isSubmitting ? "جار الحفظ..." : "حفظ كلمة المرور"}
          </button>
        </div>
      </div>
    </div>
  );
}

const fieldClassName =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold text-[var(--text-primary)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)]/50";

const primaryButtonClassName =
  "inline-flex items-center justify-center rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60";
