import { NextRequest, NextResponse } from "next/server";
import { getPatientCaseFinancialSummary } from "@/lib/patient-case-finance";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

async function requireCasesOrFinanceRead(request: NextRequest) {
  const actor = await requireApiAccess(request, "cases", "read").catch(() => null);
  if (!(actor instanceof NextResponse) && actor) return actor;
  return requireApiAccess(request, "finance", "read");
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await requireCasesOrFinanceRead(request);
  if (actor instanceof NextResponse) return actor;

  const resolvedParams = await params;
  const caseId = Number.parseInt(resolvedParams.id, 10);

  try {
    const patientCase = await prisma.patientCase.findUnique({
      where: { id: caseId },
      select: { id: true },
    });

    if (!patientCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const summary = await getPatientCaseFinancialSummary(prisma, caseId);
    return NextResponse.json({ data: summary });
  } catch (error: any) {
    console.error("Error fetching financial summary:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch financial summary" },
      { status: 500 },
    );
  }
}
