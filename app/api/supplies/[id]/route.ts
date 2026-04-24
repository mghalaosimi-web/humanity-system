import { NextRequest, NextResponse } from "next/server";
import { mapDbSupply, mapSupplyPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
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

  const updatedSupply = await prisma.supply.update({
    where: { id: numericId },
    data: mapSupplyPayload(body),
  });

  return NextResponse.json(mapDbSupply(updatedSupply));
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "supplies", "delete");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const numericId = Number(id);

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }

  await prisma.supply.delete({
    where: { id: numericId },
  });

  return NextResponse.json({ ok: true });
}
