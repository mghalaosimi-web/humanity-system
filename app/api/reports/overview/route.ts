import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "reports", "read").catch(() => null);
  if (actor instanceof NextResponse) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [totalPatients, totalCases, totalPrisoners, patientTotals, prisonerTotals, treatmentTotals] =
      await Promise.all([
        prisma.patient.count(),
        prisma.patientCase.count(),
        prisma.prisoner.count(),
        prisma.patientCase.aggregate({
          _sum: { approvedAmount: true, spentAmount: true, remainingAmount: true },
        }),
        prisma.prisoner.aggregate({
          _sum: { approvedAmount: true, usedAmount: true },
        }),
        prisma.treatmentApproval.aggregate({
          _sum: { amount: true, spentAmount: true, remainingAmount: true },
        }),
      ]);

    return NextResponse.json({
      data: {
        totals: {
          patients: totalPatients,
          cases: totalCases,
          prisoners: totalPrisoners,
        },
        patientFinance: {
          approved: patientTotals._sum.approvedAmount || 0,
          spent: patientTotals._sum.spentAmount || 0,
          remaining: patientTotals._sum.remainingAmount || 0,
        },
        prisonerFinance: {
          approved: prisonerTotals._sum.approvedAmount || 0,
          spent: prisonerTotals._sum.usedAmount || 0,
          remaining: Math.max(
            (prisonerTotals._sum.approvedAmount || 0) - (prisonerTotals._sum.usedAmount || 0),
            0,
          ),
        },
        treatmentApprovals: {
          approved: treatmentTotals._sum.amount || 0,
          spent: treatmentTotals._sum.spentAmount || 0,
          remaining: treatmentTotals._sum.remainingAmount || 0,
        },
      },
    });
  } catch (error) {
    console.error("Reports overview error:", error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}
