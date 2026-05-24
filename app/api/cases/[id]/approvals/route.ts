import { NextRequest, NextResponse } from "next/server";
import { mapCaseApprovalPayload, mapDbCaseApproval } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "cases", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const caseId = Number(id);
  if (!Number.isFinite(caseId)) {
    return NextResponse.json({ message: "معرف الحالة غير صحيح." }, { status: 400 });
  }
  const approvals = await prisma.caseApproval.findMany({
    where: { caseId },
    include: {
      approvedBy: {
        select: { name: true },
      },
    },
    orderBy: { approvedAt: "desc" },
  });
  return NextResponse.json(approvals.map(mapDbCaseApproval));
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "cases", "update");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const caseId = Number(id);
  const body = await request.json();
  if (!Number.isFinite(caseId)) {
    return NextResponse.json({ message: "معرف الحالة غير صحيح." }, { status: 400 });
  }
  const approval = await prisma.caseApproval.create({
    data: mapCaseApprovalPayload(
      {
        ...body,
        approvedById: actor.id,
      },
      caseId,
    ),
    include: {
      approvedBy: {
        select: { name: true },
      },
    },
  });
  return NextResponse.json(mapDbCaseApproval(approval), { status: 201 });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
