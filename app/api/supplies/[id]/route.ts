import { NextRequest, NextResponse } from "next/server";
import { mapDbSupply, mapSupplyPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { updateFinancialTransactionForEntity, deleteFinancialTransactionForEntity } from "@/lib/finance-accounting";
import { createAuditLog } from "@/lib/audit-server";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "supplies", "update");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const numericId = Number(id);
  const body = await request.json();
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }
  const oldSupply = await prisma.supply.findUnique({
    where: { id: numericId },
  });
  if (!oldSupply) {
    return NextResponse.json({ message: "السجل غير موجود." }, { status: 404 });
  }
  const updatedSupply = await prisma.supply.update({
    where: { id: numericId },
    data: mapSupplyPayload(body),
  });
  try {
    await updateFinancialTransactionForEntity(prisma, "supply", numericId, {
      amount: updatedSupply.price,
      notes: updatedSupply.notes || `مصروف مستلزمات (${updatedSupply.supplyType}) للمريض ${updatedSupply.patientName}`,
    });
  } catch (err) {
    console.error("Failed to update financial transaction for supply:", err);
  }
  try {
    await createAuditLog({
      action: "UPDATE",
      module: "supplies",
      entityType: "supply",
      entityId: numericId,
      entityName: updatedSupply.supplyName,
      actor,
      details: `تم تحديث سجل التموين والمستلزمات (${updatedSupply.supplyName}) للمريض (${updatedSupply.patientName}) من مبلغ ${oldSupply.price} إلى ${updatedSupply.price} ر.س.`,
      oldValues: oldSupply,
      newValues: updatedSupply,
    });
  } catch (err) {
    console.error("Failed to create audit log for supply update:", err);
  }
  return NextResponse.json(mapDbSupply(updatedSupply));
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in PUT:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "supplies", "delete");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }
  const supply = await prisma.supply.findUnique({
    where: { id: numericId },
  });
  if (!supply) {
    return NextResponse.json({ message: "السجل غير موجود." }, { status: 404 });
  }
  try {
    await deleteFinancialTransactionForEntity(prisma, "supply", numericId);
  } catch (err) {
    console.error("Failed to delete financial transaction for supply:", err);
  }
  await prisma.supply.delete({
    where: { id: numericId },
  });
  try {
    await createAuditLog({
      action: "DELETE",
      module: "supplies",
      entityType: "supply",
      entityId: numericId,
      entityName: supply.supplyName,
      actor,
      details: `تم حذف سجل التموين والمستلزمات (${supply.supplyName}) للمريض (${supply.patientName}) بمبلغ ${supply.price} ر.س.`,
      oldValues: supply,
    });
  } catch (err) {
    console.error("Failed to create audit log for supply deletion:", err);
  }
  return NextResponse.json({ ok: true });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in DELETE:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

