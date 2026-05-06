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
    const [topCases, averageCost, totals, caseTotals] = await Promise.all([
      prisma.patientCase.findMany({
        where: createdAtFilter,
        orderBy: { spentAmount: 'desc' },
        take: 10,
        include: { patient: { select: { fullName: true } } }
      }),
      prisma.patientCase.aggregate({
        where: createdAtFilter,
        _avg: { spentAmount: true },
        _count: { _all: true }
      }),
      prisma.patientCaseApproval.aggregate({
        where: createdAtFilter,
        _sum: { amount: true }
      }),
      prisma.patientCase.aggregate({
        where: createdAtFilter,
        _sum: { spentAmount: true }
      })
    ]);

    return NextResponse.json({
      data: {
        topCases,
        averageCostPerCase: averageCost._avg.spentAmount || 0,
        totalCases: averageCost._count._all,
        totalApproved: totals._sum.amount || 0,
        totalSpent: caseTotals._sum.spentAmount || 0,
        surplus: (totals._sum.amount || 0) - (caseTotals._sum.spentAmount || 0)
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: "Finance report failed" }, { status: 500 });
  }
}
