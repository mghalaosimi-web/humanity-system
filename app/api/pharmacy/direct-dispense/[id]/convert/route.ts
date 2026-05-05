import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess, requireManagerAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  // Only Managers can convert direct dispense to a registered case
  const manager = await requireManagerAccess(request);
  if (manager instanceof NextResponse) return manager;

  try {
    const id = parseInt(resolvedParams.id);
    const body = await request.json();
    const { caseId } = body;

    if (!caseId) {
      return NextResponse.json({ error: "الرجاء تحديد الحالة المراد الربط بها" }, { status: 400 });
    }

    const dispense = await prisma.directPharmacyDispense.findUnique({ where: { id } });
    if (!dispense) return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });
    if (dispense.isConverted) return NextResponse.json({ error: "تم تحويل هذا السجل مسبقاً" }, { status: 400 });

    const patientCase = await prisma.patientCase.findUnique({ where: { id: parseInt(caseId) } });
    if (!patientCase) return NextResponse.json({ error: "الحالة غير موجودة" }, { status: 404 });

    // 1. Create a Prescription for this case matching the direct dispense
    const prescription = await prisma.prescription.create({
      data: {
        caseId: patientCase.id,
        patientId: patientCase.patientId,
        doctorName: "تم تحويله من صرف مباشر",
        diagnosis: dispense.diagnosis,
        notes: dispense.notes,
        createdById: manager.id,
        items: {
          create: [{
            medicineId: dispense.medicineId,
            medicineName: dispense.medicineName,
            quantity: dispense.quantity,
            unitPrice: dispense.unitPrice,
            total: dispense.total
          }]
        }
      }
    });

    // 2. Add as an expense to the case
    await prisma.patientCaseExpense.create({
      data: {
        caseId: patientCase.id,
        category: "Medication",
        description: `صرف دواء (محول من مباشر): ${dispense.medicineName}`,
        amount: dispense.unitPrice,
        quantity: dispense.quantity,
        total: dispense.total,
        source: "pharmacy",
        spentById: manager.id
      }
    });

    // 3. Update case spent amount
    await prisma.patientCase.update({
      where: { id: patientCase.id },
      data: { spentAmount: { increment: dispense.total } }
    });

    // 4. Update the direct dispense record
    await prisma.directPharmacyDispense.update({
      where: { id },
      data: {
        isConverted: true,
        convertedCaseId: patientCase.id
      }
    });

    // 5. Timeline & Audit
    await prisma.timeline.create({
      data: {
        caseId: patientCase.id,
        action: "ربط صرف مباشر",
        description: `تم ربط صرف مباشر سابق برقم ${dispense.id} لهذه الحالة بتكلفة ${dispense.total}`,
        createdById: manager.id,
      }
    });

    await prisma.auditLog.create({
      data: {
        action: "تحويل صرف",
        module: "الصيدلية",
        entityId: id.toString(),
        entityName: dispense.patientName,
        actorId: manager.id,
        actorName: manager.name,
        details: `تحويل صرف مباشر للمريض ${dispense.patientName} إلى الحالة رقم ${patientCase.id}`
      }
    });

    return NextResponse.json({ message: "تم ربط الصرف المباشر بالحالة بنجاح" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "فشل التحويل" }, { status: 500 });
  }
}
