import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { normalizeEmployeeAllowanceRecord } from "@/lib/employee-allowances";
import { updateFinancialTransactionForEntity, deleteFinancialTransactionForEntity } from "@/lib/finance-accounting";
import { getAuthenticatedUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { actorHasAnyPermissionKey } from "@/lib/user-access";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function resolveManagerAccess(request: NextRequest) {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }

  const canManage =
    (await actorHasAnyPermissionKey(actor, ["employeeAllowances.createForEmployee", "employeeAllowances.viewAll"])) ||
    actor.role === "مالك النظام" ||
    actor.role === "مدير النظام";

  if (!canManage) {
    return jsonUtf8({ error: "ليس لديك صلاحية لإدارة مبالغ الموظفين." }, { status: 403 });
  }

  return actor;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
  const actor = await resolveManagerAccess(request);
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return jsonUtf8({ error: "معرف السجل غير صالح." }, { status: 400 });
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

    const amount = Number(body.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      return jsonUtf8({ error: "المبلغ يجب أن يكون رقمًا موجبًا." }, { status: 400 });
    }

    const updated = await prisma.employeeAllowance.update({
      where: { id: numericId },
      data: {
        ...(body.employeeId ? { employeeId: Number(body.employeeId) } : {}),
        amount,
        allowanceDate: body.receivedAt ? new Date(body.receivedAt) : undefined,
        allowanceType: String(body.sourceType || "other").trim() || "other",
        reason: String(body.sourceName || "").trim(),
        notes: String(body.notes || "").trim(),
        approvedById: actor.id,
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
      await updateFinancialTransactionForEntity(prisma, "employee_allowance", numericId, {
        amount: updated.amount,
        notes: updated.notes,
      });
    } catch (financeErr) {
      console.error("Failed to update finance transaction for employee allowance:", financeErr);
    }

    await createAuditLog({
      action: "EMPLOYEE_ALLOWANCE_UPDATED",
      module: "employeeAllowances",
      entityType: "employee-allowance",
      entityId: updated.id,
      entityName: updated.employee?.name ?? null,
      actor,
      details: "تم تحديث سجل مبلغ موظف.",
    });

    return jsonUtf8({ data: normalizeEmployeeAllowanceRecord(updated) });
  } catch (error) {
    console.error("Employee allowance PUT error:", error);
    return jsonUtf8({ error: "تعذر تحديث سجل مبلغ الموظف." }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in PUT:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
  const actor = await resolveManagerAccess(request);
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return jsonUtf8({ error: "معرف السجل غير صالح." }, { status: 400 });
  }
  try {
    await prisma.employeeAllowance.delete({ where: { id: numericId } });
    
    try {
      await deleteFinancialTransactionForEntity(prisma, "employee_allowance", numericId);
    } catch (financeErr) {
      console.error("Failed to delete finance transaction for employee allowance:", financeErr);
    }

    await createAuditLog({
      action: "EMPLOYEE_ALLOWANCE_DELETED",
      module: "employeeAllowances",
      entityType: "employee-allowance",
      entityId: numericId,
      actor,
      details: "تم حذف سجل مبلغ موظف.",
    });
    return jsonUtf8({ ok: true });
  } catch (error) {
    console.error("Employee allowance DELETE error:", error);
    return jsonUtf8({ error: "تعذر حذف سجل مبلغ الموظف." }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in DELETE:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
