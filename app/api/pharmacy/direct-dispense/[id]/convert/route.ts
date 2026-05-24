import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess, requireManagerAccess } from "@/lib/guards";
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

    const dispense = await prisma.directPharmacyDispense.findUnique({ where: { id } });
    if (!dispense) return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });
    if (dispense.isConverted) return NextResponse.json({ error: "تم تحويل هذا السجل مسبقاً" }, { status: 400 });

    const patientCase = await prisma.patientCase.findUnique({ where: { id: parseInt(caseId) } });
    if (!patientCase) return NextResponse.json({ error: "الحالة غير موجودة" }, { status: 404 });

    // 1. Convert atomically within a single transaction
    await prisma.$transaction(async (tx) => {
      // Create a Prescription for this case matching the direct dispense
      const prescription = await tx.prescription.create({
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

      // Create a PatientCaseExpense for the case
      const expense = await tx.patientCaseExpense.create({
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

      // Update existing FinancialTransaction to point to the new patient_case_expense record rather than creating a duplicate
      await tx.financialTransaction.updateMany({
        where: {
          entityType: "direct_pharmacy_dispense",
          entityId: dispense.id
        },
        data: {
          entityType: "patient_case_expense",
          entityId: expense.id,
          notes: `صرف دواء (محول من مباشر): ${dispense.medicineName} للحالة #${patientCase.id}`
        }
      });

      // Update case spent amount
      await tx.patientCase.update({
        where: { id: patientCase.id },
        data: { spentAmount: { increment: dispense.total } }
      });

      // Update the direct dispense record to flag it as converted
      await tx.directPharmacyDispense.update({
        where: { id },
        data: {
          isConverted: true,
          convertedCaseId: patientCase.id
        }
      });

      // Log to timeline
      await tx.timeline.create({
        data: {
          caseId: patientCase.id,
          action: "ربط صرف مباشر",
          description: `تم ربط صرف مباشر سابق برقم ${dispense.id} لهذه الحالة بتكلفة ${dispense.total}`,
          createdById: manager.id,
        }
      });

      // Log audit trail
      await tx.auditLog.create({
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
    });

    return NextResponse.json({ message: "تم ربط الصرف المباشر بالحالة بنجاح" });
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
