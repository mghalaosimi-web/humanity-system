import { NextRequest, NextResponse } from "next/server";
import { mapDbFoodBasket, mapFoodBasketPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "foodBaskets", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const baskets = await prisma.foodBasket.findMany({
    include: {
      accountingCategory: {
        select: { name: true },
      },
      preparedBy: {
        select: { name: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(baskets.map(mapDbFoodBasket));
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "foodBaskets", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = await request.json();
  const basket = await prisma.foodBasket.create({
    data: mapFoodBasketPayload({
      ...body,
      preparedById: actor.id,
    }),
    include: {
      accountingCategory: {
        select: { name: true },
      },
      preparedBy: {
        select: { name: true },
      },
    },
  });

  return NextResponse.json(mapDbFoodBasket(basket), { status: 201 });
}
