import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "reports", "read").catch(() => null);
  if (actor instanceof NextResponse) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const expenses = await prisma.patientCaseExpense.groupBy({
      by: ['category'],
      _sum: { total: true },
      _count: { _all: true },
    });
    
    const mappedServices = expenses.map(e => ({
      category: e.category,
      count: e._count._all,
      totalCost: e._sum.total || 0,
      avgCost: e._count._all > 0 ? (e._sum.total || 0) / e._count._all : 0
    }));

    return NextResponse.json({ data: mappedServices });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch services report" }, { status: 500 });
  }
}
