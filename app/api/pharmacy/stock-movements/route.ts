import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "read");
  if (actor instanceof NextResponse) return actor;

  try {
    const movements = await prisma.pharmacyStockMovement.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { medicine: true, createdBy: { select: { name: true } } }
    });
    return NextResponse.json({ data: movements });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch stock movements" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  // Only pharmacy managers/creators can adjust stock manually
  const actor = await requireApiAccess(request, "pharmacy", "create");
  if (actor instanceof NextResponse) return actor;

  try {
    const body = await request.json();
    const { medicineId, type, quantity, reason } = body;

    const qty = parseFloat(quantity.toString());

    if (type === "OUT") {
       const med = await prisma.medicine.findUnique({ where: { id: medicineId } });
       if (!med || med.stockQuantity < qty) {
           return NextResponse.json({ error: "الكمية المطلوبة غير متوفرة في المخزون" }, { status: 400 });
       }
    }

    const movement = await prisma.pharmacyStockMovement.create({
      data: {
        medicineId,
        type,
        quantity: qty,
        reason,
        createdById: actor.id
      }
    });

    // Update medicine stock
    const stockChange = type === "IN" ? qty : (type === "OUT" ? -qty : qty); // ADJUSTMENT is handled as absolute change if needed, but let's assume quantity can be negative or positive for adjustment.
    
    await prisma.medicine.update({
      where: { id: medicineId },
      data: {
        stockQuantity: type === "ADJUSTMENT" ? qty : { increment: stockChange }
      }
    });

    return NextResponse.json({ data: movement, message: "تم تحديث المخزون بنجاح" }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update stock" }, { status: 500 });
  }
}
