import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { buildDateRangeFilter, resolveReportPeriod, toDateTimeFilter } from "@/lib/reports";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const reportsActor = await requireApiAccess(request, "reports", "read").catch(() => null);
  if (reportsActor instanceof NextResponse) {
    return reportsActor;
  }
  const pharmacyActor = await requireApiAccess(request, "pharmacy", "read").catch(() => null);
  if (pharmacyActor instanceof NextResponse) {
    return pharmacyActor;
  }
  const range = resolveReportPeriod(new URL(request.url).searchParams);
  const createdAtFilter = toDateTimeFilter(range);
  try {
    const [medicines, nearExpiryCount, topPrescriptionItems, directDispense, stockMovements, medicationExpenses] =
      await Promise.all([
        prisma.medicine.findMany({
          where: { active: true },
          select: {
            id: true,
            stockQuantity: true,
            minStockAlert: true,
          },
        }),
        prisma.medicine.count({
          where: {
            active: true,
            expiryDate: {
              gte: new Date(),
              lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            },
          },
        }),
        prisma.prescriptionItem.groupBy({
          by: ["medicineId", "medicineName"],
          where: {
            prescription: createdAtFilter ? { createdAt: createdAtFilter } : undefined,
          },
          _sum: { quantity: true, total: true },
          _count: { id: true },
          orderBy: {
            _sum: { quantity: "desc" },
          },
          take: 10,
        }),
        prisma.directPharmacyDispense.aggregate({
          where: buildDateRangeFilter("dispensedAt", range),
          _sum: { total: true, quantity: true },
          _count: { id: true },
        }),
        prisma.pharmacyStockMovement.findMany({
          where: buildDateRangeFilter("createdAt", range),
          orderBy: { createdAt: "desc" },
          take: 12,
          select: {
            id: true,
            type: true,
            quantity: true,
            reason: true,
            createdAt: true,
            medicine: {
              select: {
                name: true,
                unit: true,
              },
            },
            patientCase: {
              select: {
                id: true,
                patientId: true,
                patient: {
                  select: {
                    fullName: true,
                  },
                },
              },
            },
          },
        }),
        prisma.patientCaseExpense.aggregate({
          where: {
            ...buildDateRangeFilter("createdAt", range),
            category: "Medication",
          },
          _sum: { total: true },
        }),
      ]);

    return jsonUtf8({
      data: {
        period: range,
        totals: {
          totalMedicines: medicines.length,
          lowStockMedicines: medicines.filter((item) => item.stockQuantity <= item.minStockAlert).length,
          nearExpiryMedicines: nearExpiryCount,
          directDispenseCount: directDispense._count.id,
          directDispenseTotal: Number(directDispense._sum.total || 0),
          dispensedTreatmentCost: Number(medicationExpenses._sum.total || 0),
        },
        topMedicines: topPrescriptionItems.map((row) => ({
          medicineId: row.medicineId,
          medicineName: row.medicineName,
          quantity: Number(row._sum.quantity || 0),
          totalCost: Number(row._sum.total || 0),
          prescriptions: row._count.id,
        })),
        stockMovements: stockMovements.map((movement) => ({
          id: movement.id,
          type: movement.type,
          quantity: movement.quantity,
          reason: movement.reason,
          createdAt: movement.createdAt,
          medicineName: movement.medicine.name,
          patientName: movement.patientCase?.patient.fullName ?? null,
          patientId: movement.patientCase?.patientId ?? null,
          caseId: movement.patientCase?.id ?? null,
        })),
      },
    });
  } catch (error) {
    console.error("Pharmacy report failed:", error);
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "Failed to fetch pharmacy report" },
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
