import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "reports", "read").catch(() => null);
  if (actor instanceof NextResponse) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");

  const dateFilter: any = {};
  if (startDate) dateFilter.gte = new Date(startDate);
  if (endDate) dateFilter.lte = new Date(endDate);
  const createdAtFilter = Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {};

  try {
    const totalPatients = await prisma.patient.count({ where: createdAtFilter });
    const totalCases = await prisma.patientCase.count({ where: createdAtFilter });
    
    const caseApprovals = await prisma.patientCaseApproval.aggregate({
      _sum: { amount: true },
      where: createdAtFilter
    });
    const caseTotals = await prisma.patientCase.aggregate({
      _sum: { spentAmount: true, remainingAmount: true },
      where: createdAtFilter
    });
    
    const treatmentApprovals = await prisma.treatmentApproval.aggregate({
      _sum: { amount: true, spentAmount: true, remainingAmount: true },
      where: createdAtFilter
    });

    const totalApproved = (caseApprovals._sum.amount || 0) + (treatmentApprovals._sum.amount || 0);
    const totalSpent = (caseTotals._sum.spentAmount || 0) + (treatmentApprovals._sum.spentAmount || 0);
    const totalRemaining = (caseTotals._sum.remainingAmount || 0) + (treatmentApprovals._sum.remainingAmount || 0);

    return NextResponse.json({
      data: {
        totalPatients,
        totalCases,
        totalApproved,
        totalSpent,
        totalRemaining,
      }
    });
  } catch (error: any) {
    console.error("Reports API Error:", error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}
