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
    const [statusCounts, hospitalCounts, caseTypes] = await Promise.all([
      prisma.patientCase.groupBy({
        by: ['status'],
        _count: { _all: true },
        where: createdAtFilter
      }),
      prisma.patientCase.groupBy({
        by: ['hospital'],
        _count: { _all: true },
        where: createdAtFilter
      }),
      prisma.patientCase.groupBy({
        by: ['caseType'],
        _count: { _all: true },
        where: createdAtFilter
      })
    ]);

    return NextResponse.json({
      data: {
        statusCounts,
        hospitalCounts,
        caseTypes
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: "Cases report failed" }, { status: 500 });
  }
}
