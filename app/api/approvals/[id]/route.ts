import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
  const actor = await getAuthenticatedUser(request);
  if (actor instanceof NextResponse) {
    return actor;
  }
  if (actor.role !== "مدير النظام" && actor.role !== "مالك النظام") {
    return NextResponse.json({ message: "غير مصرح لك بالاعتماد" }, { status: 403 });
  }
  const { id } = await context.params;
  const numericId = Number(id);
  const body = await request.json();
  const { status, notes } = body;
  try {
    const existing = await prisma.approvalRequest.findUnique({ where: { id: numericId } });
    if (!existing) {
      return NextResponse.json({ message: "الطلب غير موجود" }, { status: 404 });
    }

    const updated = await prisma.approvalRequest.update({
      where: { id: numericId },
      data: {
        status,
        notes: notes ?? existing.notes,
        approvedById: actor.id,
      },
    });

    // If approved, we execute the payload here.
    if (status === "معتمد" && existing.payload) {
      try {
        const payloadData = JSON.parse(existing.payload);
        let newSupply: any;
        
        // Example: if it's a PharmacyRecord (Treatment)
        if (existing.entityType === "PharmacyRecord") {
          await prisma.pharmacyRecord.create({ data: payloadData });
        } else if (existing.entityType === "Supply") {
          newSupply = await prisma.supply.create({ data: payloadData });
          try {
            const { createFinancialTransactionForSupply } = await import("@/lib/finance-accounting");
            await createFinancialTransactionForSupply(prisma, {
              supplyId: newSupply.id,
              supplyType: newSupply.supplyType,
              amount: newSupply.price,
              patientName: newSupply.patientName,
              actorId: actor.id,
              notes: newSupply.notes || `معتمد: ${existing.actionType}`,
            });
          } catch (err) {
            console.error("Error creating financial transaction for approved supply:", err);
          }
        } else if (existing.entityType === "FoodBasket") {
          await prisma.foodBasket.create({ data: payloadData });
        }
        
        // Create Financial Transaction for other types
        if (existing.entityType !== "Supply") {
          const account = await prisma.account.findFirst({ where: { type: "expense" } });
          if (account) {
            await prisma.financialTransaction.create({
              data: {
                transactionType: "expense",
                amount: existing.amount,
                date: new Date(),
                notes: `معتمد: ${existing.actionType}`,
                accountId: account.id,
                entityType: existing.entityType,
                createdById: actor.id,
              }
            });
          }
        }

      } catch (err) {
        console.error("Error executing payload:", err);
        // Continue, don't fail the approval just because the payload execution failed
      }
    }

    await prisma.auditLog.create({
      data: {
        action: status === "معتمد" ? "تم الاعتماد" : "تم الرفض",
        module: "approvals",
        entityType: "ApprovalRequest",
        entityId: String(updated.id),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        details: `تم ${status} للطلب رقم ${updated.id}`,
      },
    });

    // Send notification to the requester
    await prisma.notification.create({
      data: {
        userId: existing.requesterId,
        title: status === "معتمد" ? "تم قبول طلبك" : "تم رفض طلبك",
        message: `تم ${status} لطلب: ${existing.actionType} بقيمة ${existing.amount}`,
        type: status === "معتمد" ? "success" : "error",
      }
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating approval:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء تحديث الطلب" }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in PUT:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
