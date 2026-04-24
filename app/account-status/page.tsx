"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { logoutSession } from "@/lib/api-client";
import { useCurrentUser } from "@/providers/current-user-provider";

export default function AccountStatusPage() {
  const router = useRouter();
  const { user, hasResolved, isLoading, refresh } = useCurrentUser();

  const statusView = useMemo(() => {
    if (!user) {
      return null;
    }

    if (user.accountStatus === "مرفوض") {
      return {
        title: "الحساب مرفوض",
        description:
          "لا يمكن استخدام النظام بهذا الحساب حاليًا. راجع مدير النظام لمعرفة سبب الرفض أو طلب إعادة المراجعة.",
        tone: "danger" as const,
      };
    }

    if (user.accountStatus === "موقوف") {
      return {
        title: "الحساب موقوف",
        description:
          "تم تعليق هذا الحساب إداريًا. تواصل مع الإدارة لإعادة التفعيل أو مراجعة سبب الإيقاف.",
        tone: "warning" as const,
      };
    }

    return {
      title: "الحساب بانتظار الموافقة",
      description:
        "تم استكمال التفعيل الأولي أو التحقق، لكن الحساب لا يزال بانتظار اعتماد مدير النظام قبل السماح بالدخول التشغيلي الكامل.",
      tone: "info" as const,
    };
  }, [user]);

  useEffect(() => {
    if (!hasResolved || !user) {
      return;
    }

    const needsOnboarding =
      user.accountStatus === "جديد" ||
      user.accountStatus === "بانتظار التحقق" ||
      !user.phoneVerified ||
      !user.firstLoginCompleted ||
      user.mustChangePassword;

    if (needsOnboarding) {
      router.replace("/onboarding");
      return;
    }

    if (user.accountStatus === "نشط") {
      router.replace("/");
    }
  }, [hasResolved, router, user]);

  if (isLoading || !hasResolved || !user || !statusView) {
    return null;
  }

  const handleLogout = async () => {
    try {
      await logoutSession();
    } catch {}

    await refresh();
    router.replace("/login");
  };

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-5xl space-y-8 py-8">
        <section className="hero-panel rounded-[2rem] p-7">
          <p className="text-sm font-bold text-[var(--accent)]">حالة الحساب</p>
          <h1 className="mt-3 text-4xl font-black">{statusView.title}</h1>
          <p className="mt-4 max-w-3xl leading-8 text-[var(--text-muted)]">
            {statusView.description}
          </p>
        </section>

        <section className="glass-panel rounded-[2rem] p-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <StatusMetric label="الاسم" value={user.name} />
            <StatusMetric label="الرقم الوظيفي" value={user.employeeNumber} />
            <StatusMetric label="الدور" value={user.role} />
            <StatusMetric label="الحالة الحالية" value={user.accountStatus} tone={statusView.tone} />
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <InfoCard title="توثيق الجوال" value={user.phoneVerified ? "مكتمل" : "غير مكتمل"} />
            <InfoCard
              title="استكمال البيانات"
              value={user.firstLoginCompleted ? "مكتمل" : "غير مكتمل"}
            />
            <InfoCard
              title="كلمة المرور"
              value={user.mustChangePassword ? "تحتاج تغيير" : "محدثة"}
            />
          </div>

          {user.lastLoginAt ? (
            <p className="mt-6 text-sm text-[var(--text-muted)]">
              آخر دخول: {new Date(user.lastLoginAt).toLocaleString("ar-YE")}
            </p>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-5 py-3 font-black text-rose-300 transition hover:bg-rose-500/20"
            >
              تسجيل الخروج
            </button>
            <Link
              href="/login"
              className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 font-black"
            >
              العودة لصفحة الدخول
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

function StatusMetric({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "info" | "warning" | "danger";
}) {
  const toneClass =
    tone === "danger"
      ? "border-rose-500/25 bg-rose-500/10 text-rose-300"
      : tone === "warning"
        ? "border-amber-500/25 bg-amber-500/10 text-amber-300"
        : tone === "info"
          ? "border-sky-500/25 bg-sky-500/10 text-sky-300"
          : "border-[var(--border-color)] bg-[var(--surface-2)]";

  return (
    <div className={`rounded-[1.5rem] border p-4 ${toneClass}`}>
      <p className="text-sm text-[var(--text-muted)]">{label}</p>
      <p className="mt-2 text-lg font-black">{value}</p>
    </div>
  );
}

function InfoCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-sm text-[var(--text-muted)]">{title}</p>
      <p className="mt-2 font-black">{value}</p>
    </div>
  );
}
