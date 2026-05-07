import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  let actor = await requireApiAccess(request, "finance", "read").catch(() => null);
  if (actor instanceof NextResponse) {
    actor = await requireApiAccess(request, "cases", "read");
    if (actor instanceof NextResponse) return actor;
  }

  try {
    const [
      patientCases,
      prisonerFiles,
      treatmentApprovals,
      directPharmacyDispenses,
      externalDispenses,
      supplies,
    ] = await Promise.all([
      prisma.patientCase.findMany({
        select: {
          id: true,
          approvedAmount: true,
          spentAmount: true,
          remainingAmount: true,
          patient: { select: { fullName: true } },
        },
        take: 12,
        orderBy: { createdAt: "desc" },
      }),
      prisma.prisoner.findMany({
        select: {
          id: true,
          name: true,
          approvedAmount: true,
          usedAmount: true,
        },
        take: 12,
        orderBy: { createdAt: "desc" },
      }),
      prisma.treatmentApproval.aggregate({
        _sum: { amount: true, spentAmount: true, remainingAmount: true },
      }),
      prisma.directPharmacyDispense.aggregate({
        _sum: { total: true },
      }),
      prisma.externalTreatmentDispense.aggregate({
        _sum: { total: true },
      }),
      prisma.supply.aggregate({
        _sum: { price: true },
      }),
    ]);

    const patientsApproved = patientCases.reduce((sum, item) => sum + item.approvedAmount, 0);
    const patientsSpent = patientCases.reduce((sum, item) => sum + item.spentAmount, 0);
    const patientsRemaining = patientCases.reduce((sum, item) => sum + item.remainingAmount, 0);

    const prisonersApproved = prisonerFiles.reduce((sum, item) => sum + item.approvedAmount, 0);
    const prisonersSpent = prisonerFiles.reduce((sum, item) => sum + item.usedAmount, 0);
    const prisonersRemaining = Math.max(prisonersApproved - prisonersSpent, 0);

    const pharmacySpent =
      (treatmentApprovals._sum.spentAmount || 0) +
      (directPharmacyDispenses._sum.total || 0) +
      (externalDispenses._sum.total || 0);

    const suppliesSpent = supplies._sum.price || 0;

    return NextResponse.json({
      data: {
        patients: {
          approved: patientsApproved,
          spent: patientsSpent,
          remaining: patientsRemaining,
        },
        prisoners: {
          approved: prisonersApproved,
          spent: prisonersSpent,
          remaining: prisonersRemaining,
        },
        general: {
          pharmacySpent,
          suppliesSpent,
          treatmentApprovalsApproved: treatmentApprovals._sum.amount || 0,
          treatmentApprovalsRemaining: treatmentApprovals._sum.remainingAmount || 0,
        },
        recentPatients: patientCases.map((item) => ({
          id: item.id,
          name: item.patient?.fullName || `حالة #${item.id}`,
          approved: item.approvedAmount,
          spent: item.spentAmount,
          remaining: item.remainingAmount,
        })),
        recentPrisoners: prisonerFiles.map((item) => ({
          id: item.id,
          name: item.name,
          approved: item.approvedAmount,
          spent: item.usedAmount,
          remaining: Math.max(item.approvedAmount - item.usedAmount, 0),
        })),
      },
    });
  } catch (error) {
    console.error("Finance summary error:", error);
    return NextResponse.json({ error: "Failed to fetch finance summary" }, { status: 500 });
  }
}
