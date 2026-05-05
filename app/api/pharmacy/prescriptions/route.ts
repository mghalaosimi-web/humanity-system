import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess, requireManagerAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "read");
  if (actor instanceof NextResponse) return actor;

  try {
    const prescriptions = await prisma.prescription.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        patientCase: true,
        patient: true,
        items: true,
        createdBy: { select: { name: true } }
      }
    });
    return NextResponse.json({ data: prescriptions });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch prescriptions" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "create");
  if (actor instanceof NextResponse) return actor;

  try {
    const body = await request.json();
    const { caseId, patientId, doctorName, diagnosis, notes, items } = body;

    // Check stock for all items before proceeding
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

    // Start a transaction if possible, but let's do sequential for simplicity and avoid issues with complex relations
    const prescription = await prisma.prescription.create({
      data: {
        caseId,
        patientId,
        doctorName,
        diagnosis,
        notes,
        createdById: actor.id,
        items: {
          create: items.map((i: any) => ({
            medicineId: i.medicineId,
            medicineName: i.medicineName,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            total: i.total,
            dosage: i.dosage,
            duration: i.duration,
            instructions: i.instructions
          }))
        }
      },
      include: { items: true }
    });

    let totalPrescriptionCost = 0;

    for (const item of prescription.items) {
      totalPrescriptionCost += item.total;

      // 1. Deduct Stock if internal medicine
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
            reason: "صرف علاج للمريض",
            relatedCaseId: caseId,
            relatedPrescriptionId: prescription.id,
            createdById: actor.id
          }
        });
      }

      // 2. Add to Case Expense
      await prisma.patientCaseExpense.create({
        data: {
          caseId,
          serviceId: null, // No specific service, it's medication
          category: "Medication",
          description: `صرف دواء: ${item.medicineName} (وصفة رقم ${prescription.id})`,
          amount: item.unitPrice,
          quantity: item.quantity,
          total: item.total,
          source: "pharmacy",
          spentById: actor.id
        }
      });
    }

    // 3. Update Case Spent Amount
    await prisma.patientCase.update({
      where: { id: caseId },
      data: { spentAmount: { increment: totalPrescriptionCost } }
    });

    // 4. Record Timeline
    await prisma.timeline.create({
      data: {
        caseId,
        action: "صرف وصفة علاجية",
        description: `وصفة رقم ${prescription.id} بإجمالي ${totalPrescriptionCost} ريال`,
        createdById: actor.id,
      }
    });

    // 5. Audit Log
    await prisma.auditLog.create({
      data: {
        action: "صرف علاج",
        module: "الصيدلية",
        entityId: prescription.id.toString(),
        entityName: `وصفة للمريض رقم ${patientId}`,
        actorId: actor.id,
        actorName: actor.name,
        details: `صرف وصفة علاجية بقيمة ${totalPrescriptionCost} للحالة ${caseId}`
      }
    });

    return NextResponse.json({ data: prescription, message: "تم صرف الوصفة العلاجية بنجاح" }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create prescription" }, { status: 500 });
  }
}
