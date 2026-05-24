import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { buildDateRangeFilter, resolveReportPeriod, toDateTimeFilter } from "@/lib/reports";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "reports", "read").catch(() => null);
  if (actor instanceof NextResponse) {
    return actor;
  }
  const range = resolveReportPeriod(new URL(request.url).searchParams);
  const createdAtFilter = toDateTimeFilter(range);
  try {
    const [
      totalPatients,
      totalCases,
      approvalsAggregate,
      expensesAggregate,
      servicesAggregate,
      prescriptionsAggregate,
      directDispenseAggregate,
      prisonersAggregate,
    ] = await Promise.all([
      prisma.patient.count({
        where: buildDateRangeFilter("createdAt", range),
      }),
      prisma.patientCase.count({
        where: buildDateRangeFilter("createdAt", range),
      }),
      prisma.patientCaseApproval.aggregate({
        where: {
          ...buildDateRangeFilter("createdAt", range),
          status: { not: "ملغي" },
        },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.patientCaseExpense.aggregate({
        where: buildDateRangeFilter("createdAt", range),
        _sum: { total: true },
        _count: { id: true },
      }),
      prisma.caseService.aggregate({
        where: buildDateRangeFilter("createdAt", range),
        _count: { id: true },
      }),
      prisma.prescriptionItem.aggregate({
        where: {
          prescription: createdAtFilter ? { createdAt: createdAtFilter } : undefined,
        },
        _sum: { quantity: true },
        _count: { id: true },
      }),
      prisma.directPharmacyDispense.aggregate({
        where: buildDateRangeFilter("dispensedAt", range),
        _sum: { total: true },
        _count: { id: true },
      }),
      prisma.prisoner.count(),
    ]);

    return jsonUtf8({
      data: {
        period: range,
        overview: {
          totalPatients,
          totalCases,
          totalApprovals: Number(approvalsAggregate._sum.amount || 0),
          totalExpenses: Number(expensesAggregate._sum.total || 0),
          totalRemaining: Math.max(
            Number(approvalsAggregate._sum.amount || 0) - Number(expensesAggregate._sum.total || 0),
            0,
          ),
          totalServices: expensesAggregate._count.id || servicesAggregate._count.id || 0,
          totalDispensedTreatments: Number(prescriptionsAggregate._sum.quantity || 0),
          totalDirectDispense: Number(directDispenseAggregate._sum.total || 0),
        },
        separation: {
          patients: {
            approvals: Number(approvalsAggregate._sum.amount || 0),
            expenses: Number(expensesAggregate._sum.total || 0),
          },
          pharmacy: {
            dispensedTreatments: Number(prescriptionsAggregate._sum.quantity || 0),
            directDispenseTotal: Number(directDispenseAggregate._sum.total || 0),
            directDispenseCount: directDispenseAggregate._count.id,
          },
          prisoners: prisonersAggregate > 0 ? { count: prisonersAggregate } : null,
        },
      },
    });
  } catch (error) {
    console.error("Reports overview error:", error);
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "Failed to generate overview report" },
      { status: 500 },
    );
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
