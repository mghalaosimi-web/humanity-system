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
  const dispensedAtFilter = Object.keys(dateFilter).length > 0 ? { dispensedAt: dateFilter } : {};

  try {
    const [prescriptions, externalDispenses, topMeds] = await Promise.all([
      prisma.prescription.aggregate({
        where: createdAtFilter,
        _count: { _all: true }
      }),
      prisma.externalTreatmentDispense.aggregate({
        where: dispensedAtFilter,
        _count: { _all: true },
        _sum: { total: true }
      }),
      prisma.prescriptionItem.groupBy({
        by: ['medicineName'],
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5
      })
    ]);

    const totalInternalCost = await prisma.patientCaseExpense.aggregate({
      where: { ...createdAtFilter, category: "Medication" },
      _sum: { total: true }
    });

    return NextResponse.json({
      data: {
        totalPrescriptions: prescriptions._count._all,
        totalExternalDispenses: externalDispenses._count._all,
        totalExternalCost: externalDispenses._sum.total || 0,
        totalInternalCost: totalInternalCost._sum.total || 0,
        topMedicines: topMeds.map(m => ({ name: m.medicineName, count: m._sum.quantity }))
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: "Pharmacy report failed" }, { status: 500 });
  }
}
