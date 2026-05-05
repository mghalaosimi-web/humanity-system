import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const actor = await requireApiAccess(request, "pharmacy", "update");
  if (actor instanceof NextResponse) return actor;

  try {
    const id = parseInt(resolvedParams.id);
    const body = await request.json();
    const { name, category, unit, defaultPrice, minStockAlert, expiryDate, supplier, notes, active } = body;

    const medicine = await prisma.medicine.update({
      where: { id },
      data: {
        name,
        category,
        unit,
        defaultPrice: defaultPrice ? parseFloat(defaultPrice.toString()) : undefined,
        minStockAlert: minStockAlert ? parseFloat(minStockAlert.toString()) : undefined,
        expiryDate: expiryDate ? new Date(expiryDate) : undefined,
        supplier,
        notes,
        active
      }
    });

    await prisma.auditLog.create({
      data: {
        action: "تعديل",
        module: "الأدوية",
        entityId: medicine.id.toString(),
        entityName: medicine.name,
        actorId: actor.id,
        actorName: actor.name,
        details: `تعديل بيانات الدواء: ${medicine.name}`
      }
    });

    return NextResponse.json({ data: medicine, message: "تم تحديث الدواء بنجاح" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update medicine" }, { status: 500 });
  }
}
