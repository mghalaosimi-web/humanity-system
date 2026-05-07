"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { addAuditEntry } from "@/lib/audit";
import {
  SECTION_LABELS,
  SECTION_PATHS,
  canAccessSection,
} from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import { AppSection } from "@/types/auth";

interface ProtectedPageProps {
  section: AppSection;
  children: React.ReactNode;
}

export default function ProtectedPage({
  section,
  children,
}: ProtectedPageProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, hasResolved, isLoading } = useCurrentUser();

  useEffect(() => {
    if (hasResolved && !user) {
      router.replace("/login");
    }
  }, [hasResolved, router, user]);

  useEffect(() => {
    if (!user) {
      return;
    }

    const needsOnboarding =
      user.accountStatus === "جديد" ||
      user.accountStatus === "بانتظار التحقق" ||
      !user.phoneVerified ||
      !user.firstLoginCompleted ||
      user.mustChangePassword;

    if (needsOnboarding && pathname !== "/onboarding") {
      router.replace("/onboarding");
    }
  }, [pathname, router, user]);

  useEffect(() => {
    if (!user) {
      return;
    }

    const needsAccountReview =
      user.accountStatus === "بانتظار موافقة مدير النظام" ||
      user.accountStatus === "مرفوض" ||
      user.accountStatus === "موقوف";

    if (needsAccountReview && pathname !== "/account-status") {
      router.replace("/account-status");
    }
  }, [pathname, router, user]);

  useEffect(() => {
    if (
      user &&
      !canAccessSection(
        user.role,
        section,
        user.permissions ?? [],
        user.allowedModules ?? [],
      )
    ) {
      addAuditEntry({
        action: "رفض وصول",
        module: SECTION_LABELS[section],
        actor: user,
        details: `محاولة دخول غير مصرح إلى ${SECTION_LABELS[section]}.`,
      });
    }
  }, [section, user]);

  if (isLoading || !hasResolved) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-7xl items-center justify-center px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-white/10 bg-white/5 px-8 py-10 text-center shadow-2xl shadow-slate-950/40">
          <div className="mx-auto mb-4 h-12 w-12 animate-pulse rounded-full bg-emerald-500/20" />
          <h2 className="text-lg font-bold text-white">جار التحقق من الجلسة</h2>
          <p className="mt-2 text-sm text-slate-400">
            يتم الآن التحقق من تسجيل الدخول والصلاحيات.
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (
    !canAccessSection(
      user.role,
      section,
      user.permissions ?? [],
      user.allowedModules ?? [],
    )
  ) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-amber-500/20 bg-amber-500/10 p-8">
          <p className="text-sm font-semibold text-amber-300">وصول غير مسموح</p>
          <h1 className="mt-3 text-2xl font-bold text-white">
            لا تملك صلاحية الدخول إلى صفحة {SECTION_LABELS[section]}
          </h1>
          <p className="mt-3 text-slate-300">
            الحساب الحالي مسجل بدور <span className="font-semibold">{user.role}</span>{" "}
            ولا يملك الوصول إلى هذه الصفحة.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={SECTION_PATHS.dashboard}
              className="rounded-xl bg-white px-4 py-2 font-semibold text-slate-950"
            >
              العودة إلى الرئيسية
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 font-semibold text-white"
            >
              تبديل المستخدم
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
