import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import { normalizeEmployeeAllowanceRecord } from "@/lib/employee-allowances";
import { prisma } from "@/lib/prisma";
import { actorHasAnyPermissionKey } from "@/lib/user-access";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  const canViewAll =
    (await actorHasAnyPermissionKey(actor, ["employeeAllowances.viewAll"])) ||
    actor.role === "مالك النظام" ||
    actor.role === "مدير النظام";
  const canViewOwn = await actorHasAnyPermissionKey(actor, ["employeeAllowances.viewOwn"]);
  if (!canViewAll && !canViewOwn) {
    return jsonUtf8({ error: "ليس لديك صلاحية لعرض ملخص مبالغ الموظفين." }, { status: 403 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const now = new Date();
    const month = Number(searchParams.get("month") || now.getMonth() + 1);
    const year = Number(searchParams.get("year") || now.getFullYear());
    const employeeIdParam = Number(searchParams.get("employeeId") || "");
    const rangeStart = new Date(year, month - 1, 1);
    const rangeEnd = new Date(year, month, 0, 23, 59, 59, 999);

    let targetEmployeeId: number | undefined;
    if (Number.isFinite(employeeIdParam) && employeeIdParam > 0) {
      if (!canViewAll && employeeIdParam !== actor.id) {
        return jsonUtf8({ error: "لا يمكنك عرض ملخص موظف آخر." }, { status: 403 });
      }
      targetEmployeeId = employeeIdParam;
    } else if (!canViewAll) {
      targetEmployeeId = actor.id;
    }

    const where = {
      allowanceDate: {
        gte: rangeStart,
        lte: rangeEnd,
      },
      ...(targetEmployeeId ? { employeeId: targetEmployeeId } : {}),
    };

    const [aggregate, byEmployee, latest] = await Promise.all([
      prisma.employeeAllowance.aggregate({
        where,
        _sum: { amount: true },
        _count: { id: true },
        _max: { amount: true },
      }),
      canViewAll
        ? prisma.employeeAllowance.groupBy({
            by: ["employeeId"],
            where,
            _sum: { amount: true },
            _count: { id: true },
            orderBy: {
              _sum: {
                amount: "desc",
              },
            },
          })
        : Promise.resolve([]),
      prisma.employeeAllowance.findFirst({
        where,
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
    ]);

    const employeeIds = byEmployee.map((item) => item.employeeId);
    const employees = employeeIds.length
      ? await prisma.user.findMany({
          where: { id: { in: employeeIds } },
          select: { id: true, name: true },
        })
      : [];
    const employeeMap = new Map(employees.map((employee) => [employee.id, employee.name]));

    await createAuditLog({
      action: "EMPLOYEE_ALLOWANCE_SUMMARY_VIEWED",
      module: "employeeAllowances",
      actor,
      details: canViewAll
        ? "تم عرض ملخص مبالغ الموظفين الشهري العام."
        : "تم عرض ملخص مبالغ الموظف الشهري.",
      newValues: { month, year, employeeId: targetEmployeeId ?? null },
    });

    return jsonUtf8({
      data: {
        month,
        year,
        totalAmount: aggregate._sum.amount ?? 0,
        recordsCount: aggregate._count.id ?? 0,
        employeesCount: canViewAll ? byEmployee.length : targetEmployeeId ? 1 : 0,
        maxAmount: aggregate._max.amount ?? 0,
        latestRecord: latest ? normalizeEmployeeAllowanceRecord(latest) : null,
        byEmployee: canViewAll
          ? byEmployee.map((item) => ({
              employeeId: item.employeeId,
              employeeName: employeeMap.get(item.employeeId) ?? `#${item.employeeId}`,
              totalAmount: item._sum.amount ?? 0,
              recordsCount: item._count.id ?? 0,
            }))
          : [],
      },
    });
  } catch (error) {
    console.error("Employee allowances summary error:", error);
    return jsonUtf8({ error: "تعذر تحميل ملخص مبالغ الموظفين حاليًا." }, { status: 500 });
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
