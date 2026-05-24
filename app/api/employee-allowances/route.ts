import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import { normalizeEmployeeAllowanceRecord } from "@/lib/employee-allowances";
import { createFinancialTransactionForEmployeeAllowance } from "@/lib/finance-accounting";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/services/notifications";
import { actorHasAnyPermissionKey } from "@/lib/user-access";

export const runtime = "nodejs";

function buildDateRange(searchParams: URLSearchParams) {
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (!from && !to) {
    return undefined;
  }

  const range: { gte?: Date; lte?: Date } = {};
  if (from) {
    const value = new Date(from);
    if (!Number.isNaN(value.getTime())) {
      range.gte = value;
    }
  }
  if (to) {
    const value = new Date(to);
    if (!Number.isNaN(value.getTime())) {
      value.setHours(23, 59, 59, 999);
      range.lte = value;
    }
  }

  return Object.keys(range).length ? range : undefined;
}

async function resolveAllowanceAccess(actor: Awaited<ReturnType<typeof getAuthenticatedUser>>) {
  if (actor instanceof NextResponse) {
    return actor;
  }

  const permissionKeys = actor.permissionKeys ?? actor.mobilePermissions ?? [];
  const canViewAll =
    (await actorHasAnyPermissionKey(actor, ["employeeAllowances.viewAll"])) ||
    actor.role === "مالك النظام" ||
    actor.role === "مدير النظام";
  const canCreateForEmployee =
    (await actorHasAnyPermissionKey(actor, ["employeeAllowances.createForEmployee"])) ||
    actor.role === "مالك النظام" ||
    actor.role === "مدير النظام";
  const canViewOwn = await actorHasAnyPermissionKey(actor, ["employeeAllowances.viewOwn"]);
  const canCreateOwn = await actorHasAnyPermissionKey(actor, ["employeeAllowances.createOwn"]);

  return {
    actor,
    permissionKeys,
    canViewAll,
    canCreateForEmployee,
    canViewOwn,
    canCreateOwn,
  };
}

async function notifyAllowanceCreation(input: {
  actorId: number;
  actorName: string;
  employeeId: number;
  employeeName: string;
  amount: number;
  sourceType: string;
}) {
  if (input.actorId === input.employeeId) {
    const managers = await prisma.user.findMany({
      where: {
        role: { in: ["مالك النظام", "مدير النظام"] },
        id: { not: input.actorId },
      },
      select: { id: true },
    });

    await Promise.all(
      managers.map((manager) =>
        createNotification({
          title: "استلام موظف مسجل",
          message: `${input.actorName} سجل مبلغًا مستلمًا بقيمة ${input.amount} ريال يمني.`,
          type: "info",
          module: "system",
          userId: manager.id,
          relatedType: "employee-allowance",
          relatedId: String(input.employeeId),
          actionUrl: `/users/${input.employeeId}`,
          createdById: input.actorId,
        }),
      ),
    );
    return;
  }

  await createNotification({
    title: "تم تسجيل مبلغ مستلم لك",
    message: `تم تسجيل مبلغ بقيمة ${input.amount} ريال يمني لك ضمن بند ${input.sourceType}.`,
    type: "success",
    module: "system",
    userId: input.employeeId,
    relatedType: "employee-allowance",
    relatedId: String(input.employeeId),
    actionUrl: `/users/${input.employeeId}`,
    createdById: input.actorId,
  });
}

export async function GET(request: NextRequest) {
  try {
  const access = await resolveAllowanceAccess(await getAuthenticatedUser(request, { allowPending: true }));
  if (access instanceof NextResponse) {
    return access;
  }
  if (!access.canViewAll && !access.canViewOwn) {
    return jsonUtf8({ error: "ليس لديك صلاحية لعرض مبالغ الموظفين." }, { status: 403 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const employeeIdParam = Number(searchParams.get("employeeId") || "");
    const monthParam = Number(searchParams.get("month") || "");
    const yearParam = Number(searchParams.get("year") || "");
    const q = searchParams.get("q")?.trim() || "";
    const sourceType = searchParams.get("sourceType")?.trim() || "";
    const dateRange = buildDateRange(searchParams);

    let targetEmployeeId: number | undefined;
    if (Number.isFinite(employeeIdParam) && employeeIdParam > 0) {
      if (!access.canViewAll && employeeIdParam !== access.actor.id) {
        return jsonUtf8({ error: "لا يمكنك عرض مبالغ موظف آخر." }, { status: 403 });
      }
      targetEmployeeId = employeeIdParam;
    } else if (!access.canViewAll) {
      targetEmployeeId = access.actor.id;
    }

    const where: Prisma.EmployeeAllowanceWhereInput = {};

    if (targetEmployeeId) {
      where.employeeId = targetEmployeeId;
    }

    if (sourceType) {
      where.allowanceType = sourceType;
    }

    if (Number.isFinite(monthParam) && monthParam >= 1 && monthParam <= 12) {
      const filterYear = Number.isFinite(yearParam) ? yearParam : new Date().getFullYear();
      where.allowanceDate = {
        ...(dateRange ?? {}),
        gte: new Date(filterYear, monthParam - 1, 1),
        lte: new Date(filterYear, monthParam, 0, 23, 59, 59, 999),
      };
    } else if (dateRange) {
      where.allowanceDate = dateRange;
    }

    if (q) {
      where.OR = [
        { employee: { is: { name: { contains: q, mode: Prisma.QueryMode.insensitive } } } },
        { employee: { is: { username: { contains: q, mode: Prisma.QueryMode.insensitive } } } },
        { employee: { is: { phone: { contains: q, mode: Prisma.QueryMode.insensitive } } } },
        { reason: { contains: q, mode: Prisma.QueryMode.insensitive } },
        { notes: { contains: q, mode: Prisma.QueryMode.insensitive } },
      ];
    }

    const records = await prisma.employeeAllowance.findMany({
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
    });

    if (access.canViewAll) {
      await createAuditLog({
        action: "EMPLOYEE_ALLOWANCE_VIEWED_ALL",
        module: "employeeAllowances",
        actor: access.actor,
        details: "تم عرض سجل مبالغ الموظفين العام.",
      });
    }

    return jsonUtf8({
      data: records.map((record) => normalizeEmployeeAllowanceRecord(record)),
    });
  } catch (error) {
    console.error("Employee allowances GET error:", error);
    return jsonUtf8({ error: "تعذر تحميل مبالغ الموظفين حاليًا." }, { status: 500 });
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

export async function POST(request: NextRequest) {
  try {
  const access = await resolveAllowanceAccess(await getAuthenticatedUser(request, { allowPending: true }));
  if (access instanceof NextResponse) {
    return access;
  }
  if (!access.canCreateForEmployee && !access.canCreateOwn) {
    return jsonUtf8({ error: "ليس لديك صلاحية لتسجيل مبلغ." }, { status: 403 });
  }
  try {
    const body = (await request.json()) as {
      employeeId?: number;
      amount?: number;
      receivedAt?: string;
      sourceType?: string;
      sourceName?: string;
      notes?: string;
    };

    const employeeId = Number(body.employeeId || 0);
    const amount = Number(body.amount || 0);
    const receivedAt = body.receivedAt ? new Date(body.receivedAt) : new Date();

    if (!Number.isFinite(employeeId) || employeeId <= 0) {
      return jsonUtf8({ error: "يجب اختيار الموظف أولًا." }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return jsonUtf8({ error: "المبلغ يجب أن يكون رقمًا موجبًا." }, { status: 400 });
    }
    if (Number.isNaN(receivedAt.getTime())) {
      return jsonUtf8({ error: "تاريخ الاستلام غير صالح." }, { status: 400 });
    }

    const isOwnRecord = employeeId === access.actor.id;
    if (!isOwnRecord && !access.canCreateForEmployee) {
      return jsonUtf8({ error: "لا يمكنك تسجيل مبلغ لموظف آخر." }, { status: 403 });
    }
    if (isOwnRecord && !access.canCreateOwn && !access.canCreateForEmployee) {
      return jsonUtf8({ error: "ليس لديك صلاحية لتسجيل مبلغ لنفسك." }, { status: 403 });
    }

    const employee = await prisma.user.findUnique({
      where: { id: employeeId },
      select: { id: true, name: true },
    });

    if (!employee) {
      return jsonUtf8({ error: "الموظف المطلوب غير موجود." }, { status: 404 });
    }

    const created = await prisma.employeeAllowance.create({
      data: {
        employeeId,
        amount,
        allowanceDate: receivedAt,
        allowanceType: String(body.sourceType || "other").trim() || "other",
        reason: String(body.sourceName || "").trim(),
        notes: String(body.notes || "").trim(),
        approvedById: access.actor.id,
      },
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
    });

    try {
      await createFinancialTransactionForEmployeeAllowance(prisma, {
        allowanceId: created.id,
        amount: created.amount,
        employeeName: employee.name,
        actorId: access.actor.id,
        notes: created.notes,
      });
    } catch (financeErr) {
      console.error("Failed to create finance transaction for employee allowance:", financeErr);
    }

    const month = receivedAt.getMonth() + 1;
    const year = receivedAt.getFullYear();

    await createAuditLog({
      action: "EMPLOYEE_ALLOWANCE_CREATED",
      module: "employeeAllowances",
      entityType: "employee-allowance",
      entityId: created.id,
      entityName: employee.name,
      actor: access.actor,
      details: `تم تسجيل مبلغ موظف بقيمة ${amount} ريال يمني.`,
      newValues: {
        employeeId,
        amount,
        month,
        year,
        createdById: access.actor.id,
      },
    });

    await notifyAllowanceCreation({
      actorId: access.actor.id,
      actorName: access.actor.name,
      employeeId: employee.id,
      employeeName: employee.name,
      amount,
      sourceType: String(body.sourceType || "other").trim() || "other",
    });

    return jsonUtf8(
      {
        data: normalizeEmployeeAllowanceRecord(created),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Employee allowances POST error:", error);
    return jsonUtf8({ error: "تعذر تسجيل مبلغ الموظف حاليًا." }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
