import { NextRequest, NextResponse } from "next/server";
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
      cases,
      prisoners,
      pharmacy,
      supplies,
      allowances,
      foodDistributions,
      services,
      users,
    ] = await Promise.all([
      prisma.case.findMany({
        include: { approvals: true, expenses: true, deathExpenses: true, dailyReports: true },
      }),
      prisma.prisoner.findMany(),
      prisma.pharmacyRecord.findMany(),
      prisma.supply.findMany(),
      prisma.employeeAllowance.findMany(),
      prisma.foodBasketDistribution.findMany(),
      prisma.hospitalService.findMany(),
      prisma.user.findMany(),
    ]);

    const caseApprovals = cases.reduce(
      (sum, item) => sum + (item.approvals ?? []).reduce((itemSum, approval) => itemSum + (approval.amount ?? 0), 0),
      0,
    );
    const caseExpenses = cases.reduce(
      (sum, item) => sum + (item.expenses ?? []).reduce((itemSum, expense) => itemSum + expense.amount, 0),
      0,
    );
    const deathExpenses = cases.reduce(
      (sum, item) => sum + (item.deathExpenses ?? []).reduce((itemSum, expense) => itemSum + expense.amount, 0),
      0,
    );
    const prisonerApproved = prisoners.reduce((sum, item) => sum + item.approvedAmount, 0);
    const prisonerUsed = prisoners.reduce((sum, item) => sum + item.usedAmount, 0);
    const pharmacyTotal = pharmacy.reduce((sum, item) => sum + item.price, 0);
    const suppliesTotal = supplies.reduce((sum, item) => sum + item.price, 0);
    const allowancesTotal = allowances.reduce((sum, item) => sum + item.amount, 0);
    const foodTotal = foodDistributions.reduce((sum, item) => sum + item.totalCost, 0);

    const activeUsers = users.filter((item) => item.accountStatus === "نشط").length;
    const pendingUsers = users.filter((item) => item.accountStatus === "بانتظار موافقة مدير النظام").length;
    const deceasedCases = cases.filter((item) => item.beneficiaryStatus === "متوفى").length;
    const dailyReportsCount = cases.reduce((sum, item) => sum + (item.dailyReports ?? []).length, 0);

    const summary = {
      totalCases: cases.length,
      totalPrisoners: prisoners.length,
      activeUsers,
      pendingUsers,
      deceasedCases,
      totalApproved: caseApprovals + prisonerApproved,
      totalUsed: caseExpenses + deathExpenses + prisonerUsed + pharmacyTotal + suppliesTotal + allowancesTotal + foodTotal,
      deathExpenses,
      pharmacyTotal,
      suppliesTotal,
      allowancesTotal,
      foodTotal,
      dailyReportsCount,
      activeHospitalServices: services.filter((item) => item.isActive).length,
    };

    return NextResponse.json({ summary });
  } catch (error) {
    console.error("Reports API error:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء تحميل التقارير" },
      { status: 500 }
    );
  }
}
