import { NextRequest, NextResponse } from "next/server";
import { mapDbFoodBasket, mapFoodBasketPayload } from "@/lib/db-mappers";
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
    return NextResponse.json({ message: "معرف السلة غير صحيح." }, { status: 400 });
  }

  const basket = await prisma.foodBasket.update({
    where: { id: numericId },
    data: mapFoodBasketPayload(body),
    include: {
      accountingCategory: {
        select: { name: true },
      },
      preparedBy: {
        select: { name: true },
      },
    },
  });

  return NextResponse.json(mapDbFoodBasket(basket));
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "foodBaskets", "delete");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const numericId = Number(id);

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف السلة غير صحيح." }, { status: 400 });
  }

  await prisma.foodBasket.delete({
    where: { id: numericId },
  });

  return NextResponse.json({ ok: true });
}
