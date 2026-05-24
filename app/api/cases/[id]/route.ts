import { NextRequest, NextResponse } from "next/server";
import { mapCasePayload, mapDbCase } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const caseInclude = {
  approvals: {
    include: {
      approvedBy: {
        select: { name: true },
      },
    },
    orderBy: { approvedAt: "desc" as const },
  },
  expenses: {
    include: {
      spentBy: {
        select: { name: true },
      },
    },
    orderBy: { expenseDate: "desc" as const },
  },
  deathExpenses: {
    orderBy: { expenseDate: "desc" as const },
  },
  dailyReports: {
    include: {
      author: {
        select: { name: true },
      },
    },
    orderBy: { visitDate: "desc" as const },
  },
  settlements: {
    include: {
      createdBy: {
        select: { name: true },
      },
    },
    orderBy: { createdAt: "desc" as const },
    take: 1,
  },
} as const;

export async function GET(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "cases", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }
  const caseItem = await prisma.case.findUnique({
    where: { id: numericId },
    include: caseInclude,
  });
  if (!caseItem) {
    return NextResponse.json({ message: "الحالة غير موجودة." }, { status: 404 });
  }
  return NextResponse.json(mapDbCase(caseItem));
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "cases", "update");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const body = await request.json();
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }
  try {
    const updatedCase = await prisma.case.update({
      where: { id: numericId },
      data: mapCasePayload(body),
      include: caseInclude,
    });

    return NextResponse.json(mapDbCase(updatedCase));
  } catch (error) {
    console.error("Database error during case update:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء تعديل الحالة." },
      { status: 500 }
    );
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
  const actor = await requireApiAccess(request, "cases", "delete");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }
  try {
    await prisma.case.delete({
      where: { id: numericId },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Database error during case delete:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء حذف الحالة." },
      { status: 500 }
    );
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
