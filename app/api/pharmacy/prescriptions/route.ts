import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess, requireManagerAccess } from "@/lib/guards";
import {
  ensurePatientExpenseFinancialLink,
  syncPatientCaseFinancials,
} from "@/lib/patient-case-finance";
import { prisma } from "@/lib/prisma";
import { createRoleNotification } from "@/lib/services/notifications";
import { getSetting } from "@/lib/settings";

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

    const allowNegative = await getSetting("allow_negative_stock", false);

    if (needsManagerOverride && !allowNegative) {
      const isManager = await requireManagerAccess(request).catch(() => null);
      if (isManager instanceof NextResponse) {
         return NextResponse.json({ error: "كمية الدواء المطلوبة أكبر من المتوفر في المخزون. يتطلب صلاحية مدير أو تفعيل السحب بالسالب من الإعدادات." }, { status: 403 });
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

      const linkedService =
        (await prisma.service.findFirst({
          where: {
            name: item.medicineName,
            category: "Medication",
          },
        })) ??
        (await prisma.service.create({
          data: {
            name: item.medicineName,
            category: "Medication",
            defaultPrice: item.unitPrice,
            providerType: "Pharmacy",
            active: true,
          },
        }));

      await prisma.caseService.create({
        data: {
          caseId,
          serviceId: linkedService.id,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: 0,
          total: item.total,
          source: "pharmacy",
          status: "مكتمل",
          addedById: actor.id,
          date: new Date(),
        },
      });

      // 1. Deduct Stock if internal medicine
      if (item.medicineId) {
        const med = await prisma.medicine.update({
          where: { id: item.medicineId },
          data: { stockQuantity: { decrement: item.quantity } }
        });

        if (med.stockQuantity <= med.minStockAlert) {
          await createRoleNotification("pharmacist", {
            title: "تنبيه نقص مخزون",
            message: `الدواء ${med.name} قارب على النفاد (المتبقي: ${med.stockQuantity}).`,
            type: "danger",
            module: "stock",
            priority: "high",
            relatedType: "medicine",
            relatedId: med.id.toString(),
            actionUrl: "/patients/pharmacy",
            createdById: actor.id
          });
        }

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
      const expense = await prisma.patientCaseExpense.create({
        data: {
          caseId,
          serviceId: linkedService.id,
          category: "Medication",
          description: `صرف دواء: ${item.medicineName} (وصفة رقم ${prescription.id})`,
          amount: item.unitPrice,
          quantity: item.quantity,
          total: item.total,
          source: "pharmacy",
          spentById: actor.id
        }
      });

      await ensurePatientExpenseFinancialLink(prisma, {
        caseId,
        expenseId: expense.id,
        category: "Medication",
        amount: item.total,
        actorId: actor.id,
        notes: `صرف دواء ${item.medicineName} للحالة ${caseId}`,
      });
    }

    // 3. Sync case financial totals from real approvals/expenses
    await syncPatientCaseFinancials(prisma, caseId);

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

    // Check Case Balance Threshold (Customizable via settings)
    const updatedCase = await prisma.patientCase.findUnique({ where: { id: caseId } });
    if (updatedCase && updatedCase.approvedAmount > 0) {
      const usageRatio = updatedCase.spentAmount / updatedCase.approvedAmount;
      const warningPercent = await getSetting("warning_percentage", 80);
      const threshold = warningPercent / 100;

      if (usageRatio >= threshold && usageRatio < 1.0) {
        await createRoleNotification("manager", {
          title: "حالة قاربت على انتهاء الاعتماد",
          message: `الحالة رقم ${caseId} استنفدت ${Math.round(usageRatio * 100)}% من اعتمادها المالي.`,
          type: "warning",
          module: "finance",
          priority: "high",
          relatedType: "case",
          relatedId: caseId.toString(),
          actionUrl: `/patients/${updatedCase.patientId}`,
          createdById: actor.id
        });
      } else if (usageRatio >= 1.0) {
        await createRoleNotification("manager", {
          title: "اعتماد مالي منتهٍ",
          message: `الحالة رقم ${caseId} تجاوزت السقف المالي المعتمد.`,
          type: "danger",
          module: "finance",
          priority: "urgent",
          relatedType: "case",
          relatedId: caseId.toString(),
          actionUrl: `/patients/${updatedCase.patientId}`,
          createdById: actor.id
        });
      }
    }

    return NextResponse.json({ data: prescription, message: "تم صرف الوصفة العلاجية بنجاح" }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create prescription" }, { status: 500 });
  }
}
