import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import { normalizeEmployeeAllowanceRecord } from "@/lib/employee-allowances";
import { prisma } from "@/lib/prisma";
import { actorHasAnyPermissionKey } from "@/lib/user-access";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return jsonUtf8({ error: "معرف المستخدم غير صالح." }, { status: 400 });
  }
  const canViewAll =
    (await actorHasAnyPermissionKey(actor, ["employeeAllowances.viewAll"])) ||
    actor.role === "مالك النظام" ||
    actor.role === "مدير النظام";
  const canViewOwn = await actorHasAnyPermissionKey(actor, ["employeeAllowances.viewOwn"]);
  const isSelf = actor.id === numericId;
  if (!canViewAll && !(isSelf && canViewOwn)) {
    return jsonUtf8({ error: "ليس لديك صلاحية لعرض مبالغ هذا الموظف." }, { status: 403 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const month = Number(searchParams.get("month") || "");
    const year = Number(searchParams.get("year") || "");
    const now = new Date();
    const currentMonth = Number.isFinite(month) && month >= 1 && month <= 12 ? month : now.getMonth() + 1;
    const currentYear = Number.isFinite(year) && year > 2000 ? year : now.getFullYear();

    const monthStart = new Date(currentYear, currentMonth - 1, 1);
    const monthEnd = new Date(currentYear, currentMonth, 0, 23, 59, 59, 999);
    const yearStart = new Date(currentYear, 0, 1);
    const yearEnd = new Date(currentYear, 11, 31, 23, 59, 59, 999);

    const [records, monthSummary, yearSummary] = await Promise.all([
      prisma.employeeAllowance.findMany({
        where: { employeeId: numericId },
        orderBy: [{ allowanceDate: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          employeeId: true,
          amount: true,
          allowanceDate: true,
          reason: true,
          allowanceType: true,
          approvedById: true,
          notes: true,
          createdAt: true,
          employee: { select: { name: true } },
          approvedBy: { select: { name: true } },
        },
      }),
      prisma.employeeAllowance.aggregate({
        where: {
          employeeId: numericId,
          allowanceDate: { gte: monthStart, lte: monthEnd },
        },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.employeeAllowance.aggregate({
        where: {
          employeeId: numericId,
          allowanceDate: { gte: yearStart, lte: yearEnd },
        },
        _sum: { amount: true },
        _count: { id: true },
      }),
    ]);

    return jsonUtf8({
      data: {
        records: records.map((record) => normalizeEmployeeAllowanceRecord(record)),
        summary: {
          month: currentMonth,
          year: currentYear,
          monthTotal: monthSummary._sum.amount ?? 0,
          monthCount: monthSummary._count.id ?? 0,
          yearTotal: yearSummary._sum.amount ?? 0,
          yearCount: yearSummary._count.id ?? 0,
        },
      },
    });
  } catch (error) {
    console.error("User allowances error:", error);
    return jsonUtf8({ error: "تعذر تحميل مبالغ الموظف حاليًا." }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
