import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { syncPatientCaseFinancials } from "@/lib/patient-case-finance";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const OPEN_APPROVAL_TYPES = new Set(["اعتماد مفتوح", "مفتوح"]);

async function requireCasesOrFinanceRead(request: NextRequest) {
  const actor = await requireApiAccess(request, "cases", "read").catch(() => null);
  if (!(actor instanceof NextResponse) && actor) return actor;
  const financeActor = await requireApiAccess(request, "finance", "read");
  return financeActor;
}

async function requireCasesOrFinanceCreate(request: NextRequest) {
  const actor = await requireApiAccess(request, "finance", "create").catch(() => null);
  if (!(actor instanceof NextResponse) && actor) return actor;
  const casesActor = await requireApiAccess(request, "cases", "create");
  return casesActor;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
  const actor = await requireCasesOrFinanceRead(request);
  if (actor instanceof NextResponse) return actor;
  const resolvedParams = await params;
  try {
    const caseId = Number.parseInt(resolvedParams.id, 10);
    const approvals = await prisma.patientCaseApproval.findMany({
      where: { caseId },
      orderBy: { createdAt: "desc" },
      include: { approvedBy: { select: { id: true, name: true } } },
    });

    return NextResponse.json({ data: approvals });
  } catch (error: any) {
    console.error("Error fetching approvals:", error);
    return NextResponse.json({ error: "Failed to fetch approvals" }, { status: 500 });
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

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
  const actor = await requireCasesOrFinanceCreate(request);
  if (actor instanceof NextResponse) return actor;
  const resolvedParams = await params;
  try {
    const caseId = Number.parseInt(resolvedParams.id, 10);
    const body = (await request.json()) as Record<string, unknown>;
    const type = String(body.type ?? "").trim();
    const amount = Number(body.amount ?? 0);
    const includedServices = Array.isArray(body.includedServices)
      ? body.includedServices.map((item) => String(item).trim()).filter(Boolean).join("، ")
      : String(body.includedServices ?? "").trim();
    const notes = String(body.notes ?? "").trim() || null;
    const reason = String(body.reason ?? "").trim() || null;
    const dayLimit = body.dayLimit ? Number(body.dayLimit) : null;
    const hasLimit =
      body.hasLimit === undefined
        ? !OPEN_APPROVAL_TYPES.has(type)
        : Boolean(body.hasLimit);

    if (!caseId || !type) {
      return NextResponse.json({ error: "Case ID and approval type are required" }, { status: 400 });
    }

    const patientCase = await prisma.patientCase.findUnique({
      where: { id: caseId },
      include: { patient: { select: { fullName: true } } },
    });

    if (!patientCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const approval = await prisma.patientCaseApproval.create({
      data: {
        caseId,
        approvalNumber: `APP-${Date.now()}`,
        type,
        amount,
        hasLimit,
        dayLimit,
        includedServices: includedServices || null,
        reason,
        notes,
        approvedById: actor.id,
        status: "نشط",
      },
    });

    await prisma.timeline.create({
      data: {
        caseId,
        action: "إضافة اعتماد مالي",
        description: [
          `تمت إضافة اعتماد من نوع ${type} بمبلغ ${amount}.`,
          includedServices ? `البنود المشمولة: ${includedServices}.` : null,
          dayLimit ? `عدد الأيام: ${dayLimit}.` : null,
          reason ? `السبب: ${reason}.` : null,
        ]
          .filter(Boolean)
          .join(" "),
        createdById: actor.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: "إضافة",
        module: "اعتمادات المرضى",
        entityId: String(approval.id),
        entityName: approval.approvalNumber,
        actorId: actor.id,
        actorName: actor.name,
        details: `إضافة اعتماد للحالة ${caseId} الخاصة بالمريض ${patientCase.patient.fullName}`,
      },
    });

    await syncPatientCaseFinancials(prisma, caseId);

    return NextResponse.json(
      { data: approval, message: "تمت إضافة الاعتماد بنجاح" },
      { status: 201 },
    );
  } catch (error: any) {
    console.error("Error creating approval:", error);
    return NextResponse.json(
      { error: error.message || "Failed to add approval" },
      { status: 500 },
    );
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
