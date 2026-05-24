import { NextRequest, NextResponse } from "next/server";
import { mapDbFoodBasket, mapFoodBasketPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in DELETE:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
