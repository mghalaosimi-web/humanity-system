import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  // Pharmacy uses 'pharmacy' module, others might use 'cases'
  // But we let both pass if they have create access on either
  const actor = await requireApiAccess(request, "cases", "read"); // We will check manually below
  if (actor instanceof NextResponse) return actor;

  const permissions = await prisma.employeePermission.findMany({
    where: { userId: actor.id }
  });
  
  const hasCasesAccess = permissions.some(p => p.module === 'cases' && p.canCreate);
  const hasPharmacyAccess = permissions.some(p => p.module === 'pharmacy' && p.canCreate);
  
  if (!hasCasesAccess && !hasPharmacyAccess) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { caseId, serviceId, customName, quantity, unitPrice, discount, source } = body;

    if (!caseId || (!serviceId && !customName)) {
      return NextResponse.json({ error: "Case ID and Service ID (or Custom Name) are required" }, { status: 400 });
    }

    const qty = quantity ? parseFloat(quantity.toString()) : 1;
    const price = unitPrice ? parseFloat(unitPrice.toString()) : 0;
    const disc = discount ? parseFloat(discount.toString()) : 0;
    const total = (qty * price) - disc;

    const patientCase = await prisma.patientCase.findUnique({
      where: { id: parseInt(caseId.toString()) },
      include: { patient: true }
    });

    if (!patientCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const caseService = await prisma.caseService.create({
      data: {
        caseId: parseInt(caseId.toString()),
        serviceId: serviceId ? parseInt(serviceId.toString()) : undefined,
        customName,
        quantity: qty,
        unitPrice: price,
        discount: disc,
        total,
        source: source || "internal",
        addedById: actor.id,
      },
      include: {
        service: true
      }
    });

    // Update case spent amount
    await prisma.patientCase.update({
      where: { id: patientCase.id },
      data: {
        spentAmount: { increment: total }
      }
    });

    // Log to timeline
    const serviceName = caseService.service ? caseService.service.name : customName;
    await prisma.timeline.create({
      data: {
        caseId: patientCase.id,
        action: "تم تقديم خدمة",
        description: `تم تقديم ${serviceName} للمريض ${patientCase.patient.fullName} بتكلفة ${total}`,
        createdById: actor.id,
      }
    });

    return NextResponse.json({ data: caseService, message: "تم إضافة الخدمة للحالة بنجاح" }, { status: 201 });
  } catch (error: any) {
    console.error("Error adding service to case:", error);
    return NextResponse.json({ error: error.message || "Failed to add service to case" }, { status: 500 });
  }
}
