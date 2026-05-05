import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  // Allow pharmacy or cases or manager access
  let actor = await requireApiAccess(request, "pharmacy", "read").catch(() => null);
  if (actor instanceof NextResponse) {
     actor = await requireApiAccess(request, "cases", "read").catch(() => null);
     if (actor instanceof NextResponse) {
         actor = await requireApiAccess(request, "hospitalServices", "read");
         if (actor instanceof NextResponse) return actor;
     }
  }

  try {
    const medicines = await prisma.medicine.findMany({
      orderBy: { name: 'asc' }
    });
    return NextResponse.json({ data: medicines });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch medicines" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  // Only pharmacy managers/creators can add medicines
  const actor = await requireApiAccess(request, "pharmacy", "create");
  if (actor instanceof NextResponse) return actor;

  try {
    const body = await request.json();
    const { name, category, unit, defaultPrice, stockQuantity, minStockAlert, expiryDate, supplier, notes } = body;

    const medicine = await prisma.medicine.create({
      data: {
        name,
        category,
        unit,
        defaultPrice: defaultPrice ? parseFloat(defaultPrice.toString()) : 0,
        stockQuantity: stockQuantity ? parseFloat(stockQuantity.toString()) : 0,
        minStockAlert: minStockAlert ? parseFloat(minStockAlert.toString()) : 10,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        supplier,
        notes,
      }
    });

    if (medicine.stockQuantity > 0) {
      await prisma.pharmacyStockMovement.create({
        data: {
          medicineId: medicine.id,
          type: "IN",
          quantity: medicine.stockQuantity,
          reason: "الرصيد الافتتاحي",
          createdById: actor.id
        }
      });
    }

    await prisma.auditLog.create({
      data: {
        action: "إضافة",
        module: "الأدوية",
        entityId: medicine.id.toString(),
        entityName: medicine.name,
        actorId: actor.id,
        actorName: actor.name,
        details: `إضافة دواء جديد: ${medicine.name}`
      }
    });

    return NextResponse.json({ data: medicine, message: "تم إضافة الدواء بنجاح" }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to add medicine" }, { status: 500 });
  }
}
