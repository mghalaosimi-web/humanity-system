import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess, requireManagerAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "read");
  if (actor instanceof NextResponse) return actor;

  try {
    const directDispenses = await prisma.directPharmacyDispense.findMany({
      orderBy: { dispensedAt: 'desc' },
      take: 50,
      include: {
        dispensedBy: { select: { name: true } }
      }
    });
    return NextResponse.json({ data: directDispenses });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch direct dispenses" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "create");
  if (actor instanceof NextResponse) return actor;

  try {
    const body = await request.json();
    const { patientName, patientPhone, age, diagnosis, items, notes } = body;

    // Check stock for all items
    let needsManagerOverride = false;
    for (const item of items) {
      if (item.medicineId) {
        const med = await prisma.medicine.findUnique({ where: { id: item.medicineId } });
        if (!med) throw new Error(`الدواء غير موجود: ${item.medicineName}`);
        if (med.stockQuantity < item.quantity) {
          needsManagerOverride = true;
        }
      }
    }

    if (needsManagerOverride) {
      const isManager = await requireManagerAccess(request).catch(() => null);
      if (isManager instanceof NextResponse) {
         return NextResponse.json({ error: "كمية الدواء المطلوبة أكبر من المتوفر في المخزون. يتطلب صلاحية مدير." }, { status: 403 });
      }
    }

    let totalDirectCost = 0;
    const dispensesCreated = [];

    // Process each item as a separate Direct Dispense record to keep schema flat for simplicity
    for (const item of items) {
      const dispense = await prisma.directPharmacyDispense.create({
        data: {
          patientName,
          patientPhone,
          age,
          diagnosis,
          medicineId: item.medicineId,
          medicineName: item.medicineName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          total: item.total,
          notes,
          dispensedById: actor.id
        }
      });
      dispensesCreated.push(dispense);
      totalDirectCost += item.total;

      // Deduct stock
      if (item.medicineId) {
        await prisma.medicine.update({
          where: { id: item.medicineId },
          data: { stockQuantity: { decrement: item.quantity } }
        });

        await prisma.pharmacyStockMovement.create({
          data: {
            medicineId: item.medicineId,
            type: "OUT",
            quantity: item.quantity,
            reason: "صرف مباشر لمريض غير مسجل",
            createdById: actor.id
          }
        });
      }
    }

    // Audit Log
    await prisma.auditLog.create({
      data: {
        action: "صرف مباشر",
        module: "الصيدلية",
        entityId: dispensesCreated.map(d => d.id).join(","),
        entityName: patientName,
        actorId: actor.id,
        actorName: actor.name,
        details: `صرف مباشر للمريض ${patientName} بقيمة إجمالية ${totalDirectCost}`
      }
    });

    return NextResponse.json({ data: dispensesCreated, message: "تم الصرف المباشر بنجاح" }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create direct dispense" }, { status: 500 });
  }
}
