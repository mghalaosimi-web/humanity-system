import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "reports", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  try {
    const [
      totalCases,
      totalPrisoners,
      totalPharmacyRecords,
      totalSupplies,
      totalFoodDistributions,
      activeHospitalServices,
      totalUsers,
      activeUsers,
      pendingUsers,
      caseApprovals,
      caseExpenses,
      deathExpenses,
      prisonerApproved,
      prisonerUsed,
      pharmacyTotal,
      suppliesTotal,
      foodTotal,
      dailyReportsCount,
      deceasedCases,
    ] = await Promise.all([
      prisma.case.count(),
      prisma.prisoner.count(),
      prisma.pharmacyRecord.count(),
      prisma.supply.count(),
      prisma.foodBasketDistribution.count(),
      prisma.hospitalService.count({ where: { isActive: true } }),
      prisma.user.count(),
      prisma.user.count({ where: { accountStatus: { in: ["ظ†ط´ط·", "active", "Active"] } } }),
      prisma.user.count({
        where: {
          accountStatus: {
            in: ["ط¨ط§ظ†طھط¸ط§ط± ظ…ظˆط§ظپظ‚ط© ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ…", "pending"],
          },
        },
      }),
      prisma.caseApproval.aggregate({ _sum: { amount: true } }),
      prisma.caseExpense.aggregate({ _sum: { amount: true } }),
      prisma.deathExpense.aggregate({ _sum: { amount: true } }),
      prisma.prisoner.aggregate({ _sum: { approvedAmount: true } }),
      prisma.prisoner.aggregate({ _sum: { usedAmount: true } }),
      prisma.pharmacyRecord.aggregate({ _sum: { price: true } }),
      prisma.supply.aggregate({ _sum: { price: true } }),
      prisma.foodBasketDistribution.aggregate({ _sum: { totalCost: true } }),
      prisma.dailyCaseReport.count(),
      prisma.case.count({ where: { beneficiaryStatus: "ظ…طھظˆظپظ‰" } }),
    ]);

    return jsonUtf8({
      summary: {
        totalCases,
        totalPrisoners,
        activeUsers,
        pendingUsers,
        deceasedCases,
        totalApproved:
          Number(caseApprovals._sum.amount || 0) + Number(prisonerApproved._sum.approvedAmount || 0),
        totalUsed:
          Number(caseExpenses._sum.amount || 0) +
          Number(deathExpenses._sum.amount || 0) +
          Number(prisonerUsed._sum.usedAmount || 0) +
          Number(pharmacyTotal._sum.price || 0) +
          Number(suppliesTotal._sum.price || 0) +
          Number(foodTotal._sum.totalCost || 0),
        deathExpenses: Number(deathExpenses._sum.amount || 0),
        pharmacyTotal: Number(pharmacyTotal._sum.price || 0),
        suppliesTotal: Number(suppliesTotal._sum.price || 0),
        foodTotal: Number(foodTotal._sum.totalCost || 0),
        dailyReportsCount,
        activeHospitalServices,
        totalUsers,
        totalPharmacyRecords,
        totalSupplies,
        totalFoodDistributions,
      },
    });
  } catch (error) {
    console.error("Reports API error:", error);
    return jsonUtf8(
      { error: "تعذر تحميل ملخص التقارير حاليًا." },
      { status: 500 },
    );
  }
}
