import { NextRequest, NextResponse } from "next/server";
import { mapDbSupply, mapSupplyPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createFinancialTransactionForSupply } from "@/lib/finance-accounting";
import { createAuditLog } from "@/lib/audit-server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "supplies", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const supplies = await prisma.supply.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(supplies.map(mapDbSupply));
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "supplies", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = await request.json();
  const createdSupply = await prisma.supply.create({
    data: mapSupplyPayload(body),
  });

  // Create financial transaction
  try {
    await createFinancialTransactionForSupply(prisma, {
      supplyId: createdSupply.id,
      supplyType: createdSupply.supplyType,
      amount: createdSupply.price,
      patientName: createdSupply.patientName,
      actorId: actor?.id,
      notes: createdSupply.notes,
    });
  } catch (err) {
    console.error("Failed to create financial transaction for supply:", err);
  }

  // Create Audit Log
  try {
    await createAuditLog({
      action: "CREATE",
      module: "supplies",
      entityType: "supply",
      entityId: createdSupply.id,
      entityName: createdSupply.supplyName,
      actor,
      details: `تم تسجيل توريد مستلزمات (${createdSupply.supplyName}) للمريض (${createdSupply.patientName}) بمبلغ ${createdSupply.price} ر.س.`,
      newValues: createdSupply,
    });
  } catch (err) {
    console.error("Failed to create audit log for supply creation:", err);
  }

  return NextResponse.json(mapDbSupply(createdSupply), { status: 201 });
}

