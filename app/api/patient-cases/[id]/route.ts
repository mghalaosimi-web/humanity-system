import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { getPatientCaseFinancialSummary } from "@/lib/patient-case-finance";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await requireApiAccess(request, "cases", "read");
  if (actor instanceof NextResponse) return actor;

  const resolvedParams = await params;
  const caseId = Number.parseInt(resolvedParams.id, 10);

  if (!caseId) {
    return NextResponse.json({ error: "Invalid case ID" }, { status: 400 });
  }

  try {
    const patientCase = await prisma.patientCase.findUnique({
      where: { id: caseId },
      include: {
        patient: true,
        disease: true,
        approvals: {
          orderBy: { createdAt: "desc" },
          include: { approvedBy: { select: { id: true, name: true } } },
        },
        expenses: {
          orderBy: { createdAt: "desc" },
          include: {
            spentBy: { select: { id: true, name: true } },
            approval: true,
            service: true,
          },
        },
        services: {
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          include: {
            service: true,
            addedBy: { select: { id: true, name: true } },
          },
        },
        prescriptions: {
          orderBy: { createdAt: "desc" },
          include: {
            items: true,
            createdBy: { select: { id: true, name: true } },
          },
        },
        timelines: {
          orderBy: { createdAt: "desc" },
          include: { createdBy: { select: { id: true, name: true } } },
        },
      },
    });

    if (!patientCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const financialSummary = await getPatientCaseFinancialSummary(prisma, caseId);

    return NextResponse.json({
      data: {
        ...patientCase,
        financialSummary,
      },
    });
  } catch (error: any) {
    console.error("Error fetching patient case:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch patient case" },
      { status: 500 },
    );
  }
}
