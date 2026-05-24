import { NextRequest, NextResponse } from "next/server";
import { mapDbFoodBasket, mapFoodBasketPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
