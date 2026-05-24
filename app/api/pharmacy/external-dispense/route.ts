import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess, requireManagerAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createRoleNotification } from "@/lib/services/notifications";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "pharmacy", "read");
  if (actor instanceof NextResponse) return actor;
  try {
    const dispenses = await prisma.externalTreatmentDispense.findMany({
      orderBy: { dispensedAt: 'desc' },
      take: 50,
      include: {
        dispensedBy: { select: { name: true } },
        approval: true
      }
    });
    return NextResponse.json({ data: dispenses });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch external dispenses" }, { status: 500 });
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

export async function POST(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "pharmacy", "create");
  if (actor instanceof NextResponse) return actor;
  try {
    const body = await request.json();
    const { patientName, patientPhone, age, diseaseName, diagnosis, items, approvalId, notes } = body;

    if (!approvalId) {
      return NextResponse.json({ error: "الاعتماد المالي مطلوب" }, { status: 400 });
    }

    const approval = await prisma.treatmentApproval.findUnique({ where: { id: parseInt(approvalId) } });
    if (!approval || approval.status !== "ACTIVE") {
      return NextResponse.json({ error: "الاعتماد المالي غير موجود أو غير نشط" }, { status: 400 });
    }

    // Check stock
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

    let totalDirectCost = items.reduce((sum: number, item: any) => sum + item.total, 0);

    if (approval.remainingAmount < totalDirectCost) {
      const isManager = await requireManagerAccess(request).catch(() => null);
      if (isManager instanceof NextResponse) {
        return NextResponse.json({ error: "رصيد الاعتماد لا يكفي لتغطية التكلفة. يتطلب صلاحية مدير للتجاوز." }, { status: 403 });
      }
    }

    const dispensesCreated = [];

    for (const item of items) {
      const dispense = await prisma.externalTreatmentDispense.create({
        data: {
          patientName,
          patientPhone,
          age,
          diseaseName,
          diagnosis,
          medicineId: item.medicineId,
          medicineName: item.medicineName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          total: item.total,
          notes,
          approvalId: approval.id,
          dispensedById: actor.id
        }
      });
      dispensesCreated.push(dispense);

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
            reason: `صرف خارجي من الاعتماد: ${approval.name}`,
            createdById: actor.id
          }
        });
      }
    }

    // Update approval balance
    await prisma.treatmentApproval.update({
      where: { id: approval.id },
      data: {
        spentAmount: { increment: totalDirectCost },
        remainingAmount: { decrement: totalDirectCost }
      }
    });

    // Audit Log
    await prisma.auditLog.create({
      data: {
        action: "صرف علاج خارجي",
        module: "الصيدلية",
        entityId: dispensesCreated.map(d => d.id).join(","),
        entityName: patientName,
        actorId: actor.id,
        actorName: actor.name,
        details: `صرف علاج خارجي للمريض ${patientName} بقيمة إجمالية ${totalDirectCost} من اعتماد ${approval.name}`
      }
    });

    await createRoleNotification("manager", {
      title: "صرف علاج خارجي يحتاج انتباه",
      message: `تم صرف علاج خارجي للمريض ${patientName} بقيمة ${totalDirectCost} من الاعتماد ${approval.name}.`,
      type: "warning",
      module: "pharmacy",
      priority: "normal",
      relatedType: "external_dispense",
      actionUrl: "/patients/pharmacy",
      createdById: actor.id
    });

    return NextResponse.json({ data: dispensesCreated, message: "تم صرف العلاج الخارجي بنجاح" }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "فشل إنشاء السجل" }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
