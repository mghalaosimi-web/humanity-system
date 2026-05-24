import { NextRequest, NextResponse } from "next/server";
import { requireManagerAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
  const resolvedParams = await params;
  const manager = await requireManagerAccess(request);
  if (manager instanceof NextResponse) return manager;
  try {
    const id = parseInt(resolvedParams.id);
    const body = await request.json();
    const { caseId } = body;

    if (!caseId) {
      return NextResponse.json({ error: "الرجاء تحديد الحالة المراد الربط بها" }, { status: 400 });
    }

    const dispense = await prisma.externalTreatmentDispense.findUnique({ where: { id }, include: { approval: true } });
    if (!dispense) return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });
    if (dispense.isConverted) return NextResponse.json({ error: "تم تحويل هذا السجل مسبقاً" }, { status: 400 });

    const patientCase = await prisma.patientCase.findUnique({ where: { id: parseInt(caseId) } });
    if (!patientCase) return NextResponse.json({ error: "الحالة غير موجودة" }, { status: 404 });

    // 1. Create a Prescription for this case matching the external dispense
    const prescription = await prisma.prescription.create({
      data: {
        caseId: patientCase.id,
        patientId: patientCase.patientId,
        doctorName: "علاج خارجي محول لحالة",
        diagnosis: dispense.diagnosis || dispense.diseaseName,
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
        description: `صرف دواء خارجي (محول من اعتماد ${dispense.approval?.name || "عام"}): ${dispense.medicineName}`,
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

    // We choose to refund the treatment approval to avoid double-counting in financial reports
    if (dispense.approvalId) {
      await prisma.treatmentApproval.update({
        where: { id: dispense.approvalId },
        data: {
          spentAmount: { decrement: dispense.total },
          remainingAmount: { increment: dispense.total }
        }
      });
    }

    // 4. Update the external dispense record
    await prisma.externalTreatmentDispense.update({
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
        action: "ربط علاج خارجي",
        description: `تم إدراج علاج خارجي سابق برقم #${dispense.id} ضمن هذه الحالة بتكلفة ${dispense.total}`,
        createdById: manager.id,
      }
    });

    await prisma.auditLog.create({
      data: {
        action: "تحويل علاج خارجي",
        module: "الصيدلية",
        entityId: id.toString(),
        entityName: dispense.patientName,
        actorId: manager.id,
        actorName: manager.name,
        details: `ربط العلاج الخارجي للمريض ${dispense.patientName} بالحالة الرسمية رقم ${patientCase.id}`
      }
    });

    return NextResponse.json({ message: "تم ربط العلاج الخارجي بالحالة بنجاح" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "فشل التحويل" }, { status: 500 });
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
