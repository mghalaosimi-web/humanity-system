import { NextRequest, NextResponse } from "next/server";
import { mapDbFoodBasketBeneficiary, mapFoodBasketBeneficiaryPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "foodBaskets", "update");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const numericId = Number(id);
  const body = await request.json();

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف المستفيد غير صحيح." }, { status: 400 });
  }

  const beneficiary = await prisma.foodBasketBeneficiary.update({
    where: { id: numericId },
    data: mapFoodBasketBeneficiaryPayload(body),
  });

  return NextResponse.json(mapDbFoodBasketBeneficiary(beneficiary));
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "foodBaskets", "delete");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const numericId = Number(id);

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف المستفيد غير صحيح." }, { status: 400 });
  }

  await prisma.foodBasketBeneficiary.delete({
    where: { id: numericId },
  });

  return NextResponse.json({ ok: true });
}
