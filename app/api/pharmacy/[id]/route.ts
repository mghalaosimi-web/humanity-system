import { NextRequest, NextResponse } from "next/server";
import { mapDbPharmacyRecord, mapPharmacyPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "pharmacy", "update");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const body = await request.json();
  const numericId = Number(id);

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }

  const updatedRecord = await prisma.pharmacyRecord.update({
    where: { id: numericId },
    data: mapPharmacyPayload(body),
  });

  return NextResponse.json(mapDbPharmacyRecord(updatedRecord));
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "pharmacy", "delete");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const numericId = Number(id);

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }

  await prisma.pharmacyRecord.delete({
    where: { id: numericId },
  });

  return NextResponse.json({ ok: true });
}
